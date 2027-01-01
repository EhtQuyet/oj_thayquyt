import type { Leaderboard, OpenContest } from "@thayquyt/contracts";
import { useCallback, useState } from "react";
import { Link } from "react-router";
import { AuthorFace } from "../../comments.tsx";
import { Face } from "../../face.tsx";
import { achievements, xpText } from "../../lib/achievements.ts";
import { community } from "../../lib/community.ts";
import { contests } from "../../lib/contests.ts";
import { useSession } from "../../lib/session.ts";
import { ago, period } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { Panel } from "../../panel.tsx";
import { RatingMark } from "../../rating-mark.tsx";
import { examPhase } from "../classes/parts.tsx";

const SHOWN = 3;

/** Contest đang mở và sắp mở, cái gần nhất đứng trước. Khách chỉ thấy các contest mở cho mọi người. */
export function ContestPanel() {
  const signedIn = useSession().status === "user";
  const load = useCallback(
    (): Promise<{ items: (OpenContest & { joined?: boolean })[]; serverNow: string }> =>
      signedIn ? contests.list() : contests.open(),
    [signedIn],
  );
  const { state } = useLoad(load);
  if (state.status !== "ready") return null;
  const now = Date.parse(state.data.serverNow);
  const near = state.data.items
    .filter((c) => ["open", "soon"].includes(examPhase(c, now)))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
    .slice(0, SHOWN);
  return (
    <Panel
      title="Contest"
      more={signedIn ? { to: "/tin-hoc/contest", label: "Tất cả" } : undefined}
    >
      {near.length === 0 ? (
        <p className="text-muc-nhat">Chưa có buổi thi nào sắp tới.</p>
      ) : (
        <ul>
          {near.map((contest) => {
            const open = examPhase(contest, now) === "open";
            return (
              <li key={contest.id}>
                <p className={`text-sm font-semibold ${open ? "text-la" : "text-muc-nhat"}`}>
                  {contestStatus(contest, now)}
                </p>
                <Link to={`/tin-hoc/contest/${contest.id}`} className="tq-phu-dong wrap-anywhere">
                  {contest.title}
                </Link>
                <p className="text-sm text-muc-nhat">{period(contest.startsAt, contest.endsAt)}</p>
                <p className="text-sm text-muc-nhat">
                  {contest.participantCount} người ghi tên
                  {contest.joined && ", có em"}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

export function contestStatus(contest: Pick<OpenContest, "startsAt" | "endsAt">, now: number) {
  const phase = examPhase(contest, now);
  if (phase === "open") return "Đang diễn ra";
  if (phase === "over") return "Đã kết thúc";
  return waitText(contest.startsAt, now);
}

function waitText(startsAt: string, now: number): string {
  const hours = Math.ceil((Date.parse(startsAt) - now) / 3_600_000);
  if (hours <= 1) return "Sắp bắt đầu";
  return hours < 48 ? `Còn ${hours} giờ` : `Còn ${Math.floor(hours / 24)} ngày`;
}

const BOARDS = { rating: "Rating", xp: "XP tuần này" };
type Kind = keyof typeof BOARDS;
const LOADERS: Record<Kind, () => Promise<Leaderboard>> = {
  rating: () => achievements.leaderboard(new URLSearchParams({ by: "rating" })),
  xp: () => achievements.leaderboard(new URLSearchParams()),
};
const TOP = 5;

/** Năm bạn đứng đầu, đổi qua lại giữa rating và XP. */
export function TopPanel() {
  const [kind, setKind] = useState<Kind>("xp");
  const { state } = useLoad(LOADERS[kind]);
  const board = state.status === "ready" ? state.data : null;
  return (
    <Panel
      title="Bảng xếp hạng"
      more={{
        to: `/tin-hoc/thanh-tich/bang-xep-hang${kind === "rating" ? "?by=rating" : ""}`,
        label: "Cả bảng",
      }}
    >
      <fieldset className="flex gap-1.5 px-5 pt-3 pb-2">
        <legend className="sr-only">Xếp theo</legend>
        {(Object.keys(BOARDS) as Kind[]).map((code) => (
          <label key={code} className="tq-chip">
            <input
              type="radio"
              name="xep-theo"
              className="sr-only"
              checked={code === kind}
              onChange={() => setKind(code)}
            />
            {BOARDS[code]}
          </label>
        ))}
      </fieldset>
      {board?.rows.length === 0 && (
        <p className="text-muc-nhat">
          {kind === "xp"
            ? "Tuần này bảng còn trống. Có XP trước là đứng trước."
            : "Chưa ai có rating. Thi một contest là có."}
        </p>
      )}
      {board && board.rows.length > 0 && (
        <ol aria-label="Năm hạng đầu" className="min-h-70">
          {board.rows.slice(0, TOP).map((row, i) => (
            <li key={i} className="flex items-center gap-3">
              <b className="w-5 text-center tabular-nums">
                <span className="sr-only">Hạng </span>
                {row.rank}
              </b>
              <Face photo={row.avatar} color={row.bugColor} name={row.nickname} />
              <span className="min-w-0 flex-1 truncate" title={row.nickname}>
                {row.me ? <b>{row.nickname} (em)</b> : row.nickname}
              </span>
              {kind === "rating" ? (
                <RatingMark value={row.rating} />
              ) : (
                <span className="text-sm tabular-nums">{xpText(row.xp)}</span>
              )}
            </li>
          ))}
        </ol>
      )}
      {board?.me && !board.rows.slice(0, TOP).some((r) => r.me) && (
        <p className="border-t border-ke text-sm">Em đang ở hạng {board.me.rank}.</p>
      )}
    </Panel>
  );
}

/** Lời của các bạn ở bảng tin và bài code. Chưa có gì hoặc lỗi mạng thì không chiếm chỗ. */
export function RecentPanel({ limit }: { limit?: number }) {
  const { state } = useLoad(community.recent);
  const [now] = useState(() => Date.now());
  if (state.status !== "ready" || state.data.length === 0) return null;
  return (
    <Panel title="Bình luận gần đây">
      <ul>
        {state.data.slice(0, limit).map(({ id, author, body, createdAt, place }) => (
          <li key={id} className="flex items-start gap-3">
            <AuthorFace author={author} />
            <div className="min-w-0 flex-1 text-sm">
              <p className="flex justify-between gap-3">
                <b className="truncate font-semibold">{author.name}</b>
                <span className="shrink-0 text-muc-nhat">{ago(createdAt, now)}</span>
              </p>
              <p className="line-clamp-2 wrap-anywhere">{body}</p>
              <Link to={place.link} className="tq-phu-dong block truncate text-muc-nhat">
                {place.title}
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
