import type { ReactNode } from "react";

const COLORS = { xanh: "la", vang: "cam", do: "do" } as const;

/** Nhãn trạng thái: đèn, màu nền và luôn có chữ. */
export function Lamp({ den, children }: { den?: keyof typeof COLORS; children: ReactNode }) {
  return (
    <span className="tq-nhan justify-self-start" data-mau={den && COLORS[den]}>
      <span className="tq-led" data-den={den} />
      <span className="min-w-0">{children}</span>
    </span>
  );
}
