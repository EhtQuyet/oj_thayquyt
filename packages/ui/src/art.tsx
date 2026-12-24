import laptop from "./bo/may-tinh.svg";
import board from "./bo/bang-lop.svg";
import bell from "./bo/chuong.svg";
import books from "./bo/chong-sach.svg";
import cup from "./bo/cup.svg";
import flag from "./bo/co-dich.svg";
import blocks from "./bo/khoi-ghep.svg";
import net from "./bo/cai-vot.svg";
import slip from "./bo/phieu-cham.svg";
import toolbox from "./bo/hop-do.svg";

/** Hình pixel của từng khu. Luôn đứng cạnh tên khu nên không cần đọc lên. */
export const ART = {
  laptop,
  board,
  bell,
  books,
  cup,
  flag,
  blocks,
  net,
  slip,
  toolbox,
};
export type ArtName = keyof typeof ART;

/** Cỡ là bội của 16 để điểm ảnh vuông đều. */
export function Art({ name, size = 64 }: { name: ArtName; size?: 32 | 48 | 64 | 80 | 96 | 128 }) {
  return <img src={ART[name]} alt="" width={size} height={size} className="shrink-0" />;
}
