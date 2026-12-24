import type { ReactNode } from "react";

/** Chỗ này chưa có gì: một quả quýt, một câu nói rõ và lối đi tiếp. */
export function Empty({ image, children }: { image: string; children: ReactNode }) {
  return (
    <div className="tq-khung flex flex-wrap items-center gap-x-6 gap-y-3 p-6">
      <img src={image} alt="" width="96" height="96" />
      <div className="min-w-0 flex-1 basis-56 text-lg">{children}</div>
    </div>
  );
}
