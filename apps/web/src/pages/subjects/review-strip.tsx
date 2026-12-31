import type { Subject } from "@thayquyt/contracts";
import { MenuIcon } from "@thayquyt/ui";
import { useCallback } from "react";
import { library } from "../../lib/library.ts";
import { reviewPath } from "../../lib/subjects.ts";
import { dayOf } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { PrimaryLink } from "../../primary-link.tsx";

/** Lời nhắc ôn câu sai của môn. Chưa sai câu nào thì không chiếm chỗ. */
export function ReviewStrip({
  subject,
  onlyDue = false,
}: {
  subject: Subject;
  /** Chỉ hiện khi hôm nay có câu cần ôn. */
  onlyDue?: boolean;
}) {
  const load = useCallback(() => library.review(subject), [subject]);
  const { state } = useLoad(load);
  if (state.status !== "ready") return null;
  const { due, waiting, nextOn } = state.data;
  if (due === 0 && (onlyDue || waiting === 0)) return null;
  return (
    <section
      aria-label="Ôn lại câu sai"
      className="tq-khung mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4"
    >
      <span className="tq-o-hinh max-sm:hidden">
        <MenuIcon name="quiz" size={28} />
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <h2 className="text-lg">Ôn lại câu sai</h2>
        <p className="text-muc-nhat">
          {due > 0
            ? `Hôm nay có ${due} câu em từng làm sai cần gặp lại.`
            : `Hôm nay chưa có câu nào. Lần tới: ${nextOn ? dayOf(nextOn).toLowerCase() : "sắp tới"}.`}
        </p>
      </div>
      {due > 0 && <PrimaryLink to={reviewPath(subject)}>Ôn {due} câu</PrimaryLink>}
    </section>
  );
}
