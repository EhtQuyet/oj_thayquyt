import type { ContestSummary } from "@thayquyt/contracts";
import { ActionIcon, Art } from "@thayquyt/ui";
import { useState } from "react";
import { Link } from "react-router";
import { Lamp } from "../../lamp.tsx";
import { contests, SCORINGS } from "../../lib/contests.ts";
import { dayNumber, monthNumber, period } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { ListFrame } from "../../list-frame.tsx";
import { LoadView } from "../../load-view.tsx";
import { PageHead } from "../../page-head.tsx";
import { RowActions, RowLink } from "../../row-actions.tsx";
import { useLeft } from "../attempt/clock.tsx";
import { examPhase } from "../classes/parts.tsx";
import { CountTiles } from "./countdown.tsx";

/** Đợi thêm một nhịp để máy chủ chắc chắn đã qua mốc giờ. */
const SETTLE_MS = 1500;

export function ContestsPage() {
  const { state, retry } = useLoad(contests.list);
  return (
    <>
      <title>Contest - ThayQuyt</title>
      <PageHead
        icon="target"
        title="Contest"
        lead="Thi code cùng giờ với các bạn, nộp xong biết kết quả ngay và có bảng điểm."
      />
      <LoadView state={state} retry={retry} what="danh sách contest">
        {({ items, serverNow }) => <Lists items={items} serverNow={serverNow} onTurn={retry} />}
      </LoadView>
    </>
  );
}

function Lists({
  items,
  serverNow,
  onTurn,
}: {
  items: ContestSummary[];
  serverNow: string;
  /** Contest đang nổi vừa bắt đầu hoặc vừa hết giờ. */
  onTurn: () => void;
}) {
  const now = Date.parse(serverNow);
  const [skew] = useState(() => now - Date.now());
  if (items.length === 0) {
    return (
      <div className="tq-khung mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 p-6">
        <Art name="cup" size={96} />
        <p className="min-w-0 flex-1 basis-56 text-lg">
          Chưa có contest nào. Khi thầy cô mở, em sẽ nhận thông báo.{" "}
          <Link to="/tin-hoc/luyen-tap">Luyện vài bài trong lúc chờ</Link>
        </p>
      </div>
    );
  }
  const by = (phase: string) => items.filter((c) => examPhase(c, now) === phase);
  const running = by("open");
  // Máy chủ trả mới nhất trước; phần sắp tới thì cái gần nhất phải đứng đầu.
  const coming = by("soon").toReversed();
  const first = running[0] ?? coming[0];
  const groups = [
    { title: "Đang diễn ra", list: running },
    { title: "Sắp tới", list: coming },
    { title: "Đã kết thúc", list: by("over") },
  ].map(({ title, list }) => ({ title, list: list.filter((c) => c !== first) }));
  return (
    <>
      {first && (
        <Nearest
          contest={first}
          open={first === running[0]}
          skew={skew}
          onEnd={() => void setTimeout(onTurn, SETTLE_MS)}
        />
      )}
      {groups
        .filter(({ list }) => list.length > 0)
        .map(({ title, list }) => (
          <ListFrame key={title} title={title}>
            <ul className="tq-ds">
              {list.map((contest) => (
                <Item key={contest.id} contest={contest} phase={examPhase(contest, now)} />
              ))}
            </ul>
          </ListFrame>
        ))}
    </>
  );
}

const crowd = ({ participantCount, audience }: ContestSummary) =>
  `${participantCount} thí sinh, ${audience === "public" ? "mở cho mọi người" : "của lớp"}`;

/** Contest cần để ý nhất: đang diễn ra, không có thì buổi gần nhất. */
function Nearest({
  contest,
  open,
  skew,
  onEnd,
}: {
  contest: ContestSummary;
  open: boolean;
  skew: number;
  onEnd: () => void;
}) {
  const { id, title, startsAt, endsAt, problemCount, scoring, joined, lateJoin } = contest;
  const shut = open && !joined && !lateJoin;
  const left = useLeft(open ? endsAt : startsAt, skew, onEnd);
  return (
    <section
      aria-label={open ? "Contest đang diễn ra" : "Contest gần nhất"}
      className="tq-khung tq-dem tq-cho-thi mt-5 items-center lg:grid-cols-[minmax(0,1fr)_auto]"
    >
      <div className="min-w-0">
        <h2 className="text-2xl wrap-anywhere">{title}</h2>
        <p className="mt-1">{period(startsAt, endsAt)}</p>
        <p className="text-muc-nhat">
          {problemCount} bài, {SCORINGS[scoring].name.toLowerCase()}. {crowd(contest)}.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Link to={`/tin-hoc/contest/${id}`} className="tq-nut" data-kieu="primary">
            {shut ? "Xem thể lệ" : !joined ? "Ghi tên tham gia" : open ? "Vào thi" : "Xem thể lệ"}
          </Link>
          {shut && <p>Đã hết hạn ghi tên.</p>}
          {joined && (
            <p className="flex items-center gap-2">
              <span className="text-la">
                <ActionIcon name="check" />
              </span>
              Em đã ghi tên
            </p>
          )}
        </div>
      </div>
      <div className="w-full lg:w-md">
        <CountTiles left={left} ending={open}>
          {open ? "Đang diễn ra, còn" : "Bắt đầu sau"}
        </CountTiles>
      </div>
    </section>
  );
}

function Item({ contest, phase }: { contest: ContestSummary; phase: string }) {
  const { id, title, startsAt, endsAt, scoring, joined, lateJoin } = contest;
  const shut = phase === "open" && !joined && !lateJoin;
  const action =
    phase === "over"
      ? ({
          icon: "trophy",
          text: "Xem bảng điểm",
          to: `/tin-hoc/contest/${id}?muc=bang-diem`,
        } as const)
      : ({
          icon: joined && phase === "open" ? "next" : "target",
          text: shut
            ? "Xem thể lệ"
            : !joined
              ? "Ghi tên"
              : phase === "open"
                ? "Vào thi"
                : "Xem thể lệ",
          to: `/tin-hoc/contest/${id}`,
        } as const);
  return (
    <li className="grid items-center gap-x-6 gap-y-2 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_9rem_11rem]">
      <div className="flex min-w-0 items-center gap-4">
        <span aria-hidden="true" className="tq-o-ngay">
          <span>{dayNumber(startsAt)}</span>
          <span>Th {monthNumber(startsAt)}</span>
        </span>
        <div className="min-w-0">
          <Link to={action.to} className="tq-phu-dong text-lg font-semibold wrap-anywhere">
            {title}
          </Link>
          <p className="text-sm text-muc-nhat">{period(startsAt, endsAt)}</p>
        </div>
      </div>
      <p className="text-sm">
        {contest.problemCount} bài, {SCORINGS[scoring].name.toLowerCase()}
        <span className="block text-muc-nhat">{crowd(contest)}</span>
      </p>
      {phase === "over" ? (
        <p className="text-sm text-muc-nhat">{joined && "Em có tham gia"}</p>
      ) : (
        <Lamp den={joined ? "xanh" : undefined}>
          {joined ? "Đã ghi tên" : shut ? "Hết hạn ghi tên" : "Chưa ghi tên"}
        </Lamp>
      )}
      <RowActions>
        <RowLink to={action.to} icon={action.icon} about={title}>
          {action.text}
        </RowLink>
      </RowActions>
    </li>
  );
}
