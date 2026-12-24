import type { Difficulty } from "@thayquyt/contracts";
import { DIFFICULTIES } from "../../lib/course-labels.ts";

const LOOKS: Record<Difficulty, { bugs: number; color: string }> = {
  basic: { bugs: 1, color: "la" },
  intermediate: { bugs: 2, color: "vang" },
  advanced: { bugs: 3, color: "do" },
};

/** Độ khó đếm bằng số con bọ phải bắt, luôn kèm chữ. */
export function DifficultyMark({ difficulty }: { difficulty: Difficulty }) {
  const { bugs, color } = LOOKS[difficulty];
  return (
    <span className="tq-nhan justify-self-start" data-mau={color}>
      <span aria-hidden="true" className="flex">
        {Array.from({ length: bugs }, (_, i) => (
          <img key={i} src="/favicon.svg" alt="" width="16" height="16" />
        ))}
      </span>
      {DIFFICULTIES[difficulty]}
    </span>
  );
}
