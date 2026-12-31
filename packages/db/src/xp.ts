import { and, eq, gte, inArray, sql } from "drizzle-orm";
import type { Database } from "./client.ts";
import { xpTransactions } from "./schema.ts";

const DAY = 86_400_000;
/** Việt Nam luôn lệch 7 giờ, không có giờ mùa hè. */
const VN = 7 * 3_600_000;

/** Những việc tính vào chuỗi ngày, mục tiêu ngày và nhiệm vụ. Mỗi việc một dòng trong sổ. */
export const TASK_SOURCES = ["lesson", "problem", "scratch", "quiz"] as const;

export type MissionPeriod = "week" | "month";
/** Làm đủ `need` việc trong tuần hay tháng thì được thưởng `xp`, mỗi mốc một lần. */
export const MISSIONS: Record<MissionPeriod, { need: number; xp: number }[]> = {
  week: [
    { need: 3, xp: 10 },
    { need: 5, xp: 15 },
    { need: 10, xp: 30 },
    { need: 20, xp: 60 },
  ],
  month: [
    { need: 10, xp: 30 },
    { need: 20, xp: 50 },
    { need: 40, xp: 100 },
    { need: 60, xp: 150 },
  ],
};

/** Ngày theo giờ Việt Nam, dạng 2026-12-25. */
export const dayOf = (at: Date) => new Date(at.getTime() + VN).toISOString().slice(0, 10);
/** 0 giờ của một ngày ở Việt Nam. */
export const dayStart = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - VN);
export const addDays = (day: string, count: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + count * DAY).toISOString().slice(0, 10);

/** Ngày đầu của tuần (thứ Hai) hay tháng đang chứa `day`. */
export function periodStart(period: MissionPeriod, day: string): string {
  if (period === "month") return `${day.slice(0, 7)}-01`;
  return addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
}

interface Award {
  userId: string;
  source: "lesson" | "course" | "problem" | "scratch" | "quiz" | "quiz_more" | "journey";
  sourceId: string;
  points: number;
  /** Tên bài, để em đọc lại sổ điểm vẫn hiểu. */
  reason: string;
  difficulty?: string;
}

/**
 * Cộng điểm cho một việc, đúng một lần dù gọi lại bao nhiêu lần. Gọi trong cùng transaction với việc
 * được cộng điểm. Trả về true khi lần này có cộng. Cả API và máy chấm đều dùng hàm này; client không có đường nào tự cộng.
 */
export async function awardXp(tx: Database, { source, ...award }: Award): Promise<boolean> {
  const added = await tx
    .insert(xpTransactions)
    .values({
      ...award,
      sourceType: source,
      idempotencyKey: `${source}:${award.userId}:${award.sourceId}`,
    })
    .onConflictDoNothing({ target: xpTransactions.idempotencyKey })
    .returning({ id: xpTransactions.id });
  if (added.length === 0) return false;
  if (TASK_SOURCES.some((task) => task === source))
    await rewardMissions(tx, award.userId, new Date());
  return true;
}

/** Tới mốc nhiệm vụ thì cộng thưởng luôn, em không phải nhớ bấm nhận. */
async function rewardMissions(tx: Database, userId: string, now: Date) {
  for (const period of ["week", "month"] as const) {
    const start = periodStart(period, dayOf(now));
    const [row] = await tx
      .select({ done: sql<number>`count(*)::int` })
      .from(xpTransactions)
      .where(
        and(
          eq(xpTransactions.userId, userId),
          inArray(xpTransactions.sourceType, [...TASK_SOURCES]),
          gte(xpTransactions.createdAt, dayStart(start)),
        ),
      );
    const reached = MISSIONS[period].filter((step) => step.need <= (row?.done ?? 0));
    if (reached.length === 0) continue;
    await tx
      .insert(xpTransactions)
      .values(
        reached.map(({ need, xp }) => ({
          userId,
          sourceType: "mission",
          points: xp,
          reason: `Nhiệm vụ ${period === "week" ? "tuần" : "tháng"}: xong ${need} việc`,
          idempotencyKey: `mission:${userId}:${period}:${start}:${need}`,
        })),
      )
      .onConflictDoNothing({ target: xpTransactions.idempotencyKey });
  }
}
