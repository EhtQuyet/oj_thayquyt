import {
  type CheckedQuestion,
  type checkInputSchema,
  type fixQuestionInputSchema,
  type markQuestionInputSchema,
  type Question,
  type QuestionCheck,
  questionCheckSchema,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import type { FileStorage } from "@thayquyt/db/storage";
import { and, eq, inArray } from "drizzle-orm";
import { createHash } from "node:crypto";
import type { z } from "zod";
import type { AuthUser } from "../auth/sessions.ts";
import { readQuestions } from "../classes/attempts.ts";
import { loadQuiz, saveOneQuestion, visibleQuiz } from "../classes/quizzes.ts";
import { conflict, notFound } from "../classes/shared.ts";
import { questionImages } from "../files/store.ts";
import { loadChapter } from "../journey/studio.ts";

const { questionChecks, quizzes } = schema;

/** `questionSchema` trả các ô theo một thứ tự cố định, nên cùng nội dung thì luôn cùng một dấu. */
export const stampOf = (question: Question) =>
  createHash("sha256").update(JSON.stringify(question)).digest("hex").slice(0, 32);

export async function loadCheck(
  db: Database,
  storage: FileStorage | null,
  { kind, id }: z.output<typeof checkInputSchema>,
  user: AuthUser,
): Promise<QuestionCheck> {
  const item =
    kind === "journey" ? await loadChapter(db, id, user) : await loadQuiz(db, storage, id, user);
  const parts =
    "levels" in item
      ? item.levels.flatMap(({ title, quiz }) => (quiz ? [{ quizId: quiz.id, title }] : []))
      : [{ quizId: item.id, title: item.title }];
  // Hai ải dùng chung một bộ thì đọc một lần.
  const groups = parts.filter((p, i) => parts.findIndex((o) => o.quizId === p.quizId) === i);
  const ids = groups.map((g) => g.quizId);
  const [sets, marks] =
    ids.length === 0
      ? [[], []]
      : await Promise.all([
          db
            .select({ id: quizzes.id, json: quizzes.questionsJson })
            .from(quizzes)
            .where(inArray(quizzes.id, ids)),
          db.select().from(questionChecks).where(inArray(questionChecks.quizId, ids)),
        ]);
  const full = groups.map((g) => ({
    ...g,
    questions: readQuestions(sets.find((s) => s.id === g.quizId)?.json ?? []).map((question) => {
      const stamp = stampOf(question);
      return {
        question,
        stamp,
        checked: marks.some(
          (m) => m.quizId === g.quizId && m.questionId === question.id && m.stamp === stamp,
        ),
      };
    }),
  }));
  return questionCheckSchema.parse({
    ...item,
    kind,
    missing: "missing" in item ? item.missing : [],
    groups: full,
    images: await questionImages(
      db,
      storage,
      full.flatMap((g) => g.questions.map((q) => q.question)),
    ),
  });
}

const changed = () =>
  conflict("QUESTION_CHANGED", "Câu này vừa được sửa ở nơi khác. Tải lại trang để đọc bản mới.");

async function findQuestion(
  tx: Database,
  quizId: string,
  questionId: string,
  stamp: string,
  user: AuthUser,
) {
  const [quiz] = await tx
    .select({ json: quizzes.questionsJson })
    .from(quizzes)
    .where(visibleQuiz(quizId, user))
    .for("update");
  const question = quiz && readQuestions(quiz.json).find((q) => q.id === questionId);
  if (!question) throw notFound();
  if (stampOf(question) !== stamp) throw changed();
  return question;
}

const pass = (tx: Database, quizId: string, questionId: string, stamp: string, userId: string) =>
  tx
    .insert(questionChecks)
    .values({ quizId, questionId, stamp, userId })
    .onConflictDoUpdate({
      target: [questionChecks.quizId, questionChecks.questionId],
      set: { stamp, userId, createdAt: new Date() },
    });

export const markQuestion = (
  db: Database,
  { quizId, questionId, stamp, checked }: z.output<typeof markQuestionInputSchema>,
  user: AuthUser,
): Promise<CheckedQuestion> =>
  db.transaction(async (tx) => {
    const question = await findQuestion(tx, quizId, questionId, stamp, user);
    if (checked) await pass(tx, quizId, questionId, stamp, user.id);
    else
      await tx
        .delete(questionChecks)
        .where(and(eq(questionChecks.quizId, quizId), eq(questionChecks.questionId, questionId)));
    return { question, stamp, checked };
  });

export const fixQuestion = (
  db: Database,
  { quizId, stamp: before, question: sent }: z.output<typeof fixQuestionInputSchema>,
  user: AuthUser,
): Promise<CheckedQuestion> =>
  db.transaction(async (tx) => {
    await findQuestion(tx, quizId, sent.id, before, user);
    const question = await saveOneQuestion(tx, quizId, sent, user);
    const stamp = stampOf(question);
    await pass(tx, quizId, question.id, stamp, user.id);
    return { question, stamp, checked: true };
  });
