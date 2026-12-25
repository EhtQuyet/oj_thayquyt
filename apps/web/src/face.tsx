import type { BugColor } from "@thayquyt/contracts";
import { Quyt } from "@thayquyt/ui";
import { useState } from "react";
import { initials } from "./lib/initials.ts";

/**
 * Hình của một người: ảnh tự tải lên, không có thì quả quýt, người lớn thì chữ đầu của tên.
 * Luôn đứng cạnh tên nên không cần đọc lên.
 */
export function Face({
  photo,
  color,
  name,
  size = 32,
}: {
  photo: string | null;
  color?: BugColor;
  name: string;
  size?: 32 | 40 | 48 | 64 | 80 | 128;
}) {
  // Link ảnh có hạn: để trang mở cả ngày thì quay về hình mặc định, không để ô vỡ.
  const [broken, setBroken] = useState<string | null>(null);
  if (photo && photo !== broken) {
    return (
      <img
        src={photo}
        alt=""
        width={size}
        height={size}
        className="tq-anh-nguoi"
        onError={() => setBroken(photo)}
      />
    );
  }
  if (color) return <Quyt color={color} size={size} />;
  return (
    <span
      aria-hidden="true"
      className="tq-chu-dau"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {initials(name)}
    </span>
  );
}
