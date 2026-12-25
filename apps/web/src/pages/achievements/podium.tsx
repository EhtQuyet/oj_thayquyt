import type { Leaderboard } from "@thayquyt/contracts";
import { Face } from "../../face.tsx";
import { xpText } from "../../lib/achievements.ts";
import { RatingMark } from "../../rating-mark.tsx";

export type Row = Leaderboard["rows"][number];

export const nameOf = ({ nickname, me }: Row) => (me ? `${nickname} (em)` : nickname);

/** Bục ba hạng đầu, mỗi hạng một độ cao. Bằng điểm thì đứng bục cao bằng nhau. */
export function Podium({ rows, by }: { rows: Row[]; by: "xp" | "rating" }) {
  return (
    <ol className="tq-buc" aria-label="Ba hạng đầu">
      {rows.slice(0, 3).map((row, i) => (
        <li key={i}>
          <span className="tq-buc-hinh">
            <Face
              photo={row.avatar}
              color={row.bugColor}
              name={row.nickname}
              size={row.rank === 1 ? 80 : 64}
            />
          </span>
          <p className="mt-3 text-lg leading-snug max-sm:min-h-[2lh] font-semibold wrap-anywhere">
            {nameOf(row)}
          </p>
          <p className="text-muc-nhat">
            {by === "xp" ? xpText(row.xp) : <RatingMark value={row.rating} named />}
          </p>
          <p className="tq-buc-than" data-hang={row.rank}>
            <span className="sr-only">Hạng </span>
            {row.rank}
          </p>
        </li>
      ))}
    </ol>
  );
}
