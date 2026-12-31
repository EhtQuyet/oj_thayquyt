import {
  achievementsResponseSchema,
  type BadgeCode,
  leaderboardResponseSchema,
  type Period,
  SCRATCH_PASS,
  type XpSource,
} from "@thayquyt/contracts";
import { authorized } from "./session.ts";

export const achievements = {
  mine: async () =>
    (await authorized("/me/achievements", achievementsResponseSchema, { method: "GET" })).data,
  leaderboard: async (query: URLSearchParams) => {
    const path = query.size > 0 ? `/leaderboards?${query}` : "/leaderboards";
    return (await authorized(path, leaderboardResponseSchema, { method: "GET" })).data;
  },
};

export const xpText = (points: number) => `${points.toLocaleString("vi-VN")} XP`;

export const PERIODS: Record<Period, string> = {
  week: "Tuần này",
  month: "Tháng này",
  all: "Từ trước tới nay",
};

const DAY = 86_400_000;
/** Việt Nam luôn lệch 7 giờ, không có giờ mùa hè. */
const VN = 7 * 3_600_000;
/** Còn mấy ngày thì bảng tính lại từ đầu. Bảng "từ trước tới nay" thì không bao giờ. */
export function daysLeft(period: Period, since: string | null, now: number): string | null {
  if (since === null || period === "all") return null;
  const start = new Date(Date.parse(since) + VN);
  const end =
    period === "week"
      ? Date.parse(since) + 7 * DAY
      : Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1) - VN;
  const days = Math.ceil((end - now) / DAY);
  if (days < 1) return null;
  const next = period === "week" ? "tuần mới" : "tháng mới";
  return days === 1 ? `Mai là sang ${next}.` : `Còn ${days} ngày là sang ${next}.`;
}

export const SOURCES: Record<XpSource, string> = {
  lesson: "Học xong bài",
  course: "Học xong khoá",
  problem: "Giải đúng bài",
  scratch: "Dự án Scratch đạt",
  quiz: "Làm xong trắc nghiệm",
  quiz_more: "Đúng thêm câu trắc nghiệm",
  journey: "Qua một ải hành trình",
  mission: "Đạt mốc nhiệm vụ",
  adjustment: "Quản trị viên điều chỉnh",
};

/** Điều kiện viết đúng như BADGES trong packages/contracts. */
export const BADGE_TEXTS: Record<BadgeCode, { name: string; how: string; unit: string }> = {
  "bai-dau": { name: "Mở sách", how: "Học xong bài đầu tiên", unit: "bài" },
  "cham-doc": { name: "Chồng sách", how: "Học xong 20 bài", unit: "bài" },
  "tron-khoa": { name: "Trọn một khoá", how: "Học hết một khoá", unit: "khoá" },
  "bo-dau": { name: "Quả đầu mùa", how: "Giải đúng bài code đầu tiên", unit: "bài" },
  "tho-san": { name: "Giỏ mười quả", how: "Giải đúng 10 bài code khác nhau", unit: "bài" },
  "bo-khung": { name: "Quả khủng", how: "Giải đúng một bài nâng cao", unit: "bài" },
  "nha-che-tao": {
    name: "Nhà chế tạo",
    how: `Có 3 dự án Scratch được từ ${SCRATCH_PASS} điểm`,
    unit: "dự án",
  },
  "giu-tinh-the": {
    name: "Người giữ tinh thể",
    how: "Thắng một Thần Hộ Môn trong hành trình",
    unit: "tinh thể",
  },
};
