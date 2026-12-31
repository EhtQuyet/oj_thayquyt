import home from "./hinh/menu/trang-chu.webp";
import cards from "./hinh/menu/tong-quan.webp";
import book from "./hinh/menu/khoa-hoc.webp";
import books from "./hinh/menu/mon-hoc.webp";
import code from "./hinh/menu/luyen-tap.webp";
import block from "./hinh/menu/scratch.webp";
import paper from "./hinh/menu/de-thi.webp";
import target from "./hinh/menu/contest.webp";
import bolt from "./hinh/menu/bai-nop.webp";
import trophy from "./hinh/menu/xep-hang.webp";
import file from "./hinh/menu/tai-lieu.webp";
import people from "./hinh/menu/lop.webp";
import grade from "./hinh/menu/cham-du-an.webp";
import quiz from "./hinh/menu/trac-nghiem.webp";
import news from "./hinh/menu/bang-tin.webp";
import person from "./hinh/menu/tai-khoan.webp";
import chart from "./hinh/menu/so-lieu.webp";
import clock from "./hinh/menu/nhat-ky.webp";
import chip from "./hinh/menu/may-cham.webp";
import chat from "./hinh/menu/bot.webp";
import flag from "./hinh/menu/dang-hoc.webp";
import tools from "./hinh/menu/quan-tri.webp";
import leave from "./hinh/menu/dang-xuat.webp";
import cap from "./hinh/menu/hoc-tap.webp";
import bell from "./hinh/menu/thong-bao.webp";
import notebook from "./hinh/menu/so-tay.webp";
import signpost from "./hinh/menu/lo-trinh.webp";
import medal from "./hinh/menu/thanh-tich.webp";
import like from "./hinh/menu/nut-thich.webp";
import unlike from "./hinh/menu/nut-chua-thich.webp";
import comment from "./hinh/menu/nut-binh-luan.webp";
import phone from "./hinh/menu/nut-dien-thoai.webp";
import mail from "./hinh/menu/nut-thu.webp";
import up from "./hinh/menu/nut-len-dau.webp";
import left from "./hinh/menu/nut-quay-lai.webp";
import down from "./hinh/menu/nut-xuong.webp";
import edit from "./hinh/menu/nut-sua.webp";
import trash from "./hinh/menu/nut-xoa.webp";
import copy from "./hinh/menu/nut-chep.webp";
import download from "./hinh/menu/nut-tai-ve.webp";
import view from "./hinh/menu/nut-xem.webp";
import check from "./hinh/menu/nut-mo.webp";
import close from "./hinh/menu/nut-dong.webp";
import plus from "./hinh/menu/nut-them.webp";
import speaker from "./hinh/menu/nut-loa.webp";
import game from "./hinh/menu/tro-choi.webp";

/** Hình cho menu, đầu trang và nút, chủ dự án thiết kế. Trong trang thì gọi qua `ActionIcon`. */
export const ICONS = {
  home,
  cards,
  book,
  books,
  code,
  block,
  paper,
  target,
  bolt,
  trophy,
  file,
  people,
  grade,
  quiz,
  news,
  person,
  chart,
  clock,
  chip,
  chat,
  flag,
  tools,
  leave,
  cap,
  bell,
  notebook,
  signpost,
  medal,
  like,
  unlike,
  comment,
  phone,
  mail,
  up,
  down,
  left,
  edit,
  trash,
  copy,
  download,
  view,
  check,
  close,
  plus,
  speaker,
  game,
} as const;
export type MenuIconName = keyof typeof ICONS;

export function MenuIcon({ name, size = 24 }: { name: MenuIconName; size?: number }) {
  return <img src={ICONS[name]} alt="" width={size} height={size} className="tq-hinh-menu" />;
}
