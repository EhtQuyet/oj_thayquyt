import type { IconName } from "@thayquyt/ui";

/** Các khu của trang và hình của từng khu. */
export const SECTIONS = {
  "khoa-hoc": { icon: "book" },
  "luyen-tap": { icon: "code" },
  "bai-nop": { icon: "bolt" },
  scratch: { icon: "block" },
  "dang-hoc": { icon: "flag" },
  lop: { icon: "people" },
  contest: { icon: "target" },
  "xep-hang": { icon: "trophy" },
  chung: { icon: "tools" },
} satisfies Record<string, { icon: IconName }>;
export type Section = keyof typeof SECTIONS;

const PATHS: [prefix: string, section: Section][] = [
  ["/khoa-hoc", "khoa-hoc"],
  ["/luyen-tap", "luyen-tap"],
  ["/bai-nop", "bai-nop"],
  ["/scratch", "scratch"],
  ["/du-an", "scratch"],
  ["/hoc", "dang-hoc"],
  ["/lop", "lop"],
  ["/bai-giao", "lop"],
  ["/thi", "lop"],
  ["/lam-bai", "lop"],
  ["/contest", "contest"],
  ["/thanh-tich", "xep-hang"],
  ["/soan/lop", "lop"],
  ["/soan/bai-giao", "lop"],
  ["/soan/ky-thi", "lop"],
  ["/soan/luot", "lop"],
  ["/soan/contest", "contest"],
  ["/soan/cham", "dang-hoc"],
  ["/soan/bai-tap", "luyen-tap"],
  ["/soan/scratch", "scratch"],
  ["/soan/trac-nghiem", "xep-hang"],
  ["/soan/bang-tin", "chung"],
  ["/soan", "khoa-hoc"],
];

/** Khu của một đường dẫn; trang không thuộc khu nào dùng hình chung. */
export const sectionOf = (path: string): Section =>
  PATHS.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`))?.[1] ?? "chung";
