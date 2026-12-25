import {
  type Achievements,
  type Badge,
  type BadgeCode,
  BADGES,
  leaderboardQuerySchema,
  saveGoalInputSchema,
  type XpSource,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { asc, eq } from "drizzle-orm";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import { loadLeaderboard, startOf } from "../progress/leaderboard.ts";
import { loadProgress } from "../progress/progress.ts";

const { studentProfiles, xpTransactions } = schema;
const RECENT = 10;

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

export function achievementService(deps: Dependencies): ServiceSchema {
  const { db, storage } = deps;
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
        handler: async ({ input, user }) => ({
          data: await loadLeaderboard(db, storage, user.id, input),
        }),
      }),
      progress: defineAction({
        access: "user",
        handler: async ({ user }) => ({ data: await loadProgress(db, user.id) }),
      }),
      saveGoal: defineAction({
        access: "user",
        input: saveGoalInputSchema,
        async handler({ input, user }) {
          await db
            .update(studentProfiles)
            .set({ dailyGoal: input.goal })
            .where(eq(studentProfiles.userId, user.id));
          return { data: await loadProgress(db, user.id) };
        },
      }),
    },
  };
}
