import type { GradingSummary } from "@thayquyt/contracts";
import { useCallback } from "react";
import { Link, useSearchParams } from "react-router";
import { Band } from "../../band.tsx";
import { grading } from "../../lib/scratch.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { Pages } from "../../search-parts.tsx";
import { submittedAt } from "../submissions/time.ts";
import { WorkshopNav } from "./workshop-nav.tsx";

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
      <Band className="pt-4 pb-10">
        <WorkshopNav />
        <h1 className="text-4xl sm:text-5xl">Chấm dự án</h1>
        <p className="mt-3 max-w-prose text-lg">
          {activity ? (
            <>
              Đang xem riêng một dự án. <Link to="/soan/cham">Xem tất cả</Link>
            </>
          ) : (
            "Dự án Scratch học sinh đã nộp. Ai nộp trước đứng trước."
          )}
        </p>
      </Band>
      <nav aria-label="Trạng thái" className="mt-8 flex flex-wrap gap-x-6 border-b-3 border-ke">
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

function List({ items }: { items: GradingSummary[] }) {
  return (
    <ul>
      {items.map(({ id, student, activity, score, submittedAt: at }) => (
        <li
          key={id}
          className="grid items-center gap-x-6 border-b-3 border-ke py-2 md:grid-cols-[14rem_minmax(0,1fr)_6rem_11rem]"
        >
          <Link
            to={`/soan/cham/${id}`}
            className="inline-flex min-h-11 items-center justify-self-start wrap-anywhere"
          >
            {student}
          </Link>
          <span className="wrap-anywhere">{activity.title}</span>
          <span>{score === null ? "" : `${score} điểm`}</span>
          <time dateTime={at} className="text-muc-nhat md:text-right">
            {submittedAt(at)}
          </time>
        </li>
      ))}
    </ul>
  );
}
