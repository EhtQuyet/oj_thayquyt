import type { BadgeCode } from "@thayquyt/contracts";
import first from "./hinh/huy-hieu-bo-dau.webp";
import giant from "./hinh/huy-hieu-bo-khung.webp";
import basket from "./hinh/huy-hieu-tho-san.webp";
import stack from "./hinh/huy-hieu-cham-doc.webp";
import closed from "./hinh/huy-hieu-tron-khoa.webp";
import blocks from "./hinh/huy-hieu-nha-che-tao.webp";
import crystal from "./hinh/hanh-trinh/ai-than.webp";
import open from "./hinh/huy-hieu-bai-dau.webp";

const IMAGES: Record<BadgeCode, string> = {
  "bai-dau": open,
  "cham-doc": stack,
  "tron-khoa": closed,
  "bo-dau": first,
  "tho-san": basket,
  "bo-khung": giant,
  "nha-che-tao": blocks,
  "giu-tinh-the": crystal,
};

/** Hình huy hiệu. Tên và điều kiện luôn viết bằng chữ bên cạnh, nên hình không cần đọc lên. */
export function Medal({ code, earned }: { code: BadgeCode; earned: boolean }) {
  return (
    <img
      src={IMAGES[code]}
      alt=""
      width="72"
      height="72"
      className="tq-huy-hieu"
      data-chua={earned ? undefined : ""}
    />
  );
}
