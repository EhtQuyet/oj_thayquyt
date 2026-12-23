import type { ReactNode } from "react";
import { Band } from "./band.tsx";

/** Cả trang khi đường dẫn đúng dạng nhưng không có gì để xem, hoặc không phải của người này. */
export function NotHere({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Band className="py-10">
      <h1 className="text-4xl">{title}</h1>
      <p className="mt-3">{children}</p>
    </Band>
  );
}
