import {
  type Answers,
  answersSchema,
  arrange,
  type Attempt,
  attemptSchema,
  earnedPoints,
  GRACE_SECONDS,
  isCorrect,
  publicQuestion,
  type Question,
  type QuestionOrder,
  QUIZ_PASS,
  questionsSchema,
  type Reveal,
  shuffleOrder,
  type TeacherAttempt,
  teacherAttemptSchema,
  totalPoints,
  XP,
} from "@thayquyt/contracts";
import { awardXp, type Database, schema } from "@thayquyt/db";
import type { FileStorage } from "@thayquyt/db/storage";
import { and, asc, count, desc, eq, inArray, isNull, lt, max, type SQL, sql } from "drizzle-orm";
import { questionImages } from "../files/store.ts";
import type { AuthUser } from "../auth/sessions.ts";
import { conflict, invalid, iso, managed, notFound, round } from "./shared.ts";

const {
  assignmentItems,
  assignments,
  attempts,
  classrooms,
  examProblems,
  exams,
  problems,
  problemVersions,
  questionAwards,
  quizzes,
  submissions,
  users,
  xpTransactions,
} = schema;
type Row = typeof attempts.$inferSelect;

const GRACE_MS = GRACE_SECONDS * 1000;
const over = (deadlineAt: Date | null, now: Date) =>
  deadlineAt !== null && now.getTime() > deadlineAt.getTime() + GRACE_MS;
export const timeUp = () =>
  conflict("TIME_UP", "Đã hết giờ làm bài. Phần đã lưu trước đó vẫn được tính.");

export const readQuestions = (json: unknown): Question[] => questionsSchema.parse(json);

/** Bản chụp đề cho một lượt mới, kèm thứ tự riêng của em nếu người soạn bật đảo đề. */
export const startSheet = ({
  questionsJson,
  shuffle,
}: {
  questionsJson: unknown;
  shuffle: boolean;
}) => ({
  questionsJson,
  orderJson: shuffle ? shuffleOrder(readQuestions(questionsJson)) : null,
});

/** Chốt các lượt đã quá giờ mà chưa bấm nộp, bằng đúng phần đã lưu. Gọi trước mỗi lần đọc kết quả. */
export async function closeExpired(db: Database, where: SQL | undefined) {
  const cutoff = new Date(Date.now() - GRACE_MS);
  const expired = and(where, eq(attempts.status, "IN_PROGRESS"), lt(attempts.deadlineAt, cutoff));
  const rows = await db.select().from(attempts).where(expired);
  for (const row of rows) {
    await db.transaction((tx) => finish(tx, row, row.deadlineAt ?? cutoff));
  }
}

async function finish(tx: Database, row: Row, submittedAt: Date) {
  const questions = readQuestions(row.questionsJson);
  const answers = answersSchema.parse(row.answersJson);
  const closed = await tx
    .update(attempts)
    .set({ status: "SUBMITTED", submittedAt, questionScore: earnedPoints(questions, answers) })
    .where(and(eq(attempts.id, row.id), eq(attempts.status, "IN_PROGRESS")))
    .returning({ id: attempts.id });
  if (closed.length > 0 && row.practiceQuizId) {
    await awardPractice(tx, row, row.practiceQuizId, questions, answers);
  }
}

/** Cộng XP cho những câu em làm đúng lần đầu. Mỗi bộ chỉ tính là một việc đúng một lần. */
async function awardPractice(
  tx: Database,
  { id, userId }: Row,
  quizId: string,
  questions: Question[],
  answers: Answers,
) {
  const right = questions.filter((q) => isCorrect(q, answers[q.id]));
  if (right.length === 0) return;
  const fresh = await tx
    .insert(questionAwards)
    .values(right.map((q) => ({ userId, questionId: q.id })))
    .onConflictDoNothing()
    .returning({ id: questionAwards.questionId });
  if (fresh.length === 0) return;
  const [quiz] = await tx
    .select({ title: quizzes.title })
    .from(quizzes)
    .where(eq(quizzes.id, quizId));
  const counted = await tx
    .select({ id: xpTransactions.id })
    .from(xpTransactions)
    .innerJoin(attempts, eq(attempts.id, xpTransactions.sourceId))
    .where(
      and(
        eq(xpTransactions.userId, userId),
        eq(xpTransactions.sourceType, "quiz"),
        eq(attempts.practiceQuizId, quizId),
      ),
    )
    .limit(1);
  const task = counted.length === 0 && right.length >= questions.length * QUIZ_PASS;
  await awardXp(tx, {
    userId,
    source: task ? "quiz" : "quiz_more",
    sourceId: id,
    points: fresh.length * XP.question,
    reason: quiz?.title ?? "Trắc nghiệm",
  });
}

