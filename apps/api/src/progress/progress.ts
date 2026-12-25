import { ACTIVITY_DAYS, type Progress, TIME_ZONE } from "@thayquyt/contracts";
import {
  addDays,
  type Database,
  dayOf,
  type MissionPeriod,
  MISSIONS,
  periodStart,
  schema,
  TASK_SOURCES,
} from "@thayquyt/db";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";

const { contests, ratingChanges, studentProfiles, xpTransactions } = schema;
const RATING_HISTORY = 20;

// Múi giờ viết thẳng vào câu lệnh: biểu thức này đứng trong GROUP BY nên không dùng tham số được.
const vnDay = sql<string>`to_char(${xpTransactions.createdAt} at time zone ${sql.raw(`'${TIME_ZONE}'`)}, 'YYYY-MM-DD')`;

/** Số việc đã làm mỗi ngày, theo giờ Việt Nam, cũ trước mới sau. */
export async function tasksByDay(db: Database, userIds: string[]) {
  const found = new Map<string, { day: string; count: number }[]>(userIds.map((id) => [id, []]));
  if (userIds.length === 0) return found;
  const rows = await db
    .select({ userId: xpTransactions.userId, day: vnDay, count: sql<number>`count(*)::int` })
    .from(xpTransactions)
    .where(
      and(
        inArray(xpTransactions.userId, userIds),
        inArray(xpTransactions.sourceType, [...TASK_SOURCES]),
      ),
    )
    .groupBy(xpTransactions.userId, sql`2`)
    .orderBy(asc(sql`2`));
  for (const { userId, ...rest } of rows) found.get(userId)?.push(rest);
  return found;
}

/** `days` xếp cũ trước mới sau, không trùng. Hôm nay chưa làm gì thì chuỗi tới hôm qua vẫn còn. */
export function countStreaks(days: string[], today: string) {
  let run = 0;
  let best = 0;
  let last = "";
  for (const day of days) {
    run = last !== "" && addDays(last, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    last = day;
  }
  const alive = last === today || last === addDays(today, -1);
  return { streak: alive ? run : 0, bestStreak: best };
}

const lastDay = (period: MissionPeriod, from: string) =>
  addDays(period === "week" ? addDays(from, 7) : periodStart("month", addDays(from, 31)), -1);

export async function loadProgress(
  db: Database,
  userId: string,
  now = new Date(),
): Promise<Progress> {
  const today = dayOf(now);
  const [[profile], byUser, ratings] = await Promise.all([
    db
      .select({ goal: studentProfiles.dailyGoal })
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, userId)),
    tasksByDay(db, [userId]),
    db
      .select({
        contestId: contests.id,
        title: contests.title,
        endsAt: contests.endsAt,
        rank: ratingChanges.rank,
        players: ratingChanges.players,
        before: ratingChanges.before,
        after: ratingChanges.after,
      })
      .from(ratingChanges)
      .innerJoin(contests, eq(contests.id, ratingChanges.contestId))
      .where(eq(ratingChanges.userId, userId))
      .orderBy(desc(ratingChanges.createdAt))
      .limit(RATING_HISTORY),
  ]);
  const active = byUser.get(userId) ?? [];
  const countOn = new Map(active.map((d) => [d.day, d.count]));
  return {
    goal: profile?.goal ?? 1,
    ...countStreaks(
      active.map((d) => d.day),
      today,
    ),
    days: Array.from({ length: ACTIVITY_DAYS }, (_, i) => {
      const day = addDays(today, i - ACTIVITY_DAYS + 1);
      return { day, count: countOn.get(day) ?? 0 };
    }),
    missions: (["week", "month"] as const).map((period) => {
      const from = periodStart(period, today);
      return {
        period,
        from,
        to: lastDay(period, from),
        done: active.filter((d) => d.day >= from).reduce((sum, d) => sum + d.count, 0),
        steps: MISSIONS[period],
      };
    }),
    ratings: ratings.map((r) => ({ ...r, endsAt: r.endsAt?.toISOString() ?? "" })),
  };
}
