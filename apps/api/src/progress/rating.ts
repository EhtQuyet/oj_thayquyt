import { RATING_FLOOR, RATING_START } from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, asc, desc, eq, inArray, isNull, lte, sql } from "drizzle-orm";
import { problemsOf, rank } from "../contests/contests.ts";

const { contestParticipants, contests, ratingChanges, submissions } = schema;

export interface Player {
  userId: string;
  rank: number;
  rating: number;
  /** Số contest đã được tính trước đó. */
  played: number;
}

/** Vài contest đầu rating đổi nhanh để mau về đúng chỗ. */
const NEWCOMER = 5;
const stepOf = (played: number) => (played < NEWCOMER ? 160 : 100);

/**
 * Kiểu Elo: coi contest là các trận tay đôi giữa mọi cặp người chơi. Hơn được nhiều người hơn mức
 * rating hai bên dự đoán thì tăng, kém hơn thì giảm; bằng hạng là hoà.
 */
export function newRatings(players: Player[]): Map<string, number> {
  const others = players.length - 1;
  return new Map(
    players.map((p) => {
      let gap = 0;
      for (const o of players) {
        if (o === p) continue;
        const actual = p.rank < o.rank ? 1 : p.rank === o.rank ? 0.5 : 0;
        gap += actual - 1 / (1 + 10 ** ((o.rating - p.rating) / 400));
      }
      const change = others > 0 ? Math.round((stepOf(p.played) * gap) / others) : 0;
      return [p.userId, Math.max(RATING_FLOOR, p.rating + change)];
    }),
  );
}

/** Rating hiện tại của mọi người đã từng được tính. */
export const latestRatings = (db: Database) =>
  db
    .selectDistinctOn([ratingChanges.userId], {
      userId: ratingChanges.userId,
      rating: ratingChanges.after,
    })
    .from(ratingChanges)
    .orderBy(asc(ratingChanges.userId), desc(ratingChanges.createdAt));

/** Tính rating cho một contest đã xong, cũ trước mới sau. Trả false khi không còn contest nào. */
export function settleNextContest(db: Database): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [contest] = await tx
      .select()
      .from(contests)
      .where(
        and(
          eq(contests.status, "published"),
          isNull(contests.ratedAt),
          lte(contests.endsAt, sql`now()`),
          // Còn bài đang chờ chấm thì bảng điểm chưa phải bảng cuối.
          sql`not exists (select 1 from ${submissions} where ${submissions.contestId} = ${contests.id} and ${submissions.verdict} is null)`,
        ),
      )
      .orderBy(asc(contests.endsAt), asc(contests.id))
      .limit(1)
      .for("update", { skipLocked: true });
    if (!contest) return false;

    const list = await problemsOf(tx, contest.id);
    const rows = await rank(tx, contest, list, { me: null, realNames: false });
    const seats = await tx
      .select({ seat: contestParticipants.seat, userId: contestParticipants.userId })
      .from(contestParticipants)
      .where(eq(contestParticipants.contestId, contest.id));
    const userAt = new Map(seats.map((s) => [s.seat, s.userId]));
    // Ghi tên mà không nộp bài nào thì rating giữ nguyên.
    const ranked = rows.flatMap((row) => {
      const userId = userAt.get(row.seat);
      if (!userId || !row.cells.some((c) => c.attempts > 0)) return [];
      return [{ userId, rank: row.rank ?? 0 }];
    });
    if (ranked.length >= 2) {
      const ids = ranked.map((r) => r.userId);
      const latest = latestRatings(tx).as("latest");
      const [ratings, counts] = await Promise.all([
        tx.select().from(latest).where(inArray(latest.userId, ids)),
        tx
          .select({ userId: ratingChanges.userId, played: sql<number>`count(*)::int` })
          .from(ratingChanges)
          .where(inArray(ratingChanges.userId, ids))
          .groupBy(ratingChanges.userId),
      ]);
      const ratingOf = new Map(ratings.map((r) => [r.userId, r.rating]));
      const playedBy = new Map(counts.map((c) => [c.userId, c.played]));
      const players = ranked.map((r) => ({
        ...r,
        rating: ratingOf.get(r.userId) ?? RATING_START,
        played: playedBy.get(r.userId) ?? 0,
      }));
      const after = newRatings(players);
      await tx.insert(ratingChanges).values(
        players.map(({ userId, rank: place, rating }) => ({
          contestId: contest.id,
          userId,
          rank: place,
          players: players.length,
          before: rating,
          after: after.get(userId) ?? rating,
        })),
      );
    }
    await tx.update(contests).set({ ratedAt: new Date() }).where(eq(contests.id, contest.id));
    return true;
  });
}
