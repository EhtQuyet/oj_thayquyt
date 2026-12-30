import { TIME_ZONE } from "@thayquyt/contracts";

/** Luôn hiện giờ Việt Nam, kể cả khi máy đặt sai múi giờ. */
const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("vi-VN", { timeZone: TIME_ZONE, ...options });
  return (iso: string) => formatter.format(new Date(iso));
};
const TIME = { hour: "2-digit", minute: "2-digit" } as const;
const DAY = { day: "2-digit", month: "2-digit" } as const;

export const submittedAt = format({ ...TIME, ...DAY, year: "numeric" });
export const clockAt = format({ ...TIME, second: "2-digit" });
/** Thứ Năm, 24/12/2026 */
export const dayOf = format({ weekday: "long", ...DAY, year: "numeric" });
/** 24/12/2026 */
export const dateOf = format({ ...DAY, year: "numeric" });
/** 14:30 */
export const hour = format(TIME);
const day = format({ weekday: "long", ...DAY });

/** 25 và Th 12, cho ô ngày trong danh sách. */
export const dayNumber = format({ day: "2-digit" });
export const monthNumber = format({ month: "numeric" });

/** 14:30 Thứ Năm, 24/12 */
export const moment = (iso: string) => `${hour(iso)} ${day(iso)}`;
/** 14:30 tới 16:00 Thứ Năm, 24/12. Khác ngày thì ghi đủ cả hai đầu. */
export const period = (from: string, to: string) =>
  day(from) === day(to) ? `${hour(from)} tới ${moment(to)}` : `${moment(from)} tới ${moment(to)}`;

/** Như `period`, chia sẵn hai dòng cho cột hẹp. */
export const periodLines = (from: string, to: string): [string, string] =>
  day(from) === day(to)
    ? [`${hour(from)} tới ${hour(to)}`, day(from)]
    : [moment(from), `tới ${moment(to)}`];

/** Khoảng cách giữa hai mốc: "2 giờ 30 phút", dài hơn hai ngày thì "4 ngày 2 giờ". */
export function span(from: string, to: string): string {
  const minutes = Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 60_000));
  const days = Math.floor(minutes / 1440);
  const parts: [number, string][] =
    days >= 2
      ? [
          [days, "ngày"],
          [Math.floor((minutes % 1440) / 60), "giờ"],
        ]
      : [
          [Math.floor(minutes / 60), "giờ"],
          [minutes % 60, "phút"],
        ];
  const shown = parts.filter(([n]) => n > 0).map(([n, unit]) => `${n} ${unit}`);
  return shown.join(" ") || "0 phút";
}

/** "5 phút trước". Quá một tuần thì ghi ngày. */
export function ago(iso: string, now: number): string {
  const minutes = Math.floor((now - Date.parse(iso)) / 60_000);
  if (minutes < 1) return "vừa xong";
  if (minutes < 60) return `${minutes} phút trước`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} giờ trước`;
  const days = Math.floor(minutes / (24 * 60));
  return days <= 7 ? `${days} ngày trước` : dateOf(iso);
}

/** Mốc trong video, viết như YouTube: 2:05 hoặc 1:02:05. */
export function timecode(seconds: number): string {
  const two = (n: number) => String(n).padStart(2, "0");
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}
