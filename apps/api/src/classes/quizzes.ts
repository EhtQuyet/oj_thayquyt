import {
  type Question,
  type Quiz,
  quizSchema,
  type QuizSummary,
  type saveQuizBodySchema,
  type ShareAction,
  type ShareStatus,
  type Subject,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, desc, eq, or, sql } from "drizzle-orm";

import type { AuthUser } from "../auth/sessions.ts";
import { isPublisher } from "../courses/workflow.ts";
import type { FileStorage } from "@thayquyt/db/storage";
import type { z } from "zod";
import { assertQuestionImages, questionImages } from "../files/store.ts";
import { nextShare, oneVisible, shareAfterEdit, visibleTo } from "../library/share.ts";
import { inReviewedJourney, reviewAgain } from "../journey/studio.ts";
import { readQuestions } from "./attempts.ts";
import { audit, conflict, copyTitle, notFound } from "./shared.ts";

const { assignmentItems, attempts, journeyLevels, quizzes, users } = schema;

/** Bộ câu hỏi có đáp án nên chỉ người soạn mở được. Người duyệt xem được bộ đã gửi để mở cho cả trang. */
const own = (id: string, user: AuthUser) => and(eq(quizzes.id, id), eq(quizzes.createdBy, user.id));
// Ghi rõ tên bảng: truy vấn một bảng thì drizzle bỏ tiền tố, và "id" sẽ trỏ nhầm sang bảng trong ngoặc.
const usedCount = sql<number>`(select count(*)::int from ${assignmentItems} where ${assignmentItems}.quiz_id = ${quizzes}.id)`;

/** Bộ của mình, bộ đã gửi duyệt, và bộ của một chặng hành trình người duyệt đang đọc. */
const editable = (id: string, user: AuthUser) =>
  or(oneVisible(quizzes, id, user), and(eq(quizzes.id, id), inReviewedJourney(user)));

export const questionCountOf = sql<number>`jsonb_array_length(${quizzes.questionsJson})`;
export const pointsOf = sql<number>`(select coalesce(sum((q->>'points')::numeric), 0)::float8 from jsonb_array_elements(${quizzes.questionsJson}) q)`;

export const listQuizzes = (db: Database, user: AuthUser): Promise<QuizSummary[]> =>
  db
    .select({
      id: quizzes.id,
      title: quizzes.title,
      subject: sql<Subject>`${quizzes.subject}`,
      grade: quizzes.grade,
      durationMinutes: quizzes.durationMinutes,
      questionCount: questionCountOf,
      points: pointsOf,
      usedCount,
      share: sql<ShareStatus>`${quizzes.share}`,
      own: sql<boolean>`${quizzes.createdBy} = ${user.id}`,
      author: users.displayName,
    })
    .from(quizzes)
    .innerJoin(users, eq(users.id, quizzes.createdBy))
    .where(visibleTo(quizzes, user))
    .orderBy(
      desc(sql`${quizzes.share} = 'review' and ${quizzes.createdBy} <> ${user.id}`),
      desc(quizzes.updatedAt),
    );

export async function loadQuiz(
  db: Database,
  storage: FileStorage | null,
  id: string,
  user: AuthUser,
): Promise<Quiz> {
  const [found] = await db
    .select({ quiz: quizzes, usedCount, author: users.displayName })
    .from(quizzes)
    .innerJoin(users, eq(users.id, quizzes.createdBy))
    .where(editable(id, user));
  if (!found) throw notFound();
  const { questionsJson, ...quiz } = found.quiz;
  const questions = readQuestions(questionsJson);
  const images = await questionImages(db, storage, questions);
  return quizSchema.parse({
    ...quiz,
    questions,
    images,
    usedCount: found.usedCount,
    own: quiz.createdBy === user.id,
    author: found.author,
  });
}

export async function createQuiz(
  db: Database,
  values: { title: string; subject: Subject; grade: number | null },
  user: AuthUser,
): Promise<string> {
  const [created] = await db
    .insert(quizzes)
    .values({ ...values, createdBy: user.id })
    .returning({ id: quizzes.id });
  if (!created) throw new Error("Không tạo được bộ câu hỏi");
  return created.id;
}

export async function copyQuiz(db: Database, id: string, user: AuthUser): Promise<string> {
  const [found] = await db.select().from(quizzes).where(own(id, user));
  if (!found) throw notFound();
  const { title, subject, grade, questionsJson, durationMinutes, reveal, shuffle } = found;
  const [made] = await db
    .insert(quizzes)
    .values({
      title: copyTitle(title),
      subject,
      grade,
      questionsJson,
      durationMinutes,
      reveal,
      shuffle,
      createdBy: user.id,
    })
    .returning({ id: quizzes.id });
  if (!made) throw new Error("Không chép được bộ câu hỏi");
  return made.id;
}

