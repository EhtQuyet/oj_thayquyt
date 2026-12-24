import type { GroupResult, TestOutcome } from "@thayquyt/contracts";
import { VERDICTS } from "@thayquyt/ui";
import type { CSSProperties } from "react";
import { numbers, VerdictLamp } from "./results.tsx";

export interface Spot {
  group: number;
  test: number;
}

interface Props {
  groups: GroupResult[];
  tests: TestOutcome[][];
  /** Có thì mỗi ô là một nút để mở dữ liệu của test đó. */
  onPick?: (spot: Spot) => void;
  picked?: Spot | null;
}

/** Từng nhóm test, mỗi test một ô: đạt, trượt vì gì, hay chưa chạy. */
export function TestGrid({ groups, tests, picked, onPick }: Props) {
  const all = tests.flat();
  const passed = all.filter((t) => t.verdict === "ACCEPTED").length;
  const skipped = all.filter((t) => t.verdict === null).length;
  return (
    <div>
      <p className="mb-1">
        <strong>
          {passed} trên {all.length} test đạt.
        </strong>
        {skipped > 0 && passed > 0 && passed + skipped < all.length && (
          <span className="text-muc-nhat">
            {" "}
            Nhóm đã có test trượt thì máy không chạy tiếp các test còn lại của nhóm.
          </span>
        )}
      </p>
      <ul aria-label="Điểm từng phần">
        {groups.map(({ name, points, earned, verdict }, g) => (
          <li key={g} className="border-t border-ke py-3 first:border-t-0">
            <div className="flex items-center gap-3">
              <VerdictLamp verdict={verdict} />
              <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>
              <span className="shrink-0">
                {earned} trên {points} điểm
              </span>
            </div>
            <ol aria-label={`Các test của ${name}`} className="mt-2 flex flex-wrap gap-1.5">
              {tests[g]?.map((outcome, t) => (
                <li key={t}>
                  <Cell
                    number={t + 1}
                    outcome={outcome}
                    pressed={picked?.group === g && picked.test === t}
                    onClick={onPick && (() => onPick({ group: g, test: t }))}
                  />
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Cell({
  number,
  outcome: { verdict, executionTimeMs, memoryKb },
  pressed,
  onClick,
}: {
  number: number;
  outcome: TestOutcome;
  pressed: boolean;
  onClick?: () => void;
}) {
  const shown = verdict && VERDICTS[verdict];
  const label = shown ? (verdict === "ACCEPTED" ? "đạt" : shown.label) : "chưa chạy";
  const mark = verdict === "ACCEPTED" ? "✓" : shown ? (shown.short ?? "!") : "–";
  const props = {
    className: "tq-o-test",
    "data-ket": verdict ? (verdict === "ACCEPTED" ? "dat" : "truot") : "chua",
    style: shown ? ({ "--mau": shown.color } as CSSProperties) : undefined,
    title: [`Test ${number}: ${label}`, ...numbers(executionTimeMs, memoryKb)].join(", "),
  };
  const face = (
    <>
      <span aria-hidden="true">{number}</span>
      <b aria-hidden="true">{mark}</b>
      <span className="sr-only">
        Test {number}: {label}
      </span>
    </>
  );
  return onClick ? (
    <button type="button" aria-pressed={pressed} onClick={onClick} {...props}>
      {face}
    </button>
  ) : (
    <span {...props}>{face}</span>
  );
}
