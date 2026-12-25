import type { ContestCell, ContestRow, ContestScoring } from "@thayquyt/contracts";
import { num } from "../../lib/class-labels.ts";
import { letter } from "../../lib/contests.ts";

export const nameOf = ({ name, seat, me }: ContestRow) =>
  `${name ?? `Thí sinh ${seat}`}${me ? " (em)" : ""}`;
/** Phần xét khi bằng điểm. IOI tính bằng giây, ICPC tính bằng phút. */
export function tieText(scoring: ContestScoring, penalty: number) {
  if (scoring === "icpc") return `${penalty} phút`;
  const seconds = penalty % 60;
  return `${Math.floor(penalty / 60)} phút${seconds > 0 ? ` ${seconds} giây` : ""}`;
}
export const scoreText = (scoring: ContestScoring, score: number) =>
  scoring === "icpc" ? `${score} bài` : `${num(score)} điểm`;

/** `problems`: tên các bài để rê chuột vào chữ cái là thấy, null khi chưa được xem đề. */
export function Board({
  rows,
  scoring,
  problems,
}: {
  rows: ContestRow[];
  scoring: ContestScoring;
  problems: { title: string; points: number }[] | null;
}) {
  const width = rows[0]?.cells.length ?? 0;
  return (
    <div
      className="tq-bang tq-bang-thi"
      tabIndex={0}
      role="region"
      aria-label="Kết quả từng thí sinh"
    >
      <table className="min-w-full tabular-nums">
        <thead>
          <tr>
            <th scope="col">Thí sinh</th>
            <th scope="col">{scoring === "icpc" ? "Bài đúng" : "Tổng điểm"}</th>
            {Array.from({ length: width }, (_, i) => (
              <th key={i} scope="col" title={problems?.[i]?.title}>
                <span className="sr-only">Bài </span>
                <span className="font-ma font-semibold">{letter(i)}</span>
                {scoring === "ioi" && problems?.[i] && (
                  <span className="block text-sm text-muc-nhat">{problems[i].points} điểm</span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.seat} data-minh={row.me || undefined}>
              <th scope="row" className="max-w-44 min-w-36 sm:max-w-72 sm:min-w-56">
                <span className="flex items-center gap-3">
                  <Rank row={row} />
                  <span className="min-w-0 wrap-anywhere">{nameOf(row)}</span>
                </span>
              </th>
              <td className="whitespace-nowrap">
                <span className="block text-lg font-semibold">{num(row.score)}</span>
                <span className="block text-sm font-normal text-muc-nhat">
                  {row.score > 0 &&
                    `${scoring === "icpc" ? "Phạt" : "Sau"} ${tieText(scoring, row.penalty)}`}
                </span>
              </td>
              {row.cells.map((cell, i) => (
                <td
                  key={i}
                  data-dung={cell.solved || undefined}
                  data-dang={(!cell.solved && cell.earned > 0) || undefined}
                  className="whitespace-nowrap"
                >
                  <Cell cell={cell} scoring={scoring} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Ô thứ hạng. Ba hạng đầu có điểm thì được tô màu; chưa tới giờ thi thì chưa có hạng. */
export function Rank({ row: { rank, score } }: { row: ContestRow }) {
  if (rank === null) return null;
  return (
    <span className="tq-hang" data-hang={rank <= 3 && score > 0 ? rank : undefined}>
      <span className="sr-only">Hạng </span>
      {rank}
    </span>
  );
}

function Cell({ cell, scoring }: { cell: ContestCell; scoring: ContestScoring }) {
  const { attempts, solved, earned, seconds, judging } = cell;
  if (attempts === 0 && !judging) {
    return (
      <span className="font-normal text-muc-nhat">
        <span aria-hidden="true">-</span>
        <span className="sr-only">Chưa nộp</span>
      </span>
    );
  }
  const main =
    scoring === "ioi"
      ? num(earned)
      : solved
        ? `${Math.floor((seconds ?? 0) / 60)} phút`
        : attempts > 0
          ? "Chưa đúng"
          : "";
  return (
    <>
      {main && <span className="block">{main}</span>}
      <span className="block text-sm font-normal text-muc-nhat">
        {attempts > 0 && `${attempts} lần`}
        {attempts > 0 && judging && ", "}
        {judging && "đang chấm"}
      </span>
    </>
  );
}
