import { z } from "zod";
import { bugColorSchema } from "./bugs.ts";
import { imageLinkSchema } from "./files.ts";
import type { Difficulty } from "./courses.ts";
import { levelRef } from "./courses.ts";
import { id, text } from "./fields.ts";

const byDifficulty: Record<Difficulty, number> = { basic: 20, intermediate: 40, advanced: 60 };
/** Mỗi việc chỉ được điểm một lần, nên làm lại nhiều lần không cày được. */
export const XP = {
  lesson: 5,
  course: 30,
  problem: byDifficulty,
  scratch: byDifficulty,
  /** Mỗi câu trắc nghiệm tự luyện, ở lần đầu em làm đúng câu đó. */
  question: 2,
};
/** Lượt đầu tiên đúng từ phần này của bộ trở lên thì tính là xong một việc. */
export const QUIZ_PASS = 0.5;
/** Dự án Scratch từ mức điểm này trở lên mới được XP. */
export const SCRATCH_PASS = 50;

export const xpSourceSchema = z.enum([
  "lesson",
  "course",
  "problem",
  "scratch",
  "quiz",
  // Các câu đúng thêm nhưng không tính là một việc: lượt chưa đủ nửa bộ, hoặc làm lại.
  "quiz_more",
  // Lần đầu qua một ải trong hành trình.
  "journey",
  "mission",
  "adjustment",
]);
export type XpSource = z.infer<typeof xpSourceSchema>;

export const badgeCodeSchema = z.enum([
  "bai-dau",
  "cham-doc",
  "tron-khoa",
  "bo-dau",
  "tho-san",
  "bo-khung",
  "nha-che-tao",
  "giu-tinh-the",
]);
export type BadgeCode = z.infer<typeof badgeCodeSchema>;

interface BadgeRule {
  source: XpSource;
  need: number;
  /** Chỉ tính việc ở độ khó này. */
  difficulty?: Difficulty;
}
/** Điều kiện đạt huy hiệu, tính thẳng từ sổ điểm nên không bao giờ lệch với điểm. */
export const BADGES: Record<BadgeCode, BadgeRule> = {
  "bai-dau": { source: "lesson", need: 1 },
  "cham-doc": { source: "lesson", need: 20 },
  "tron-khoa": { source: "course", need: 1 },
  "bo-dau": { source: "problem", need: 1 },
  "tho-san": { source: "problem", need: 10 },
  "bo-khung": { source: "problem", need: 1, difficulty: "advanced" },
  "nha-che-tao": { source: "scratch", need: 3 },
  // Trong hành trình chỉ Thần Hộ Môn là việc nâng cao.
  "giu-tinh-the": { source: "journey", need: 1, difficulty: "advanced" },
};

export const xpEntrySchema = z.object({
  id: z.uuid(),
  source: xpSourceSchema,
  points: z.number().int(),
  /** Tên bài lúc được điểm, hoặc lý do quản trị viên điều chỉnh. */
  reason: z.string(),
  createdAt: z.string(),
});
export type XpEntry = z.infer<typeof xpEntrySchema>;

export const badgeSchema = z.object({
  code: badgeCodeSchema,
  done: z.number().int(),
  need: z.number().int(),
  earnedAt: z.string().nullable(),
});
export type Badge = z.infer<typeof badgeSchema>;

export const achievementsSchema = z.object({
  total: z.number().int(),
  week: z.number().int(),
  badges: z.array(badgeSchema),
  recent: z.array(xpEntrySchema),
});
export type Achievements = z.infer<typeof achievementsSchema>;
export const achievementsResponseSchema = z.object({ data: achievementsSchema });

export const periodSchema = z.enum(["week", "month", "all"]);
export type Period = z.infer<typeof periodSchema>;
export const leaderboardQuerySchema = z.object({
  period: periodSchema.default("week"),
  level: z.string().max(30).optional(),
  /** Xếp theo XP trong khoảng thời gian, hay theo rating hiện tại (khi đó bỏ qua `period`). */
  by: z.enum(["xp", "rating"]).default("xp"),
});

export const LEADERBOARD_SIZE = 50;
/**
 * `nickname` là biệt danh, chưa đặt thì là tên hiển thị. Không trả mã tài khoản, email, trường hay lớp.
 */
export const leaderboardSchema = z.object({
  /** Lúc bắt đầu tính, null là từ trước tới nay. */
  since: z.string().nullable(),
  rows: z.array(
    z.object({
      rank: z.number().int(),
      nickname: z.string(),
      bugColor: bugColorSchema,
      avatar: imageLinkSchema,
      level: levelRef,
      /** XP trong khoảng thời gian đang xem; xếp theo rating thì là tổng XP. */
      xp: z.number().int(),
      /** null khi chưa có contest nào được tính. */
      rating: z.number().int().nullable(),
      solved: z.number().int(),
      streak: z.number().int(),
      bestStreak: z.number().int(),
      me: z.boolean(),
    }),
  ),
  /** null khi em chưa bật hiện tên, hoặc chưa có điểm trong khoảng này. */
  me: z
    .object({
      rank: z.number().int(),
      /** XP hoặc rating, tuỳ bảng đang xem. */
      score: z.number().int(),
      /** Hạng gần nhất phía trên và điểm của hạng đó; null khi đang đứng đầu. */
      next: z.object({ rank: z.number().int(), score: z.number().int() }).nullable(),
    })
    .nullable(),
});
export type Leaderboard = z.infer<typeof leaderboardSchema>;
export const leaderboardResponseSchema = z.object({ data: leaderboardSchema });

export const adjustXpBodySchema = z.object({
  points: z.coerce
    .number<string | number>("Nhập một số")
    .int("Nhập số nguyên")
    .min(-10_000, "Từ -10000 tới 10000")
    .max(10_000, "Từ -10000 tới 10000")
    .refine((n) => n !== 0, "Nhập số khác 0"),
  reason: text(200).min(5, "Ghi rõ lý do, học sinh sẽ đọc được"),
  clientRequestId: id,
});
export type AdjustXpBody = z.input<typeof adjustXpBodySchema>;
export const adjustXpInputSchema = adjustXpBodySchema.extend({ id });