/** Chỉ nhận câu có trong đề và mã đáp án có trong câu đó. */
export function checkAnswers(questions: Question[], answers: Answers) {
  for (const [id, answer] of Object.entries(answers)) {
    const question = questions.find((q) => q.id === id);
    if (!question) throw invalid("answers", "Câu trả lời không khớp đề");
    if (question.type === "short") {
      if (answer.length > 1) throw invalid("answers", "Câu này chỉ có một ô trả lời");
      continue;
    }
    if (question.type === "statements") {
      const said = answer.map((v) => v.slice(1));
      const fits =
        answer.every((v) => /^[+-]/.test(v)) &&
        new Set(said).size === said.length &&
        said.every((v) => question.options.some((o) => o.id === v));
      if (!fits) throw invalid("answers", "Đáp án đã chọn không khớp đề");
      continue;
    }
    const known = answer.every((v) => question.options.some((o) => o.id === v));
    if (!known || (question.type !== "multiple" && answer.length > 1)) {
      throw invalid("answers", "Đáp án đã chọn không khớp đề");
    }
  }
}

/** Lưu đáp án, và nộp luôn nếu `submit`. Giờ được xét là giờ máy chủ. */
export function saveAnswers(
  db: Database,
  id: string,
  userId: string,
  answers: Answers,
  submit: boolean,
): Promise<Date> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(attempts)
      .where(and(eq(attempts.id, id), eq(attempts.userId, userId)))
      .for("update");
    if (!row) throw notFound();
    const now = new Date();
    if (row.status !== "IN_PROGRESS") {
      // Bấm nộp hai lần, hoặc mạng rớt đúng lúc trả lời: bài đã nộp rồi thì coi như xong.
      if (submit) return row.submittedAt ?? now;
      throw conflict("ATTEMPT_CLOSED", "Bài này đã nộp nên không sửa được nữa");
    }
    if (over(row.deadlineAt, now)) throw timeUp();
    checkAnswers(readQuestions(row.questionsJson), answers);
    const answersJson = { ...answersSchema.parse(row.answersJson), ...answers };
    await tx.update(attempts).set({ answersJson, savedAt: now }).where(eq(attempts.id, id));
    if (submit) await finish(tx, { ...row, answersJson }, now);
    return now;
  });
}

/** Đã tới lúc cho học sinh xem điểm và đáp án chưa. */
export function isRevealed(reveal: string, closesAt: Date | null, now = new Date()): boolean {
  switch (reveal as Reveal) {
    case "submit":
      return true;
    case "closed":
      return over(closesAt, now);
    case "never":
      return false;
  }
}

/** Điểm cao nhất của từng bài code trong mỗi lượt thi. */
export async function codeScores(db: Database, attemptIds: string[]) {
  const scores = new Map<string, { best: number | null; judging: boolean; count: number }>();
  if (attemptIds.length > 0) {
    const rows = await db
      .select({
        attemptId: submissions.examAttemptId,
        problemId: submissions.problemId,
        best: max(submissions.score),
        judging: sql<boolean>`bool_or(${submissions.status} <> 'FINAL')`,
        count: count(),
      })
      .from(submissions)
      .where(inArray(submissions.examAttemptId, attemptIds))
      .groupBy(submissions.examAttemptId, submissions.problemId);
    for (const { attemptId, problemId, ...rest } of rows) {
      scores.set(`${attemptId}:${problemId}`, rest);
    }
  }
  return (attemptId: string, problemId: string) =>
    scores.get(`${attemptId}:${problemId}`) ?? { best: null, judging: false, count: 0 };
}

