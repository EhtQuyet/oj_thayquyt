import type { Difficulty } from "@thayquyt/contracts";
import { DIFFICULTIES } from "../../lib/course-labels.ts";

/** Độ khó: ba cột cao dần, viền đậm như bộ hình của menu, tô 1, 2 hay 3 cột, luôn kèm chữ. */
export function DifficultyMark({ difficulty }: { difficulty: Difficulty }) {
  return (
    <span className="tq-do-kho" data-muc={difficulty}>
      <svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20">
        <rect x="1" y="12" width="5" height="7" rx="1.2" />
        <rect x="7.5" y="7" width="5" height="12" rx="1.2" />
        <rect x="14" y="1.5" width="5" height="17.5" rx="1.2" />
      </svg>
      {DIFFICULTIES[difficulty]}
    </span>
  );
}
