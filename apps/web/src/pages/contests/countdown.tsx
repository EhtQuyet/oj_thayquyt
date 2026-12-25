import type { ReactNode } from "react";

/** Thời gian còn lại chia bốn ô, nên còn vài ngày hay vài phút đều đọc được ngay. */
export function CountTiles({ left, children }: { left: number; children?: ReactNode }) {
  const seconds = Math.ceil(Math.max(0, left) / 1000);
  const parts = [
    ["ngày", Math.floor(seconds / 86_400)],
    ["giờ", Math.floor(seconds / 3600) % 24],
    ["phút", Math.floor(seconds / 60) % 60],
    ["giây", seconds % 60],
  ] as const;
  return (
    <div className="min-w-0">
      <p className="mb-2.5 font-semibold">{children}</p>
      <dl role="timer" className="tq-dem-gio">
        {parts.map(([unit, value]) => (
          <div key={unit}>
            <dt>{unit}</dt>
            <dd>{String(value).padStart(2, "0")}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
