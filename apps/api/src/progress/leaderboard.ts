import {
  type Leaderboard,
  LEADERBOARD_SIZE,
  type leaderboardQuerySchema,
  type Period,
  TIME_ZONE,
} from "@thayquyt/contracts";
import { type Database, dayOf, schema } from "@thayquyt/db";
import type { FileStorage } from "@thayquyt/db/storage";
import { and, asc, desc, eq, gt, gte, inArray, type SQL, sql } from "drizzle-orm";
import type { z } from "zod";
import { bugColorOf } from "../auth/me.ts";
import { imageLink, keyOf } from "../files/store.ts";
import { countStreaks, tasksByDay } from "./progress.ts";
import { latestRatings } from "./rating.ts";

const { educationLevels, studentProfiles, users, xpTransactions } = schema;

/** Tuần bắt đầu từ thứ Hai, tháng từ ngày 1, đều theo giờ Việt Nam. */
export async function startOf(db: Database, period: Period): Promise<Date | null> {
  if (period === "all") return null;
  const [row] = await db
    .select({
      at: sql<string>`(extract(epoch from date_trunc(${period}, now() at time zone ${TIME_ZONE}) at time zone ${TIME_ZONE}) * 1000)::bigint::text`,
    })
    .from(sql`(select 1) as mot`);
  return new Date(Number(row?.at));
}

/** Các con số phụ của những em có tên trong bảng. */
async function figuresOf(db: Database, userIds: string[]) {
  if (userIds.length === 0) return () => null;
  const latest = latestRatings(db).as("latest");
  const [totals, ratings, days] = await Promise.all([
    db
      .select({
        userId: xpTransactions.userId,
        xp: sql<number>`sum(${xpTransactions.points})::int`,
        solved: sql<number>`(count(*) filter (where ${xpTransactions.sourceType} = 'problem'))::int`,
      })
      .from(xpTransactions)
      .where(inArray(xpTransactions.userId, userIds))
      .groupBy(xpTransactions.userId),
    db.select().from(latest).where(inArray(latest.userId, userIds)),
    tasksByDay(db, userIds),
  ]);
  const total = new Map(totals.map((t) => [t.userId, t]));
  const rating = new Map(ratings.map((r) => [r.userId, r.rating]));
  const today = dayOf(new Date());
  return (id: string) => ({
    totalXp: total.get(id)?.xp ?? 0,
    solved: total.get(id)?.solved ?? 0,
    rating: rating.get(id) ?? null,
    ...countStreaks(
      (days.get(id) ?? []).map((d) => d.day),
      today,
    ),
  });
}

/** Xếp mọi em trừ em đã tự ẩn. Mỗi dòng có biệt danh, chưa đặt thì là tên hiển thị, kèm ảnh đại diện, màu quýt, cấp học và các con số. */
export async function loadLeaderboard(
  db: Database,
  storage: FileStorage | null,
  userId: string,
  { period, level, by }: z.output<typeof leaderboardQuerySchema>,
): Promise<Leaderboard> {
  const since = by === "xp" ? await startOf(db, period) : null;
  const latest = latestRatings(db).as("latest");
  const scores =
    by === "xp"
      ? db
          .select({
            userId: xpTransactions.userId,
            score: sql<number>`sum(${xpTransactions.points})::int`.as("score"),
          })
          .from(xpTransactions)
          .where(since ? gte(xpTransactions.createdAt, since) : undefined)
          .groupBy(xpTransactions.userId)
          .having(sql`sum(${xpTransactions.points}) > 0`)
          .as("scores")
      : db
          .select({ userId: latest.userId, score: sql<number>`${latest.rating}`.as("score") })
          .from(latest)
          .as("scores");
  const filters: (SQL | undefined)[] = [
    eq(users.status, "active"),
    eq(studentProfiles.profileVisibility, "public"),
    level ? eq(educationLevels.code, level) : undefined,
  ];
  const ranked = db
    .select({
      userId: sql<string>`${scores.userId}`.as("ranked_user_id"),
      nickname: sql<string>`coalesce(${studentProfiles.publicNickname}, ${users.displayName})`.as(
        "nickname",
      ),
      bugColor: studentProfiles.bugColor,
      avatarKey: keyOf(users.avatarId).as("avatar_key"),
      levelCode: sql<string>`${educationLevels.code}`.as("level_code"),
      levelName: sql<string>`${educationLevels.name}`.as("level_name"),
      score: sql<number>`${scores.score}`.as("ranked_score"),
      rank: sql<number>`(rank() over (order by ${scores.score} desc))::int`.as("rank"),
    })
    .from(scores)
    .innerJoin(users, eq(users.id, scores.userId))
    .innerJoin(studentProfiles, eq(studentProfiles.userId, scores.userId))
    .innerJoin(educationLevels, eq(educationLevels.id, studentProfiles.educationLevelId))
    .where(and(...filters))
    .as("ranked");
  const [rows, [mine]] = await Promise.all([
    db
      .select()
      .from(ranked)
      .orderBy(asc(ranked.rank), asc(ranked.nickname), desc(ranked.userId))
      .limit(LEADERBOARD_SIZE),
    db.select().from(ranked).where(eq(ranked.userId, userId)),
  ]);
  const [next] = mine
    ? await db
        .select({ rank: ranked.rank, score: ranked.score })
        .from(ranked)
        .where(gt(ranked.score, mine.score))
        .orderBy(asc(ranked.score))
        .limit(1)
    : [];
  const figures = await figuresOf(
    db,
    rows.map((r) => r.userId),
  );
  const avatars = await Promise.all(rows.map((r) => imageLink(storage, r.avatarKey)));
  return {
    since: since?.toISOString() ?? null,
    rows: rows.map((r, i) => {
      const { totalXp = 0, ...rest } = figures(r.userId) ?? {
        rating: null,
        solved: 0,
        streak: 0,
        bestStreak: 0,
      };
      return {
        ...rest,
        rank: r.rank,
        nickname: r.nickname,
        bugColor: bugColorOf(r.userId, r.bugColor),
        avatar: avatars[i] ?? null,
        level: { code: r.levelCode, name: r.levelName },
        xp: by === "xp" ? r.score : totalXp,
        me: r.userId === userId,
      };
    }),
    me: mine ? { rank: mine.rank, score: mine.score, next: next ?? null } : null,
  };
}
