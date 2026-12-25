import type { ReactNode } from "react";

const NEAR_END_MS = 5 * 60_000;

/** Thời gian còn lại chia bốn ô, nên còn vài ngày hay vài phút đều đọc được ngay. */
export function CountTiles({
  left,
  ending = false,
  children,
}: {
  left: number;
  /** Đếm tới lúc hết giờ: còn 5 phút thì đảo màu và báo một lần. */
  ending?: boolean;
  children?: ReactNode;
}) {
  const seconds = Math.ceil(Math.max(0, left) / 1000);
  const parts = [
    ["ngày", Math.floor(seconds / 86_400)],
    ["giờ", Math.floor(seconds / 3600) % 24],
    ["phút", Math.floor(seconds / 60) % 60],
    ["giây", seconds % 60],
  ] as const;
  const near = ending && left <= NEAR_END_MS;
  return (
    <div className="min-w-0">
      <p className="mb-2.5 font-semibold">{children}</p>
      <dl role="timer" className="tq-dem-gio" data-gap={near || undefined}>
        {parts
          .filter(([unit, value]) => unit !== "ngày" || value > 0)
          .map(([unit, value]) => (
            <div key={unit}>
              <dt>{unit}</dt>
              <dd>{String(value).padStart(2, "0")}</dd>
            </div>
          ))}
      </dl>
      <p role="status" className="sr-only">
        {near ? (left <= 0 ? "Đã hết giờ" : "Còn chưa đầy 5 phút") : ""}
      </p>
    </div>
  );
}
