import {
  type Achievements,
  type Badge,
  type BadgeCode,
  BADGES,
  type Leaderboard,
  LEADERBOARD_SIZE,
  leaderboardQuerySchema,
  type Period,
  TIME_ZONE,
  type XpSource,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, asc, desc, eq, gt, gte, type SQL, sql } from "drizzle-orm";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import { bugColorOf } from "../auth/me.ts";

const { educationLevels, studentProfiles, users, xpTransactions } = schema;
const RECENT = 10;

/** Tuần bắt đầu từ thứ Hai, tháng từ ngày 1, đều theo giờ Việt Nam. */
async function startOf(db: Database, period: Period): Promise<Date | null> {
  if (period === "all") return null;
  const [row] = await db
    .select({
      at: sql<string>`(extract(epoch from date_trunc(${period}, now() at time zone ${TIME_ZONE}) at time zone ${TIME_ZONE}) * 1000)::bigint::text`,
    })
    .from(sql`(select 1) as mot`);
  return new Date(Number(row?.at));
}

type Entry = Pick<typeof xpTransactions.$inferSelect, "sourceType" | "difficulty" | "createdAt">;

/** `entries` xếp từ cũ tới mới. Huy hiệu đạt vào lúc của việc thứ `need`. */
export function countBadges(entries: Entry[]): Badge[] {
  return (Object.keys(BADGES) as BadgeCode[]).map((code) => {
    const { source, need, difficulty } = BADGES[code];
    const matching = entries.filter(
      (e) => e.sourceType === source && (!difficulty || e.difficulty === difficulty),
    );
    return {
      code,
      need,
      done: Math.min(matching.length, need),
      earnedAt: matching[need - 1]?.createdAt.toISOString() ?? null,
    };
  });
}

async function achievements(db: Database, userId: string): Promise<Achievements> {
  const [entries, monday] = await Promise.all([
    db
      .select()
      .from(xpTransactions)
      .where(eq(xpTransactions.userId, userId))
      .orderBy(asc(xpTransactions.createdAt), asc(xpTransactions.id)),
    startOf(db, "week"),
  ]);
  const sum = (list: typeof entries) => list.reduce((total, e) => total + e.points, 0);
  return {
    total: sum(entries),
    week: sum(entries.filter((e) => monday !== null && e.createdAt >= monday)),
    badges: countBadges(entries),
    recent: entries
      .slice(-RECENT)
      .reverse()
      .map(({ id, sourceType, points, reason, createdAt }) => ({
        id,
        source: sourceType as XpSource,
        points,
        reason,
        createdAt: createdAt.toISOString(),
      })),
  };
}

/** Chỉ xếp những em đã tự bật hiện tên. Mỗi dòng chỉ có biệt danh, màu quýt, cấp học và điểm. */
async function leaderboard(
  db: Database,
  userId: string,
  { period, level }: { period: Period; level?: string },
): Promise<Leaderboard> {
  const since = await startOf(db, period);
  const filters: (SQL | undefined)[] = [
    eq(users.status, "active"),
    eq(studentProfiles.profileVisibility, "public"),
    sql`${studentProfiles.publicNickname} is not null`,
    since ? gte(xpTransactions.createdAt, since) : undefined,
    level ? eq(educationLevels.code, level) : undefined,
  ];
  const xp = sql<number>`sum(${xpTransactions.points})::int`;
  const ranked = db
    .select({
      userId: xpTransactions.userId,
      nickname: studentProfiles.publicNickname,
      bugColor: studentProfiles.bugColor,
      levelCode: sql<string>`${educationLevels.code}`.as("level_code"),
      levelName: sql<string>`${educationLevels.name}`.as("level_name"),
      xp: xp.as("xp"),
      rank: sql<number>`(rank() over (order by sum(${xpTransactions.points}) desc))::int`.as(
        "rank",
      ),
    })
    .from(xpTransactions)
    .innerJoin(users, eq(users.id, xpTransactions.userId))
    .innerJoin(studentProfiles, eq(studentProfiles.userId, xpTransactions.userId))
    .innerJoin(educationLevels, eq(educationLevels.id, studentProfiles.educationLevelId))
    .where(and(...filters))
    .groupBy(
      xpTransactions.userId,
      studentProfiles.publicNickname,
      studentProfiles.bugColor,
      educationLevels.code,
      educationLevels.name,
    )
    .having(sql`sum(${xpTransactions.points}) > 0`)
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
        .select({ rank: ranked.rank, xp: ranked.xp })
        .from(ranked)
        .where(gt(ranked.xp, mine.xp))
        .orderBy(asc(ranked.xp))
        .limit(1)
    : [];
  return {
    since: since?.toISOString() ?? null,
    rows: rows.map((r) => ({
      rank: r.rank,
      nickname: r.nickname ?? "",
      bugColor: bugColorOf(r.userId, r.bugColor),
      level: { code: r.levelCode, name: r.levelName },
      xp: r.xp,
      me: r.userId === userId,
    })),
    me: mine ? { rank: mine.rank, xp: mine.xp, next: next ?? null } : null,
  };
}

export function achievementService(deps: Dependencies): ServiceSchema {
  const { db } = deps;
  const defineAction = actionFactory(deps);
  return {
    name: "achievement",
    actions: {
      mine: defineAction({
        access: "user",
        handler: async ({ user }) => ({ data: await achievements(db, user.id) }),
      }),
      leaderboard: defineAction({
        access: "user",
        input: leaderboardQuerySchema,
        handler: async ({ input, user }) => ({ data: await leaderboard(db, user.id, input) }),
      }),
    },
  };
}
