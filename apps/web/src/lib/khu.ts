import type { ArtName, IconName } from "@thayquyt/ui";

/** Các khu của trang. Màu của mỗi khu nằm ở `[data-khu]` trong tokens.css. */
export const SECTIONS = {
  "khoa-hoc": { icon: "book", art: "books" },
  "luyen-tap": { icon: "code", art: "laptop" },
  "bai-nop": { icon: "bolt", art: "slip" },
  scratch: { icon: "block", art: "blocks" },
  "dang-hoc": { icon: "flag", art: "flag" },
  lop: { icon: "people", art: "board" },
  contest: { icon: "target", art: "cup" },
  "xep-hang": { icon: "trophy", art: "cup" },
  chung: { icon: "tools", art: "toolbox" },
} satisfies Record<string, { icon: IconName; art: ArtName }>;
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

/** Khu của một đường dẫn; trang không thuộc khu nào dùng màu chung. */
export const sectionOf = (path: string): Section =>
  PATHS.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`))?.[1] ?? "chung";
