import type { PracticeQuiz, Subject } from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { closeExpired, readQuestions } from "../classes/attempts.ts";
import { conflict, notFound, round } from "../classes/shared.ts";
import { pointsOf, questionCountOf } from "../classes/quizzes.ts";

const { attempts, quizzes } = schema;

export async function listPractice(
  db: Database,
  subject: Subject,
  userId: string | null,
): Promise<PracticeQuiz[]> {
  const rows = await db
    .select({
      id: quizzes.id,
      title: quizzes.title,
      grade: quizzes.grade,
      durationMinutes: quizzes.durationMinutes,
      questionCount: questionCountOf,
      points: pointsOf,
    })
    .from(quizzes)
    .where(and(eq(quizzes.share, "open"), eq(quizzes.subject, subject)))
    .orderBy(sql`${quizzes.grade} asc nulls first`, desc(quizzes.createdAt));
  if (!userId || rows.length === 0) return rows.map((row) => ({ ...row, subject, mine: null }));

  const ofSubject = and(eq(attempts.userId, userId), isNotNull(attempts.practiceQuizId));
  await closeExpired(db, ofSubject);
  const done = await db
    .select({
      id: attempts.id,
      quizId: attempts.practiceQuizId,
      status: attempts.status,
      score: attempts.questionScore,
      // Tổng điểm lấy từ bản chụp của lượt đó: đề có thể đã đổi từ sau lần làm.
      total: sql<number>`(select coalesce(sum((q->>'points')::int), 0)::int from jsonb_array_elements(${attempts.questionsJson}) q)`,
    })
    .from(attempts)
    .innerJoin(quizzes, eq(quizzes.id, attempts.practiceQuizId))
    .where(and(ofSubject, eq(quizzes.subject, subject)))
    .orderBy(desc(attempts.startedAt));
  return rows.map((row) => {
    const mine = done.filter((a) => a.quizId === row.id);
    const sent = mine.filter((a) => a.status === "SUBMITTED");
    return {
      ...row,
      subject,
      mine:
        mine.length === 0
          ? null
          : {
              openId: mine.find((a) => a.status !== "SUBMITTED")?.id ?? null,
              lastId: sent[0]?.id ?? null,
              best:
                sent.length === 0
                  ? null
                  : round(
                      Math.max(...sent.map((a) => ((a.score ?? 0) / Math.max(1, a.total)) * 100)),
                    ),
              count: sent.length,
            },
    };
  });
}

/** Làm một bộ đang mở, hoặc mở lại lượt đang dở. Luyện bao nhiêu lần cũng được. */
export async function startPractice(db: Database, quizId: string, userId: string) {
  const mine = and(eq(attempts.practiceQuizId, quizId), eq(attempts.userId, userId));
  await closeExpired(db, mine);
  return db.transaction(async (tx) => {
    const [doing] = await tx
      .select({ id: attempts.id })
      .from(attempts)
      .where(and(mine, eq(attempts.status, "IN_PROGRESS")));
    if (doing) return doing.id;
    const [quiz] = await tx
      .select()
      .from(quizzes)
      .where(and(eq(quizzes.id, quizId), eq(quizzes.share, "open")))
      .for("share");
    if (!quiz) throw notFound();
    if (readQuestions(quiz.questionsJson).length === 0) {
      throw conflict("QUIZ_EMPTY", "Bộ câu hỏi này chưa có câu nào");
    }
    const startedAt = new Date();
    const [created] = await tx
      .insert(attempts)
      .values({
        userId,
        practiceQuizId: quizId,
        questionsJson: quiz.questionsJson,
        startedAt,
        deadlineAt:
          quiz.durationMinutes === null
            ? null
            : new Date(startedAt.getTime() + quiz.durationMinutes * 60_000),
      })
      // Bấm hai lần liền: lượt thứ hai dùng lại lượt thứ nhất.
      .onConflictDoNothing()
      .returning({ id: attempts.id });
    if (created) return created.id;
    const [other] = await tx
      .select({ id: attempts.id })
      .from(attempts)
      .where(and(mine, eq(attempts.status, "IN_PROGRESS")));
    if (!other) throw new Error("Không tạo được lượt làm bài");
    return other.id;
  });
}