export const problemsOf = (db: Database, examId: string) =>
  db
    .select({
      id: problems.id,
      slug: problems.slug,
      title: sql<string>`coalesce(${problemVersions.title}, ${problems.title})`,
      points: examProblems.points,
    })
    .from(examProblems)
    .innerJoin(problems, eq(problems.id, examProblems.problemId))
    .leftJoin(problemVersions, eq(problemVersions.id, problems.publishedVersionId))
    .where(eq(examProblems.examId, examId))
    .orderBy(asc(examProblems.sortOrder));

/** Điểm cả lượt: phần câu hỏi cộng phần code. */
export function attemptScore(
  row: Pick<Row, "id" | "questionScore">,
  list: { id: string; points: number }[],
  code: Awaited<ReturnType<typeof codeScores>>,
) {
  const parts = list.map((p) => ({ ...code(row.id, p.id), points: p.points }));
  const earned = parts.map((p) => round(((p.best ?? 0) / 100) * p.points));
  return {
    score: round((row.questionScore ?? 0) + earned.reduce((sum, e) => sum + e, 0)),
    judging: parts.some((p) => p.judging),
  };
}

const contextRows = (db: Database) =>
  db
    .select({
      attempt: attempts,
      student: users.displayName,
      exam: { id: exams.id, title: exams.title, reveal: exams.reveal, endsAt: exams.endsAt },
      assignment: { id: assignments.id, dueAt: assignments.dueAt },
      quiz: {
        id: quizzes.id,
        title: quizzes.title,
        reveal: quizzes.reveal,
        subject: quizzes.subject,
      },
    })
    .from(attempts)
    .innerJoin(users, eq(users.id, attempts.userId))
    .leftJoin(exams, eq(exams.id, attempts.examId))
    .leftJoin(assignmentItems, eq(assignmentItems.id, attempts.assignmentItemId))
    .leftJoin(assignments, eq(assignments.id, assignmentItems.assignmentId))
    .leftJoin(
      quizzes,
      eq(quizzes.id, sql`coalesce(${assignmentItems.quizId}, ${attempts.practiceQuizId})`),
    )
    // Lượt tự luyện không thuộc lớp nào.
    .leftJoin(
      classrooms,
      eq(classrooms.id, sql`coalesce(${exams.classroomId}, ${assignments.classroomId})`),
    );

type ContextRow = Awaited<ReturnType<typeof contextRows>>[number];

async function toAttempt(
  db: Database,
  storage: FileStorage | null,
  row: ContextRow,
  forTeacher: boolean,
): Promise<Attempt> {
  const { attempt, exam, assignment, quiz, student } = row;
  const now = new Date();
  const order = attempt.orderJson as QuestionOrder | null;
  const sheet = readQuestions(attempt.questionsJson);
  const questions = forTeacher ? sheet : arrange(sheet, order);
  const list = exam ? await problemsOf(db, exam.id) : [];
  const code = await codeScores(db, list.length > 0 ? [attempt.id] : []);
  const practice = attempt.practiceQuizId !== null;
  // Tự luyện là để biết ngay mình sai đâu, dù bộ đó khi giao thì giấu điểm.
  const reveal = practice ? "submit" : (exam?.reveal ?? quiz?.reveal ?? "never");
  const closesAt = exam ? exam.endsAt : (assignment?.dueAt ?? null);
  const submitted = attempt.status === "SUBMITTED";
  const visible = submitted && (forTeacher || isRevealed(reveal, closesAt, now));
  const [award] =
    practice && visible
      ? await db
          .select({ points: xpTransactions.points })
          .from(xpTransactions)
          .where(
            and(
              eq(xpTransactions.userId, attempt.userId),
              eq(xpTransactions.sourceId, attempt.id),
              inArray(xpTransactions.sourceType, ["quiz", "quiz_more"]),
            ),
          )
      : [];
  return attemptSchema.parse({
    id: attempt.id,
    kind: exam ? "exam" : practice ? "practice" : "quiz",
    subject: practice ? quiz?.subject : null,
    title: exam?.title ?? quiz?.title,
    student,
    parentId: exam?.id ?? assignment?.id ?? quiz?.id,
    status: attempt.status,
    startedAt: attempt.startedAt.toISOString(),
    deadlineAt: iso(attempt.deadlineAt),
    submittedAt: iso(attempt.submittedAt),
    savedAt: iso(attempt.savedAt),
    serverNow: now.toISOString(),
    questions: questions.map(publicQuestion),
    numbers:
      forTeacher && order
        ? Object.fromEntries(order.questions.map((questionId, i) => [questionId, i + 1]))
        : null,
    images: await questionImages(db, storage, questions),
    answers: attempt.answersJson,
    problems: list.map((p) => {
      const { best, judging, count: submissionCount } = code(attempt.id, p.id);
      const earned = visible && !judging ? round(((best ?? 0) / 100) * p.points) : null;
      return { slug: p.slug, title: p.title, points: p.points, submissionCount, earned };
    }),
    reveal,
    result: visible
      ? {
          ...attemptScore(attempt, list, code),
          total: totalPoints(questions) + totalPoints(list),
          xp: award?.points ?? 0,
          questions,
        }
      : null,
  });
}

