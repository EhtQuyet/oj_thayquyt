import type { BadgeCode } from "@thayquyt/contracts";
import first from "./hinh/quyt-dau-mua.svg";
import giant from "./hinh/quyt-khung.svg";
import basket from "./hinh/gio-qua.svg";
import stack from "./hinh/chong-sach.svg";
import closed from "./hinh/gap-sach.svg";
import blocks from "./hinh/khoi-ghep.svg";
import open from "./hinh/mo-sach.svg";

const IMAGES: Record<BadgeCode, string> = {
  "bai-dau": open,
  "cham-doc": stack,
  "tron-khoa": closed,
  "bo-dau": first,
  "tho-san": basket,
  "bo-khung": giant,
  "nha-che-tao": blocks,
};

/** Hình huy hiệu. Tên và điều kiện luôn viết bằng chữ bên cạnh, nên hình không cần đọc lên. */
export function Medal({ code, earned }: { code: BadgeCode; earned: boolean }) {
  return (
    <img
      src={IMAGES[code]}
      alt=""
      width="64"
      height="64"
      className="tq-huy-hieu"
      data-chua={earned ? undefined : ""}
    />
  );
}
