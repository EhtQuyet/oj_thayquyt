import { type Quiz, quizSchema, type QuizSummary, type SaveQuizBody } from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, desc, eq, sql } from "drizzle-orm";
import type { AuthUser } from "../auth/sessions.ts";
import { conflict, copyTitle, notFound } from "./shared.ts";

const { assignmentItems, quizzes } = schema;

/** Bộ câu hỏi có đáp án nên chỉ người soạn mở được, kể cả giáo viên khác cũng không. */
const own = (id: string, user: AuthUser) => and(eq(quizzes.id, id), eq(quizzes.createdBy, user.id));
// Ghi rõ tên bảng: truy vấn một bảng thì drizzle bỏ tiền tố, và "id" sẽ trỏ nhầm sang bảng trong ngoặc.
const usedCount = sql<number>`(select count(*)::int from ${assignmentItems} where ${assignmentItems}.quiz_id = ${quizzes}.id)`;

export const listQuizzes = (db: Database, user: AuthUser): Promise<QuizSummary[]> =>
  db
    .select({
      id: quizzes.id,
      title: quizzes.title,
      durationMinutes: quizzes.durationMinutes,
      questionCount: sql<number>`jsonb_array_length(${quizzes.questionsJson})`,
      points: sql<number>`(select coalesce(sum((q->>'points')::int), 0)::int from jsonb_array_elements(${quizzes.questionsJson}) q)`,
      usedCount,
    })
    .from(quizzes)
    .where(eq(quizzes.createdBy, user.id))
    .orderBy(desc(quizzes.updatedAt));

export async function loadQuiz(db: Database, id: string, user: AuthUser): Promise<Quiz> {
  const [found] = await db.select({ quiz: quizzes, usedCount }).from(quizzes).where(own(id, user));
  if (!found) throw notFound();
  const { questionsJson: questions, ...quiz } = found.quiz;
  return quizSchema.parse({ ...quiz, questions, usedCount: found.usedCount });
}

export async function createQuiz(db: Database, title: string, user: AuthUser): Promise<string> {
  const [created] = await db
    .insert(quizzes)
    .values({ title, createdBy: user.id })
    .returning({ id: quizzes.id });
  if (!created) throw new Error("Không tạo được bộ câu hỏi");
  return created.id;
}

export async function copyQuiz(db: Database, id: string, user: AuthUser): Promise<string> {
  const [found] = await db.select().from(quizzes).where(own(id, user));
  if (!found) throw notFound();
  const { title, questionsJson, durationMinutes, reveal } = found;
  const [made] = await db
    .insert(quizzes)
    .values({
      title: copyTitle(title),
      questionsJson,
      durationMinutes,
      reveal,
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
  {
    questions,
    ...rest
  }: Omit<SaveQuizBody, "durationMinutes"> & { durationMinutes: number | null },
) {
  return db.transaction(async (tx) => {
    const [found] = await tx.select({ usedCount }).from(quizzes).where(own(id, user));
    if (!found) throw notFound();
    if (questions.length === 0 && found.usedCount > 0) {
      throw conflict("QUIZ_IN_USE", "Bộ câu hỏi đang được giao nên cần ít nhất một câu");
    }
    await tx
      .update(quizzes)
      .set({ ...rest, questionsJson: questions })
      .where(eq(quizzes.id, id));
  });
}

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
    await tx.delete(quizzes).where(eq(quizzes.id, id));
  });
}
