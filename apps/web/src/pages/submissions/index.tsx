import type { SubmissionSummary } from "@thayquyt/contracts";
import { VERDICTS } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link } from "react-router";
import { Empty } from "../../empty.tsx";
import { useFilters } from "../../filters.tsx";
import { judging } from "../../lib/judging.ts";
import { submittedAt } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { PageHead } from "../../page-head.tsx";
import { Pages } from "../../search-parts.tsx";
import { LanguageTag } from "../practice/language-tag.tsx";
import { numbers, VerdictLamp } from "../practice/results.tsx";

const FILTERS = ["problem", "page"];

export function SubmissionsPage() {
  const { params, query } = useFilters(FILTERS);
  const problem = params.get("problem");
  const load = useCallback(() => judging.history(new URLSearchParams(query)), [query]);
  const { state, retry } = useLoad(load);

  return (
    <>
      <title>Bài đã nộp - ThayQuyt</title>
      <PageHead
        title="Bài đã nộp"
        art="slip"
        lead={
          problem ? (
            <>
              Đang xem riêng một bài.{" "}
              <Link to={`/luyen-tap/${encodeURIComponent(problem)}`}>Quay lại làm bài</Link> hoặc{" "}
              <Link to="/bai-nop">xem tất cả</Link>.
            </>
          ) : (
            "Mọi lần nộp của em, lần mới nhất ở trên cùng."
          )
        }
      />
      <LoadView state={state} retry={retry} what="các bài đã nộp">
        {({ data, meta }) => (
          <div className="mt-5">
            {data.length === 0 ? <Nothing /> : <List submissions={data} />}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6">
              <p role="status" className="text-muc-nhat">
                {meta.total} lần nộp
              </p>
              <Pages query={query} page={meta.page} last={Math.ceil(meta.total / meta.pageSize)} />
            </div>
          </div>
        )}
      </LoadView>
    </>
  );
}

function List({ submissions }: { submissions: SubmissionSummary[] }) {
  return (
    <ul className="tq-ds">
      {submissions.map((s) => (
        <li
          key={s.id}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-1.5 md:grid-cols-[13.5rem_minmax(0,1fr)_auto_9rem_9rem]"
        >
          <span className="max-md:order-2 max-md:col-span-2">
            <VerdictLamp verdict={s.verdict} score={s.score} pending="Đang chờ" />
          </span>
          <Link
            to={`/bai-nop/${s.id}`}
            className="tq-phu-dong inline-flex min-h-11 items-center text-lg wrap-anywhere"
          >
            {s.problem.title}
          </Link>
          <LanguageTag code={s.languageCode} />
          <span className="text-sm text-muc-nhat tabular-nums max-md:order-3">
            {numbers(s.executionTimeMs, s.memoryKb).join(", ")}
          </span>
          <time
            dateTime={s.submittedAt}
            className="text-right text-sm text-muc-nhat max-md:order-3"
          >
            {submittedAt(s.submittedAt)}
          </time>
        </li>
      ))}
    </ul>
  );
}

function Nothing() {
  return (
    <Empty image={VERDICTS.PENDING.image}>
      <p>
        Chưa có lần nộp nào. <Link to="/luyen-tap">Chọn một bài để làm</Link>
      </p>
    </Empty>
  );
}
