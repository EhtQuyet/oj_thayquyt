import type { ContestSummary } from "@thayquyt/contracts";
import { Art } from "@thayquyt/ui";
import { Link } from "react-router";
import { Lamp } from "../../lamp.tsx";
import { contests, SCORINGS } from "../../lib/contests.ts";
import { period } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { ListFrame } from "../../list-frame.tsx";
import { LoadView } from "../../load-view.tsx";
import { PageHead } from "../../page-head.tsx";
import { RowActions, RowLink } from "../../row-actions.tsx";
import { examPhase } from "../classes/parts.tsx";

export function ContestsPage() {
  const { state, retry } = useLoad(contests.list);
  return (
    <>
      <title>Contest - ThayQuyt</title>
      <PageHead
        title="Contest"
        lead="Thi code cùng giờ với các bạn, nộp xong biết kết quả ngay và có bảng điểm."
      />
      <LoadView state={state} retry={retry} what="danh sách contest">
        {({ items, serverNow }) => <Lists items={items} now={Date.parse(serverNow)} />}
      </LoadView>
    </>
  );
}

function Lists({ items, now }: { items: ContestSummary[]; now: number }) {
  if (items.length === 0) {
    return (
      <div className="tq-khung mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 p-6">
        <Art name="cup" size={96} />
        <p className="min-w-0 flex-1 basis-56 text-lg">
          Chưa có contest nào. Khi thầy cô mở, em sẽ nhận thông báo.{" "}
          <Link to="/luyen-tap">Luyện vài bài trong lúc chờ</Link>
        </p>
      </div>
    );
  }
  const by = (phase: string) => items.filter((c) => examPhase(c, now) === phase);
  // Máy chủ trả mới nhất trước; phần sắp tới thì cái gần nhất phải đứng đầu.
  const groups = [
    { title: "Đang diễn ra", list: by("open") },
    { title: "Sắp tới", list: by("soon").toReversed() },
    { title: "Đã kết thúc", list: by("over") },
  ];
  return groups
    .filter(({ list }) => list.length > 0)
    .map(({ title, list }) => (
      <ListFrame key={title} title={title}>
        <ul className="tq-ds">
          {list.map((contest) => (
            <Item key={contest.id} contest={contest} phase={examPhase(contest, now)} />
          ))}
        </ul>
      </ListFrame>
    ));
}

function Item({ contest, phase }: { contest: ContestSummary; phase: string }) {
  const { id, title, startsAt, endsAt, scoring, audience, joined } = contest;
  const action =
    phase === "over"
      ? ({ icon: "trophy", text: "Xem bảng điểm", to: `/contest/${id}?muc=bang-diem` } as const)
      : ({
          icon: joined && phase === "open" ? "next" : "target",
          text: !joined ? "Ghi tên" : phase === "open" ? "Vào thi" : "Xem thể lệ",
          to: `/contest/${id}`,
        } as const);
  return (
    <li className="grid items-center gap-x-6 gap-y-2 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_9rem_11rem]">
      <div className="min-w-0">
        <Link to={action.to} className="tq-phu-dong text-lg font-semibold wrap-anywhere">
          {title}
        </Link>
        <p className="text-sm text-muc-nhat">{period(startsAt, endsAt)}</p>
      </div>
      <p className="text-sm">
        {contest.problemCount} bài, {SCORINGS[scoring].name.toLowerCase()}
        <span className="block text-muc-nhat">
          {contest.participantCount} thí sinh,{" "}
          {audience === "public" ? "mở cho mọi người" : "của lớp"}
        </span>
      </p>
      <Lamp den={joined ? "xanh" : undefined}>{joined ? "Đã ghi tên" : "Chưa ghi tên"}</Lamp>
      <RowActions>
        <RowLink to={action.to} icon={action.icon} about={title}>
          {action.text}
        </RowLink>
      </RowActions>
    </li>
  );
}
