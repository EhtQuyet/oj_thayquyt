import type { BugColor } from "@thayquyt/contracts";
import red from "./hinh/quyt-do.svg";
import pink from "./hinh/quyt-hong.svg";
import green from "./hinh/quyt-la.svg";
import purple from "./hinh/quyt-tim.svg";
import blue from "./hinh/quyt-troi.svg";
import yellow from "./hinh/quyt-vang.svg";
import robot from "./hinh/quyt-bot.webp";
import plain from "./hinh/quyt-nho.svg";

/** Quả trơn không có mặt, dùng khi hình chỉ cỡ 16px. */
export const FRUIT = plain;

export const QUYTS: Record<BugColor, { name: string; image: string }> = {
  do: { name: "Đỏ", image: red },
  vang: { name: "Vàng", image: yellow },
  la: { name: "Xanh lá", image: green },
  troi: { name: "Xanh trời", image: blue },
  tim: { name: "Tím", image: purple },
  hong: { name: "Hồng", image: pink },
};

/** Quả quýt đại diện của một học sinh. Luôn đứng cạnh biệt danh nên hình không cần đọc lên. */
export function Quyt({
  color,
  size = 32,
}: {
  color: BugColor;
  size?: 32 | 40 | 48 | 64 | 80 | 128;
}) {
  return <img src={QUYTS[color].image} alt="" width={size} height={size} className="shrink-0" />;
}

/** Quả quýt đeo tai nghe, đại diện cho bot hỏi đáp. Luôn đứng cạnh chữ nên hình không cần đọc lên. */
export function BotQuyt({ size = 32 }: { size?: 32 | 48 | 64 }) {
  return <img src={robot} alt="" width={size} height={size} className="shrink-0" />;
}

/** Chọn màu quýt; vẫn là các nút radio thật. */
export function QuytPicker({ name, defaultValue }: { name: string; defaultValue: BugColor }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1">Quả quýt của em</legend>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {Object.entries(QUYTS).map(([value, quyt]) => (
          <label key={value} className="tq-chon-quyt">
            <input
              type="radio"
              name={name}
              value={value}
              defaultChecked={value === defaultValue}
              className="sr-only"
            />
            <img src={quyt.image} alt="" width="48" height="48" />
            {quyt.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
