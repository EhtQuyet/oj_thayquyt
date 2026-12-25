import { z } from "zod";

/** Số việc em tự hẹn mỗi ngày. */
export const DAILY_GOALS = [1, 2, 3, 5];
/** Biểu đồ hoạt động hiện chừng này ngày gần nhất. */
export const ACTIVITY_DAYS = 14;

export const RATING_START = 1200;
export const RATING_FLOOR = 100;
/** Bậc rating, từ thấp tới cao. Màu của từng bậc nằm ở `[data-bac]` trong tokens.css. */
export const RATING_TIERS = [
  { code: "nu", name: "Nụ hoa", from: 0 },
  { code: "xanh", name: "Quýt xanh", from: 1100 },
  { code: "uong", name: "Quýt ương", from: 1300 },
  { code: "chin", name: "Quýt chín", from: 1500 },
  { code: "do", name: "Quýt đỏ", from: 1700 },
  { code: "vua", name: "Vua quýt", from: 1900 },
] as const;
export type RatingTier = (typeof RATING_TIERS)[number];
export const tierOf = (rating: number): RatingTier =>
  RATING_TIERS.findLast((t) => rating >= t.from) ?? RATING_TIERS[0];

export const ratingChangeSchema = z.object({
  contestId: z.uuid(),
  title: z.string(),
  endsAt: z.string(),
  rank: z.number().int(),
  players: z.number().int(),
  before: z.number().int(),
  after: z.number().int(),
});
export type RatingChange = z.infer<typeof ratingChangeSchema>;

const missionSchema = z.object({
  period: z.enum(["week", "month"]),
  /** Ngày đầu và ngày cuối, dạng 2026-12-21. */
  from: z.iso.date(),
  to: z.iso.date(),
  done: z.number().int(),
  steps: z.array(z.object({ need: z.number().int(), xp: z.number().int() })),
});
export type Mission = z.infer<typeof missionSchema>;

/** "Việc" là học xong một bài, giải đúng một bài code, hoặc một dự án Scratch đạt. */
export const progressSchema = z.object({
  goal: z.number().int(),
  /** Số ngày liền có làm việc, tính tới hôm nay hoặc hôm qua. */
  streak: z.number().int(),
  bestStreak: z.number().int(),
  /** Các ngày gần đây, cũ trước mới sau. Ngày cuối là hôm nay. */
  days: z.array(z.object({ day: z.iso.date(), count: z.number().int() })),
  missions: z.array(missionSchema),
  /** Mới nhất trước. Rỗng khi em chưa có contest nào được tính. */
  ratings: z.array(ratingChangeSchema),
});
export type Progress = z.infer<typeof progressSchema>;
export const progressResponseSchema = z.object({ data: progressSchema });

export const saveGoalInputSchema = z.object({
  goal: z.number().refine((n) => DAILY_GOALS.includes(n), "Chọn một mức trong danh sách"),
});
