import laptop from "./hinh/may-tinh.webp";
import board from "./hinh/bang-lop.webp";
import bell from "./hinh/chuong.webp";
import books from "./hinh/chong-sach.webp";
import cup from "./hinh/cup.webp";
import flag from "./hinh/co-dich.webp";
import blocks from "./hinh/khoi-ghep.webp";
import basket from "./hinh/gio-qua.webp";
import slip from "./hinh/phieu-cham.webp";
import toolbox from "./hinh/hop-do.webp";
import bot from "./hinh/quyt-bot.webp";
import quyt from "./hinh/kq-dung.webp";

/** Hình của từng khu. Luôn đứng cạnh tên khu nên không cần đọc lên. */
export const ART = {
  laptop,
  board,
  bell,
  books,
  cup,
  flag,
  blocks,
  basket,
  slip,
  toolbox,
  bot,
  quyt,
};
export type ArtName = keyof typeof ART;

/** Các cỡ được dùng, để hình ở mọi màn cùng thang. */
export function Art({
  name,
  size = 64,
}: {
  name: ArtName;
  size?: 32 | 48 | 64 | 80 | 96 | 128 | 192;
}) {
  return (
    <img src={ART[name]} alt="" width={size} height={size} className="shrink-0 object-contain" />
  );
}