export async function loadAttempt(
  db: Database,
  storage: FileStorage | null,
  id: string,
  userId: string,
): Promise<Attempt> {
  const mine = and(eq(attempts.id, id), eq(attempts.userId, userId));
  await closeExpired(db, mine);
  const [row] = await contextRows(db).where(mine);
  if (!row) throw notFound();
  return toAttempt(db, storage, row, false);
}

/** Chỉ giáo viên của lớp chứa lượt làm này đọc được, kèm code đã nộp. */
export async function loadTeacherAttempt(
  db: Database,
  storage: FileStorage | null,
  id: string,
  user: AuthUser,
): Promise<TeacherAttempt> {
  // Bài tự luyện là chuyện riêng của em, không ai xem hộ.
  const where = and(eq(attempts.id, id), isNull(attempts.practiceQuizId), managed(user));
  const [allowed] = await contextRows(db).where(where);
  if (!allowed) throw notFound();
  await closeExpired(db, eq(attempts.id, id));
  const [row] = await contextRows(db).where(where);
  const sent = await db
    .select({ submission: submissions, slug: problems.slug })
    .from(submissions)
    .innerJoin(problems, eq(problems.id, submissions.problemId))
    .where(eq(submissions.examAttemptId, id))
    .orderBy(desc(submissions.submittedAt));
  return teacherAttemptSchema.parse({
    ...(await toAttempt(db, storage, row ?? allowed, true)),
    submissions: sent.map(({ submission: s, slug }) => ({
      id: s.id,
      submittedAt: s.submittedAt.toISOString(),
      late: false,
      score: s.score,
      total: 100,
      verdict: s.verdict,
      languageCode: s.languageCode,
      content: s.sourceCode,
      problemSlug: slug,
    })),
  });
}

/** Lượt thi đang mở của người này, để nhận bài code. Khoá dòng để không nộp chen vào lúc chốt bài. */
export async function openExamAttempt(tx: Database, id: string, userId: string, problemId: string) {
  const [row] = await tx
    .select({ attempt: attempts })
    .from(attempts)
    .innerJoin(examProblems, eq(examProblems.examId, attempts.examId))
    .where(
      and(eq(attempts.id, id), eq(attempts.userId, userId), eq(examProblems.problemId, problemId)),
    )
    .for("share", { of: attempts });
  if (!row) throw notFound();
  if (row.attempt.status !== "IN_PROGRESS") {
    throw conflict("ATTEMPT_CLOSED", "Bài thi đã nộp nên không gửi thêm code được nữa");
  }
  if (over(row.attempt.deadlineAt, new Date())) throw timeUp();
}

/** Đang thi bài nào thì không nộp luyện tập bài đó để dò kết quả. */
export async function assertNotInExam(db: Database, userId: string, problemId: string) {
  const [row] = await db
    .select({ deadlineAt: attempts.deadlineAt })
    .from(attempts)
    .innerJoin(examProblems, eq(examProblems.examId, attempts.examId))
    .where(
      and(
        eq(attempts.userId, userId),
        eq(attempts.status, "IN_PROGRESS"),
        eq(examProblems.problemId, problemId),
      ),
    );
  if (row && !over(row.deadlineAt, new Date())) {
    throw conflict("IN_EXAM", "Bài này đang nằm trong kỳ thi của em. Hãy nộp ở phòng thi.");
  }
}
