import {
  isAnswered,
  isCorrect,
  publicQuestion,
  type Question,
  questionSchema,
  type QuestionReview,
  REVIEW_BATCH,
  REVIEW_DAYS,
  REVIEW_STEPS,
  type Reviewed,
  answersSchema,
  arrange,
  shuffleOrder,
  randomFrom,
  variantOf,
  type Subject,
} from "@thayquyt/contracts";
import { addDays, type Database, dayOf, schema } from "@thayquyt/db";
import type { FileStorage } from "@thayquyt/db/storage";
import { and, asc, eq, inArray, isNull, lt, lte, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { checkAnswers, closeExpired, isRevealed, readQuestions } from "../classes/attempts.ts";
import { conflict, notFound } from "../classes/shared.ts";
import { questionImages } from "../files/store.ts";

const {
  assignmentItems,
  assignments,
  attempts,
  classrooms,
  exams,
  journeyLevels,
  journeyRuns,
  questionReviews,
  quizzes,
} = schema;

/**
 * Đưa các câu sai của những bài đã công bố đáp án vào phần ôn lại, mỗi lượt làm đúng một lần. Gọi lúc
 * mở phần ôn: bài công bố sau giờ đóng thì không có lúc nào khác để làm, và các lượt cũ cũng được tính.
 */
async function collectMistakes(db: Database, userId: string) {
  const mine = eq(attempts.userId, userId);
  await closeExpired(db, mine);
  const rows = await db
    .select({
      id: attempts.id,
      practice: attempts.practiceQuizId,
      reveal: sql<string>`coalesce(${exams.reveal}, ${quizzes.reveal})`,
      endsAt: exams.endsAt,
      dueAt: assignments.dueAt,
      subject: sql<Subject>`coalesce(${quizzes.subject}, ${classrooms.subject})`,
    })
    .from(attempts)
    .leftJoin(exams, eq(exams.id, attempts.examId))
    .leftJoin(classrooms, eq(classrooms.id, exams.classroomId))
    .leftJoin(assignmentItems, eq(assignmentItems.id, attempts.assignmentItemId))
    .leftJoin(assignments, eq(assignments.id, assignmentItems.assignmentId))
    .leftJoin(
      quizzes,
      eq(quizzes.id, sql`coalesce(${assignmentItems.quizId}, ${attempts.practiceQuizId})`),
    )
    .where(and(mine, eq(attempts.status, "SUBMITTED"), isNull(attempts.collectedAt)))
    .orderBy(asc(attempts.submittedAt));
  const now = new Date();
  const ready = rows.filter((r) => r.practice || isRevealed(r.reveal, r.endsAt ?? r.dueAt, now));
  for (const { id, subject } of ready) {
    await db.transaction(async (tx) => {
      const [row] = await tx
        .update(attempts)
        .set({ collectedAt: now })
        .where(and(eq(attempts.id, id), isNull(attempts.collectedAt)))
        .returning();
      if (!row?.submittedAt) return;
      const { submittedAt: answeredAt } = row;
      const answers = answersSchema.parse(row.answersJson);
      // Nộp giấy trắng là chưa làm chứ không phải làm sai.
      if (!Object.values(answers).some(isAnswered)) return;
      const wrong = readQuestions(row.questionsJson).filter(
        // Bài tự luận không tự chấm được nên không ôn ở đây.
        (q) => q.type !== "essay" && !isCorrect(q, answers[q.id]),
      );
      if (wrong.length === 0) return;
      const dueOn = addDays(dayOf(answeredAt), REVIEW_DAYS[0]);
      const again = { attemptId: id, journeyRunId: null, subject, step: 0, dueOn, answeredAt };
      await tx
        .insert(questionReviews)
        .values(wrong.map((q) => ({ userId, questionId: q.id, ...again })))
        .onConflictDoUpdate({
          target: [questionReviews.userId, questionReviews.questionId],
          set: again,
          // Bài cũ công bố muộn thì không xoá phần em đã ôn sau đó.
          setWhere: lt(questionReviews.answeredAt, answeredAt),
        });
    });
  }
}

const inQuestions = (json: AnyPgColumn) =>
  sql<unknown>`(select q from jsonb_array_elements(${json}) q where q->>'id' = ${questionReviews.questionId}::text)`;
const cards = (db: Database) =>
  db
    .select({
      review: questionReviews,
      snapshot: sql<unknown>`coalesce(${inQuestions(attempts.questionsJson)}, ${inQuestions(journeyRuns.questionsJson)})`,
      latest: inQuestions(quizzes.questionsJson),
      /** Bộ còn đang dùng thì theo bản mới nhất, vì người soạn có thể đã sửa đáp án sai. */
      live: sql<boolean>`coalesce(${quizzes.share} = 'open' or exists (select 1 from ${assignmentItems} i where i.quiz_id = ${quizzes.id}) or exists (select 1 from ${journeyLevels} l where l.quiz_id = ${quizzes.id}), false)`,
    })
    .from(questionReviews)
    .leftJoin(attempts, eq(attempts.id, questionReviews.attemptId))
    .leftJoin(journeyRuns, eq(journeyRuns.id, questionReviews.journeyRunId))
    .leftJoin(journeyLevels, eq(journeyLevels.id, journeyRuns.levelId))
    .leftJoin(assignmentItems, eq(assignmentItems.id, attempts.assignmentItemId))
    .leftJoin(
      quizzes,
      eq(
        quizzes.id,
        sql`coalesce(${assignmentItems.quizId}, ${attempts.practiceQuizId}, ${journeyLevels.quizId})`,
      ),
    );
type Card = Awaited<ReturnType<typeof cards>>[number];
/** null khi người soạn đã bỏ câu này khỏi bộ. */
const questionOf = ({ snapshot, latest, live, review }: Card): Question | null => {
  const json = live ? latest : snapshot;
  if (!json) return null;
  // Câu đổi số thì mỗi lần ôn một bộ số mới. Chuỗi mồi giữ cho lúc hiện và lúc chấm là cùng một bộ.
  const { userId, questionId, step, dueOn } = review;
  return variantOf(
    questionSchema.parse(json),
    randomFrom([userId, questionId, step, dueOn].join(":")),
  );
};

const drop = (db: Database, userId: string, ids: string[]) =>
  db
    .delete(questionReviews)
    .where(and(eq(questionReviews.userId, userId), inArray(questionReviews.questionId, ids)));

export async function loadReview(
  db: Database,
  storage: FileStorage | null,
  userId: string,
  subject: Subject,
): Promise<QuestionReview> {
  await collectMistakes(db, userId);
  const today = dayOf(new Date());
  const mine = and(eq(questionReviews.userId, userId), eq(questionReviews.subject, subject));
  const list: { question: Question; step: number }[] = [];
  for (;;) {
    const rows = await cards(db)
      .where(and(mine, lte(questionReviews.dueOn, today)))
      .orderBy(asc(questionReviews.dueOn), asc(questionReviews.questionId))
      .limit(REVIEW_BATCH);
    const gone = rows.filter((r) => questionOf(r) === null).map((r) => r.review.questionId);
    if (gone.length > 0) {
      await drop(db, userId, gone);
      continue;
    }
    for (const row of rows) {
      const question = questionOf(row);
      if (question) list.push({ question, step: row.review.step });
    }
    break;
  }
  const [counts] = await db
    .select({
      due: sql<number>`(count(*) filter (where ${questionReviews.dueOn} <= ${today}))::int`,
      waiting: sql<number>`(count(*) filter (where ${questionReviews.dueOn} > ${today}))::int`,
      known: sql<number>`(count(*) filter (where ${questionReviews.dueOn} is null))::int`,
      nextOn: sql<
        string | null
      >`min(${questionReviews.dueOn}) filter (where ${questionReviews.dueOn} > ${today})`,
    })
    .from(questionReviews)
    .where(mine);
  if (!counts) throw new Error("Không đếm được câu cần ôn");
  const questions = list.map((i) => i.question);
  // Đổi chỗ đáp án mỗi lần gặp lại, để nhớ nội dung chứ không nhớ chữ cái.
  const { options } = shuffleOrder(questions);
  const shown = arrange(questions, { questions: questions.map((q) => q.id), options });
  return {
    ...counts,
    items: shown.map((q, i) => ({ question: publicQuestion(q), step: list[i]?.step ?? 0 })),
    images: await questionImages(db, storage, questions),
  };
}

/** Chấm một câu ôn và hẹn ngày gặp lại. Câu chưa tới hạn thì không nhận, nên gửi lặp không nhảy bậc. */
export function answerReview(
  db: Database,
  userId: string,
  questionId: string,
  answer: string[],
): Promise<Reviewed> {
  const mine = and(eq(questionReviews.userId, userId), eq(questionReviews.questionId, questionId));
  return db.transaction(async (tx) => {
    const [card] = await cards(tx).where(mine).for("update", { of: questionReviews });
    const question = card && questionOf(card);
    if (!question) throw notFound();
    const now = new Date();
    const today = dayOf(now);
    const { dueOn: due, step: before } = card.review;
    if (due === null || due > today) {
      throw conflict("REVIEW_NOT_DUE", "Câu này em ôn rồi, chưa tới ngày gặp lại");
    }
    checkAnswers([question], { [questionId]: answer });
    const correct = isCorrect(question, answer);
    const step = correct ? before + 1 : 0;
    const wait = REVIEW_DAYS[step];
    const dueOn = step >= REVIEW_STEPS || wait === undefined ? null : addDays(today, wait);
    await tx.update(questionReviews).set({ step, dueOn, answeredAt: now }).where(mine);
    return { correct, step, dueOn, question };
  });
}
