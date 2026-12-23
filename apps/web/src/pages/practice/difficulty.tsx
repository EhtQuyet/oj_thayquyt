import type { Difficulty } from "@thayquyt/contracts";
import { DIFFICULTIES } from "../../lib/course-labels.ts";

const BUGS: Record<Difficulty, number> = { basic: 1, intermediate: 2, advanced: 3 };

/** Độ khó đếm bằng số con bọ phải bắt, luôn kèm chữ. `aligned` để chữ thẳng cột trong danh sách. */
export function DifficultyMark({
  difficulty,
  aligned = false,
}: {
  difficulty: Difficulty;
  aligned?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden="true" className={`flex ${aligned ? "w-[3.25rem]" : ""}`}>
        {Array.from({ length: BUGS[difficulty] }, (_, i) => (
          <img key={i} src="/favicon.svg" alt="" width="16" height="16" />
        ))}
      </span>
      {DIFFICULTIES[difficulty]}
    </span>
  );
}
