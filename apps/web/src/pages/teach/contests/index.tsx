import type { TeacherContestSummary } from "@thayquyt/contracts";
import { FirstOne } from "../first-one.tsx";
import { useState } from "react";
import { Link } from "react-router";
import { CreateButton } from "../../../create-button.tsx";
import { Lamp } from "../../../lamp.tsx";
import { contestDesk } from "../../../lib/contests.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { ListFrame, useQuickFind } from "../../../list-frame.tsx";
import { LoadView } from "../../../load-view.tsx";
import { DeskHead } from "../../../page-head.tsx";
import { RowActions, RowLink } from "../../../row-actions.tsx";
import { examPhase } from "../../classes/parts.tsx";
import { NewForm } from "../classes/parts.tsx";
import { When } from "../classes/when.tsx";

export function TeachContestsPage() {
  const { state, retry } = useLoad(contestDesk.list);
  const none = state.status === "ready" && state.data.length === 0;
  const form = (
    <NewForm
      label="Tên contest"
      placeholder="Đấu trường tháng 12"
      action="Tạo và soạn"
      create={async (title) => `/soan/contest/${(await contestDesk.create(title)).id}`}
    />
  );
  return (
    <>
      <title>Contest - ThayQuyt</title>
      <DeskHead
        title="Contest"
        lead="Thi code cùng giờ, có bảng điểm. Một contest mở được cho nhiều lớp."
        actions={!none && <CreateButton label="Contest mới">{() => form}</CreateButton>}
      />
      {none ? (
        <FirstOne
          art="cup"
          steps={["Đặt tên contest", "Chọn bài và giờ thi", "Mở cho các lớp ghi tên"]}
        >
          {form}
        </FirstOne>
      ) : (
        <LoadView state={state} retry={retry} what="danh sách contest">
          {(items) => <List items={items} />}
        </LoadView>
      )}
    </>
  );
}

const COLUMNS =
  "md:grid-cols-[minmax(0,1fr)_10rem_9rem] xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1.4fr)_minmax(0,1fr)_11rem_9rem]";

const DRAFT: { den?: "xanh" | "vang"; text: string } = { text: "Đang soạn" };
const PHASES: Record<ReturnType<typeof examPhase>, typeof DRAFT> = {
  unset: DRAFT,
  soon: { den: "vang", text: "Sắp tới" },
  open: { den: "xanh", text: "Đang diễn ra" },
  over: { text: "Đã kết thúc" },
};

function List({ items }: { items: TeacherContestSummary[] }) {
  const { found, box } = useQuickFind(items);
  const [now] = useState(() => Date.now());
  return (
    <ListFrame title="Các contest" count={items.length} tools={box}>
      {found.length === 0 && <p>Không có contest nào khớp.</p>}
      <ul className="tq-ds" hidden={found.length === 0}>
        <li aria-hidden="true" className={`tq-dau-bang grid gap-x-6 max-xl:hidden ${COLUMNS}`}>
          <span>Contest</span>
          <span>Thời gian</span>
          <span>Dành cho</span>
          <span>Trạng thái</span>
          <span>Thao tác</span>
        </li>
        {found.map((c) => {
          const live = c.status === "published";
          const { den, text } = live ? PHASES[examPhase(c, now)] : DRAFT;
          return (
            <li key={c.id} className={`grid items-center gap-x-6 gap-y-1.5 ${COLUMNS}`}>
              <div className="min-w-0">
                <Link to={`/soan/contest/${c.id}`} className="tq-phu-dong wrap-anywhere">
                  {c.title}
                </Link>
                <p className="text-sm text-muc-nhat">
                  {c.problemCount} bài{live && `, ${c.participantCount} thí sinh`}
                </p>
              </div>
              <div className="max-xl:order-last max-xl:col-span-full">
                <When startsAt={c.startsAt} endsAt={c.endsAt} />
              </div>
              <span className="max-xl:hidden">
                {c.audience === "public" ? "Mọi người" : `${c.classroomCount} lớp`}
              </span>
              <Lamp den={den}>{text}</Lamp>
              <RowActions>
                <RowLink
                  to={`/soan/contest/${c.id}`}
                  icon={live ? "trophy" : "edit"}
                  about={c.title}
                >
                  {live ? "Theo dõi" : "Soạn"}
                </RowLink>
              </RowActions>
            </li>
          );
        })}
      </ul>
    </ListFrame>
  );
}
