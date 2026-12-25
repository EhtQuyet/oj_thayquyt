import laptop from "./hinh/may-tinh.svg";
import board from "./hinh/bang-lop.svg";
import bell from "./hinh/chuong.svg";
import books from "./hinh/chong-sach.svg";
import cup from "./hinh/cup.svg";
import flag from "./hinh/co-dich.svg";
import blocks from "./hinh/khoi-ghep.svg";
import basket from "./hinh/gio-qua.svg";
import slip from "./hinh/phieu-cham.svg";
import toolbox from "./hinh/hop-do.svg";
import quyt from "./hinh/quyt-vui.svg";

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
  return <img src={ART[name]} alt="" width={size} height={size} className="shrink-0" />;
}
