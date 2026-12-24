import type { GradingSummary } from "@thayquyt/contracts";
import { useCallback } from "react";
import { Link, useSearchParams } from "react-router";
import { DeskHead } from "../../page-head.tsx";
import { grading } from "../../lib/scratch.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { Pages } from "../../search-parts.tsx";
import { RowActions, RowLink } from "../../row-actions.tsx";
import { submittedAt } from "../../lib/time.ts";

const DONE = "da-cham";

export function GradingListPage() {
  const [params] = useSearchParams();
  const done = params.get("trang-thai") === DONE;
  const activity = params.get("bai");
  const page = params.get("page") ?? "1";
  const load = useCallback(
    () =>
      grading.list(
        new URLSearchParams({
          status: done ? "REVIEWED" : "SUBMITTED",
          page,
          ...(activity && { activity }),
        }),
      ),
    [done, activity, page],
  );
  const { state, retry } = useLoad(load);
  const kept: Record<string, string> = activity ? { bai: activity } : {};
  const query = new URLSearchParams({ ...kept, ...(done && { "trang-thai": DONE }) }).toString();
  const tabs = [
    { label: "Chờ chấm", to: `?${new URLSearchParams(kept)}`, here: !done },
    {
      label: "Đã chấm",
      to: `?${new URLSearchParams({ ...kept, "trang-thai": DONE })}`,
      here: done,
    },
  ];
  return (
    <>
      <title>Chấm dự án Scratch - ThayQuyt</title>
      <DeskHead
        icon="grade"
        title="Chấm dự án"
        lead={
          activity ? (
            <>
              Đang xem riêng một dự án. <Link to="/soan/cham">Xem tất cả</Link>
            </>
          ) : (
            "Dự án Scratch học sinh đã nộp. Ai nộp trước đứng trước."
          )
        }
      />
      <nav aria-label="Trạng thái" className="mt-5 flex flex-wrap gap-1.5">
        {tabs.map(({ label, to, here }) => (
          <Link key={label} to={to} aria-current={here ? "true" : undefined} className="tq-muc-loc">
            {label}
          </Link>
        ))}
      </nav>
      <LoadView state={state} retry={retry} what="danh sách bài nộp">
        {({ data, meta }) => (
          <>
            {data.length === 0 ? (
              <p className="mt-6">{done ? "Chưa chấm bài nào." : "Không có bài nào đang chờ."}</p>
            ) : (
              <List items={data} />
            )}
            <Pages query={query} page={meta.page} last={Math.ceil(meta.total / meta.pageSize)} />
          </>
        )}
      </LoadView>
    </>
  );
}

const COLUMNS = "md:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_5rem_9rem_8rem]";

function List({ items }: { items: GradingSummary[] }) {
  return (
    <ul className="tq-ds mt-4">
      <li aria-hidden="true" className={`tq-dau-bang grid gap-x-6 max-md:hidden ${COLUMNS}`}>
        <span>Học sinh</span>
        <span>Dự án</span>
        <span>Điểm</span>
        <span>Nộp lúc</span>
        <span>Thao tác</span>
      </li>
      {items.map(({ id, student, activity, score, submittedAt: at }) => (
        <li key={id} className={`grid items-center gap-x-6 gap-y-1.5 ${COLUMNS}`}>
          <Link to={`/soan/cham/${id}`} className="tq-phu-dong justify-self-start wrap-anywhere">
            {student}
          </Link>
          <span className="wrap-anywhere">{activity.title}</span>
          <span>{score === null ? "" : `${score} điểm`}</span>
          <time dateTime={at} className="text-muc-nhat">
            {submittedAt(at)}
          </time>
          <RowActions>
            <RowLink to={`/soan/cham/${id}`} icon="grade" about={`${activity.title}, ${student}`}>
              {score === null ? "Chấm" : "Xem lại"}
            </RowLink>
          </RowActions>
        </li>
      ))}
    </ul>
  );
}
