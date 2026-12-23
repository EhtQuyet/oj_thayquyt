import type { ReactNode } from "react";

/** Đèn trạng thái, luôn có chữ đi kèm. */
export function Lamp({ den, children }: { den?: "xanh" | "vang" | "do"; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="tq-led" data-den={den} />
      <span className="min-w-0">{children}</span>
    </span>
  );
}
