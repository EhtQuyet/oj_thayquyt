import { VERDICTS } from "@thayquyt/ui";
import type { ReactNode } from "react";

/** Cả trang khi đường dẫn đúng dạng nhưng không có gì để xem, hoặc không phải của người này. */
export function NotHere({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="tq-mo tq-khung mx-auto flex max-w-3xl flex-wrap items-center gap-x-8 gap-y-4 p-6 sm:p-10">
      <img src={VERDICTS.WRONG_ANSWER.image} alt="" width="128" height="128" />
      <div className="min-w-0 flex-1 basis-64">
        <h1 className="text-3xl sm:text-4xl">{title}</h1>
        <div className="mt-3 text-lg">{children}</div>
      </div>
    </div>
  );
}
