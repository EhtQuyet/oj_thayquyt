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
const hour = format(TIME);
const day = format({ weekday: "long", ...DAY });

/** 14:30 Thứ Năm, 24/12 */
export const moment = (iso: string) => `${hour(iso)} ${day(iso)}`;
/** 14:30 tới 16:00 Thứ Năm, 24/12. Khác ngày thì ghi đủ cả hai đầu. */
export const period = (from: string, to: string) =>
  day(from) === day(to) ? `${hour(from)} tới ${moment(to)}` : `${moment(from)} tới ${moment(to)}`;
