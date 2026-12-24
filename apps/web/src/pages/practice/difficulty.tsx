import type { Difficulty } from "@thayquyt/contracts";
import { FRUIT } from "@thayquyt/ui";
import { DIFFICULTIES } from "../../lib/course-labels.ts";

const LOOKS: Record<Difficulty, { count: number; color: string }> = {
  basic: { count: 1, color: "la" },
  intermediate: { count: 2, color: "vang" },
  advanced: { count: 3, color: "do" },
};

/** Độ khó đếm bằng số quả quýt, luôn kèm chữ. */
export function DifficultyMark({ difficulty }: { difficulty: Difficulty }) {
  const { count, color } = LOOKS[difficulty];
  return (
    <span className="tq-nhan justify-self-start" data-mau={color}>
      <span aria-hidden="true" className="flex">
        {Array.from({ length: count }, (_, i) => (
          <img key={i} src={FRUIT} alt="" width="16" height="16" />
        ))}
      </span>
      {DIFFICULTIES[difficulty]}
    </span>
  );
}
