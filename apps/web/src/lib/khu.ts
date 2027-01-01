import type { MenuIconName } from "@thayquyt/ui";

/** Các khu của trang và hình của từng khu. */
export const SECTIONS = {
  "khoa-hoc": { icon: "book" },
  "luyen-tap": { icon: "code" },
  "bai-nop": { icon: "bolt" },
  "de-thi": { icon: "paper" },
  scratch: { icon: "block" },
  "dang-hoc": { icon: "flag" },
  lop: { icon: "people" },
  contest: { icon: "target" },
  "tai-lieu": { icon: "file" },
  "xep-hang": { icon: "trophy" },
  chung: { icon: "tools" },
} satisfies Record<string, { icon: MenuIconName }>;
export type Section = keyof typeof SECTIONS;

const PATHS: [prefix: string, section: Section][] = [
  ["/khoa-hoc", "khoa-hoc"],
  ["/tin-hoc/luyen-tap", "luyen-tap"],
  ["/tin-hoc/de-thi", "de-thi"],
  ["/tin-hoc/thi-thu", "de-thi"],
  ["/tin-hoc/bai-nop", "bai-nop"],
  ["/tin-hoc/scratch", "scratch"],
  ["/tin-hoc/du-an", "scratch"],
  ["/hoc", "dang-hoc"],
  ["/lop", "lop"],
  ["/bai-giao", "lop"],
  ["/thi", "lop"],
  ["/lam-bai", "lop"],
  ["/tin-hoc/contest", "contest"],
  ["/tin-hoc/thanh-tich", "xep-hang"],
  ["/soan/lop", "lop"],
  ["/soan/bai-giao", "lop"],
  ["/soan/ky-thi", "lop"],
  ["/soan/luot", "lop"],
  ["/soan/contest", "contest"],
  ["/soan/cham", "dang-hoc"],
  ["/soan/bai-tap", "luyen-tap"],
  ["/soan/de-thi", "de-thi"],
  ["/soan/scratch", "scratch"],
  ["/soan/trac-nghiem", "xep-hang"],
  ["/soan/hanh-trinh", "xep-hang"],
  ["/soan/tai-lieu", "tai-lieu"],
  ["/soan/bang-tin", "chung"],
  ["/soan/bao-cao", "chung"],
  ["/soan/duyet", "xep-hang"],
  ["/soan", "khoa-hoc"],
];

/** Khu của một đường dẫn; trang không thuộc khu nào dùng hình chung. */
export const sectionOf = (path: string): Section =>
  PATHS.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`))?.[1] ?? "chung";
