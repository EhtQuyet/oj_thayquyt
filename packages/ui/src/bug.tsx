import type { BugColor } from "@thayquyt/contracts";
import red from "./bo/ban-do.svg";
import pink from "./bo/ban-hong.svg";
import green from "./bo/ban-la.svg";
import purple from "./bo/ban-tim.svg";
import blue from "./bo/ban-troi.svg";
import yellow from "./bo/ban-vang.svg";
import robot from "./bo/bo-may.svg";

export const BUGS: Record<BugColor, { name: string; image: string }> = {
  do: { name: "Đỏ", image: red },
  vang: { name: "Vàng", image: yellow },
  la: { name: "Xanh lá", image: green },
  troi: { name: "Xanh trời", image: blue },
  tim: { name: "Tím", image: purple },
  hong: { name: "Hồng", image: pink },
};

/** Con bọ đại diện. Luôn đứng cạnh biệt danh nên hình không cần đọc lên. Cỡ là bội của 16. */
export function Bug({ color, size = 32 }: { color: BugColor; size?: 32 | 48 | 64 | 80 }) {
  return <img src={BUGS[color].image} alt="" width={size} height={size} className="shrink-0" />;
}

/** Bọ máy, đại diện cho bot hỏi đáp. Luôn đứng cạnh chữ nên hình không cần đọc lên. */
export function BotBug({ size = 32 }: { size?: 32 | 48 | 64 }) {
  return <img src={robot} alt="" width={size} height={size} className="shrink-0" />;
}

/** Chọn màu bọ; vẫn là các nút radio thật. */
export function BugPicker({ name, defaultValue }: { name: string; defaultValue: BugColor }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1">Con bọ của em</legend>
      <div className="flex flex-wrap gap-2">
        {Object.entries(BUGS).map(([value, bug]) => (
          <label key={value} className="tq-chon-bo">
            <input
              type="radio"
              name={name}
              value={value}
              defaultChecked={value === defaultValue}
              className="sr-only"
            />
            <img src={bug.image} alt="" width="48" height="48" />
            {bug.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
