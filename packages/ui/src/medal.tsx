import type { BadgeCode } from "@thayquyt/contracts";
import caught from "./bo/bat-duoc.svg";
import giant from "./bo/bo-khung.svg";
import net from "./bo/cai-vot.svg";
import stack from "./bo/chong-sach.svg";
import closed from "./bo/gap-sach.svg";
import blocks from "./bo/khoi-ghep.svg";
import open from "./bo/mo-sach.svg";

const IMAGES: Record<BadgeCode, string> = {
  "bai-dau": open,
  "cham-doc": stack,
  "tron-khoa": closed,
  "bo-dau": caught,
  "tho-san": net,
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
