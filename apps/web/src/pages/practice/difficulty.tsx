import type { Difficulty } from "@thayquyt/contracts";
import { DIFFICULTIES } from "../../lib/course-labels.ts";

/** Độ khó: ba vạch cao dần như cột sóng, tô 1, 2 hay 3 vạch, luôn kèm chữ. */
export function DifficultyMark({ difficulty }: { difficulty: Difficulty }) {
  return (
    <span className="tq-do-kho" data-muc={difficulty}>
      <span aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {DIFFICULTIES[difficulty]}
    </span>
  );
}
