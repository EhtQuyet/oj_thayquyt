import type { RoleCode } from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, eq, sql } from "drizzle-orm";
import { conflict, notFound } from "../classes/shared.ts";

const { contestParticipants, contestProblems, contests } = schema;

export const CONTEST_ROLES = ["teacher", "exam_manager"] satisfies RoleCode[];

const running = and(
  eq(contests.status, "published"),
  sql`${contests.startsAt} <= now()`,
  sql`${contests.endsAt} > now()`,
);

/** Em đã tham gia một contest đang trong giờ: đóng bot và lời giải. */
export async function inContest(db: Database, userId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: contests.id })
    .from(contestParticipants)
    .innerJoin(contests, eq(contests.id, contestParticipants.contestId))
    .where(and(eq(contestParticipants.userId, userId), running))
    .limit(1);
  return row !== undefined;
}

/** Bài đang nằm trong contest của em thì chỉ nộp ở contest, để không dò kết quả mà khỏi bị phạt. */
export async function assertNotInContest(db: Database, userId: string, problemId: string) {
  const [row] = await db
    .select({ id: contests.id })
    .from(contestParticipants)
    .innerJoin(contests, eq(contests.id, contestParticipants.contestId))
    .innerJoin(contestProblems, eq(contestProblems.contestId, contests.id))
    .where(
      and(
        eq(contestParticipants.userId, userId),
        eq(contestProblems.problemId, problemId),
        running,
      ),
    )
    .limit(1);
  if (row) {
    throw conflict("IN_CONTEST", "Bài này đang nằm trong contest của em. Hãy nộp ở trang contest.");
  }
}

/** Kiểm tra trước khi nhận bài nộp cho contest: đã tham gia, bài có trong đề, còn trong giờ. */
export async function openContest(tx: Database, id: string, userId: string, problemId: string) {
  const [row] = await tx
    .select({ startsAt: contests.startsAt, endsAt: contests.endsAt })
    .from(contests)
    .innerJoin(contestProblems, eq(contestProblems.contestId, contests.id))
    .innerJoin(contestParticipants, eq(contestParticipants.contestId, contests.id))
    .where(
      and(
        eq(contests.id, id),
        eq(contests.status, "published"),
        eq(contestProblems.problemId, problemId),
        eq(contestParticipants.userId, userId),
      ),
    )
    .for("share", { of: contests });
  if (!row) throw notFound();
  const now = new Date();
  if (!row.startsAt || !row.endsAt || now < row.startsAt) {
    throw conflict("CONTEST_NOT_OPEN", "Chưa tới giờ contest");
  }
  if (now >= row.endsAt)
    throw conflict("CONTEST_CLOSED", "Contest đã hết giờ nên không nhận thêm bài");
}