/** Lượt đang làm giữ bản chụp riêng nên sửa ở đây chỉ ảnh hưởng lượt bắt đầu sau. */
export function saveQuiz(
  db: Database,
  id: string,
  user: AuthUser,
  { questions, ...rest }: z.output<typeof saveQuizBodySchema>,
) {
  return db.transaction(async (tx) => {
    const [found] = await tx
      .select({ quiz: quizzes, usedCount })
      .from(quizzes)
      .where(editable(id, user));
    if (!found) throw notFound();
    if (questions.length === 0 && found.quiz.share !== "private") {
      throw conflict("QUIZ_IN_USE", "Bộ câu hỏi đang mở cho học sinh nên cần ít nhất một câu");
    }
    if (questions.length === 0 && found.usedCount > 0) {
      throw conflict("QUIZ_IN_USE", "Bộ câu hỏi đang được giao nên cần ít nhất một câu");
    }
    await assertQuestionImages(tx, questions, readQuestions(found.quiz.questionsJson), user.id);
    await tx
      .update(quizzes)
      .set({
        ...rest,
        questionsJson: questions,
        share: shareAfterEdit(found.quiz.share, user),
      })
      .where(eq(quizzes.id, id));
    if (!isPublisher(user)) await reviewAgain(tx, id);
  });
}

export const visibleQuiz = editable;
/** Thay đúng một câu, các câu khác giữ nguyên. Trả lại câu như đã lưu. */
export async function saveOneQuestion(
  tx: Database,
  id: string,
  question: Question,
  user: AuthUser,
): Promise<Question> {
  const [quiz] = await tx.select().from(quizzes).where(editable(id, user));
  if (!quiz) throw notFound();
  const old = readQuestions(quiz.questionsJson);
  const questions = old.map((q) => (q.id === question.id ? question : q));
  await assertQuestionImages(tx, questions, old, user.id);
  const [saved] = await tx
    .update(quizzes)
    .set({ questionsJson: questions, share: shareAfterEdit(quiz.share, user) })
    .where(eq(quizzes.id, id))
    .returning({ json: quizzes.questionsJson });
  if (!isPublisher(user)) await reviewAgain(tx, id);
  const now = readQuestions(saved?.json).find((q) => q.id === question.id);
  if (!now) throw notFound();
  return now;
}

/** Mở cho học sinh cả trang tự luyện, hoặc đóng lại. Lượt đang làm dở vẫn làm tiếp được. */
export const shareQuiz = (db: Database, id: string, action: ShareAction, user: AuthUser) =>
  db.transaction(async (tx) => {
    const [quiz] = await tx
      .select()
      .from(quizzes)
      .where(oneVisible(quizzes, id, user))
      .for("update");
    if (!quiz) throw notFound();
    if (action === "open" && readQuestions(quiz.questionsJson).length === 0) {
      throw conflict("QUIZ_EMPTY", "Bộ câu hỏi chưa có câu nào nên chưa mở được");
    }
    const share = nextShare(action, user);
    await tx.update(quizzes).set({ share }).where(eq(quizzes.id, id));
    await audit(tx, user, "quiz.share", id, {
      before: { status: quiz.share },
      after: { status: share, title: quiz.title },
    });
    return share;
  });

export function removeQuiz(db: Database, id: string, user: AuthUser) {
  return db.transaction(async (tx) => {
    const [found] = await tx
      .select({ id: quizzes.id })
      .from(quizzes)
      .where(own(id, user))
      .for("update");
    if (!found) throw notFound();
    if ((await tx.$count(assignmentItems, eq(assignmentItems.quizId, id))) > 0) {
      throw conflict("QUIZ_IN_USE", "Bộ câu hỏi đang nằm trong một bài giao nên không xoá được");
    }
    if ((await tx.$count(attempts, eq(attempts.practiceQuizId, id))) > 0) {
      throw conflict(
        "QUIZ_IN_USE",
        "Đã có học sinh luyện bộ này nên không xoá được. Đóng lại thì học sinh không thấy nữa.",
      );
    }
    if ((await tx.$count(journeyLevels, eq(journeyLevels.quizId, id))) > 0) {
      throw conflict(
        "QUIZ_IN_USE",
        "Bộ này là câu hỏi của một ải trong hành trình, xoá thì ải trống",
      );
    }
    await tx.delete(quizzes).where(eq(quizzes.id, id));
  });
}
