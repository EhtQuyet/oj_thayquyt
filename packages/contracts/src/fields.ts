import { z } from "zod";

/** Các ô dùng chung của lớp học, bài giao và kỳ thi. */
export const id = z.uuid();
// PostgreSQL không lưu được ký tự NUL.
export const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Dài tối đa ${max} ký tự`)
    .regex(/^[^\0]*$/, "Có ký tự lạ không lưu được");
export const whole = (min: number, max: number, unit: string) => {
  const range = `Từ ${min} tới ${max} ${unit}`;
  return z.coerce
    .number<string | number>("Nhập một số")
    .int("Nhập số nguyên")
    .min(min, range)
    .max(max, range);
};
export const httpsUrl = z
  .string()
  .trim()
  .max(500, "Dài tối đa 500 ký tự")
  .pipe(z.url({ protocol: /^https$/, error: "Liên kết phải bắt đầu bằng https://" }));
export const moment = z.iso.datetime({ offset: true, error: "Chọn ngày và giờ" });

export const TIME_ZONE = "Asia/Ho_Chi_Minh";
/** Việt Nam không đổi giờ theo mùa nên lệch giờ là hằng số. */
const OFFSET = "+07:00";
/** Đổi giá trị của ô chọn ngày giờ, luôn hiểu là giờ Việt Nam dù máy đặt múi giờ nào. */
export const fromLocalTime = (value: string) => {
  const date = new Date(`${value}:00${OFFSET}`);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
};
export const toLocalTime = (iso: string) =>
  new Date(Date.parse(iso) + 7 * 3_600_000).toISOString().slice(0, 16);
