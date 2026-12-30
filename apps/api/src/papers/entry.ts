import type { RoleCode } from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, eq, isNull, sql } from "drizzle-orm";
import { conflict, notFound } from "../classes/shared.ts";

const { papers, trials } = schema;

/** Đề thi mở ra cho mọi người, nên việc soạn thuộc về người duyệt nội dung và người quản lý kỳ thi. */
export const PAPER_ROLES = ["content_editor", "exam_manager"] satisfies RoleCode[];

const running = and(isNull(trials.finishedAt), sql`${trials.deadlineAt} > now()`);

/** Lượt thi thử còn giờ. Mỗi người chỉ có một lượt như vậy. */
export async function runningTrial(db: Database, userId: string) {
  const [row] = await db
    .select({
      id: trials.id,
      paperId: trials.paperId,
      title: papers.title,
      deadlineAt: trials.deadlineAt,
      problems: trials.problemsJson,
    })
    .from(trials)
    .innerJoin(papers, eq(papers.id, trials.paperId))
    .where(and(eq(trials.userId, userId), running))
    .limit(1);
  return row ?? null;
}

/** Bài đang nằm trong lượt thi thử thì chỉ nộp ở đó, để kết quả của lượt thi đầy đủ. */
export async function assertNotInTrial(db: Database, userId: string, problemId: string) {
  const trial = await runningTrial(db, userId);
  if (trial?.problems.some((p) => p.id === problemId)) {
    throw conflict("IN_TRIAL", "Bài này đang nằm trong lượt thi thử của em. Hãy nộp ở đó.");
  }
}

/** Kiểm tra trước khi nhận bài nộp. Khoá dòng để không nộp chen vào lúc em bấm kết thúc. */
export async function openTrial(tx: Database, id: string, userId: string, problemId: string) {
  const [row] = await tx
    .select()
    .from(trials)
    .where(and(eq(trials.id, id), eq(trials.userId, userId)))
    .for("share");
  if (!row?.problemsJson.some((p) => p.id === problemId)) throw notFound();
  if (row.finishedAt || new Date() >= row.deadlineAt) {
    throw conflict("TRIAL_CLOSED", "Lượt thi thử đã kết thúc nên không nhận thêm bài");
  }
}
