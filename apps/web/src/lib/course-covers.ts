import { CODING_SUBJECT, type Language, type Subject, withoutMarks } from "@thayquyt/contracts";

/** Tám bìa có sẵn, tệp ở `public/bia`. */
export const COVERS = {
  "tin-hoc": "Tin học",
  cpp: "C++",
  python: "Python",
  scratch: "Scratch",
  "thuat-toan": "Thuật toán",
  contest: "Contest",
  "luyen-de": "Luyện đề",
  "mac-dinh": "Môn khác",
} as const;
export type CoverName = keyof typeof COVERS;
export const coverUrl = (name: CoverName) => `/bia/${name}.webp`;

/** Từ trong tên khoá (đã bỏ dấu) nói rõ khoá thuộc loại nào. Dòng trên thắng dòng dưới. */
const BY_TITLE = [
  ["luyen-de", /\b(on thi|on tap|luyen thi|luyen de|de thi|giai de|trac nghiem)\b/],
  ["contest", /\b(contest|hoc sinh gioi|hsg|olympic|tin hoc tre|thi dau|thi lap trinh)\b/],
] as const;
const ALGORITHM =
  /\b(thuat toan|tim kiem|sap xep|cau truc du lieu|de quy|quay lui|quy hoach dong|do thi|tham lam)\b/;

/** Bìa của khoá chưa có ảnh riêng: xem tên khoá trước, rồi tới ngôn ngữ và môn. */
export function defaultCover(title: string, subject: Subject, language: Language | null) {
  const words = withoutMarks(title);
  const coding = subject === CODING_SUBJECT;
  const name: CoverName =
    BY_TITLE.find(([, pattern]) => pattern.test(words))?.[0] ??
    // "Đồ thị hàm số" của môn Toán không phải thuật toán.
    (coding && language !== "scratch" && ALGORITHM.test(words) ? "thuat-toan" : null) ??
    (coding ? (language ?? "tin-hoc") : "mac-dinh");
  return coverUrl(name);
}
