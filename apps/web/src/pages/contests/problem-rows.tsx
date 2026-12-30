import type { ContestCell } from "@thayquyt/contracts";
import { Lamp } from "../../lamp.tsx";
import { letter } from "../../lib/contests.ts";
import { Link } from "react-router";
import { RowActions, RowLink } from "../../row-actions.tsx";

function lampOf(cell: ContestCell) {
  if (cell.judging) return { den: "vang" as const, text: "Đang chấm" };
  if (cell.attempts === 0) return { den: undefined, text: "Chưa nộp" };
  if (cell.solved) return { den: "xanh" as const, text: "Đã giải đúng" };
  return { den: "do" as const, text: "Chưa đúng hết" };
}

interface Row {
  id: string;
  title: string;
  /** null khi bài đã cất, không mở ra được nữa. */
  to: string | null;
  note: string;
  /** Kết quả của em, không có khi em không thi. */
  cell?: ContestCell;
}

/** Các bài trong đề của contest và của lượt thi thử. */
export function ProblemRows({ rows, action }: { rows: Row[]; action: string }) {
  return (
    <ol className="tq-ds">
      {rows.map(({ id, title, to, note, cell }, i) => {
        const lamp = cell && lampOf(cell);
        return (
          <li
            key={id}
            className="grid items-center gap-x-6 gap-y-2 sm:grid-cols-[minmax(0,1fr)_9rem_8rem]"
          >
            <div className="flex min-w-0 items-center gap-4">
              <span aria-hidden="true" className="tq-chu-bai" data-dung={cell?.solved || undefined}>
                {letter(i)}
              </span>
              <div className="min-w-0">
                {to ? (
                  <Link to={to} className="tq-phu-dong text-lg font-semibold wrap-anywhere">
                    <span className="sr-only">{letter(i)}. </span>
                    {title}
                  </Link>
                ) : (
                  <span className="text-lg font-semibold wrap-anywhere">{title}</span>
                )}
                <p className="text-sm text-muc-nhat">{to ? note : `${note}. Bài đã được cất.`}</p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 sm:contents">
              {lamp ? <Lamp den={lamp.den}>{lamp.text}</Lamp> : <span className="max-sm:hidden" />}
              {to && (
                <RowActions>
                  <RowLink to={to} icon="code" about={title}>
                    {action}
                  </RowLink>
                </RowActions>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
