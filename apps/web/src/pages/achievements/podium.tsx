import type { Leaderboard } from "@thayquyt/contracts";
import { Quyt } from "@thayquyt/ui";
import { xpText } from "../../lib/achievements.ts";

export type Row = Leaderboard["rows"][number];

export const nameOf = ({ nickname, me }: Row) => (me ? `${nickname} (em)` : nickname);

/** Bục ba hạng đầu, đặt trên nền tối. Bằng điểm thì đứng bục cao bằng nhau. */
export function Podium({ rows }: { rows: Row[] }) {
  return (
    <ol className="tq-buc" aria-label="Ba hạng đầu">
      {rows.slice(0, 3).map((row, i) => (
        <li key={i}>
          <span className="tq-buc-hinh">
            <Quyt color={row.bugColor} size={row.rank === 1 ? 80 : 64} />
          </span>
          <p className="mt-3 font-tieu text-lg leading-snug max-sm:min-h-[2lh] font-semibold wrap-anywhere">
            {nameOf(row)}
          </p>
          <p className="text-muc-nhat">{xpText(row.xp)}</p>
          <p className="tq-buc-than" data-hang={row.rank}>
            <span className="sr-only">Hạng </span>
            {row.rank}
          </p>
        </li>
      ))}
    </ol>
  );
}

/** Các hạng sau bục. Thanh dài theo XP, so với người đứng đầu. */
export function Ranks({ rows, top }: { rows: Row[]; top: number }) {
  return (
    <ol className="tq-ds" aria-label="Các hạng tiếp theo">
      {rows.map((row, i) => (
        <li key={i} className={`tq-hang ${row.me ? "tq-dong-minh" : ""}`}>
          <span className="font-ma">
            <span className="sr-only">Hạng </span>
            {row.rank}
          </span>
          <span className="tq-hang-hinh">
            <Quyt color={row.bugColor} />
          </span>
          <span className="min-w-0 wrap-anywhere">
            {nameOf(row)}
            <span className="block text-sm text-muc-nhat">{row.level.name}</span>
          </span>
          <span className="tq-hang-thanh" aria-hidden="true">
            <span style={{ width: `${Math.max(2, Math.round((row.xp / top) * 100))}%` }} />
          </span>
          <span className="text-right whitespace-nowrap tabular-nums">{xpText(row.xp)}</span>
        </li>
      ))}
    </ol>
  );
}
