import type { SubmissionSummary } from "@thayquyt/contracts";
import { VERDICTS } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link, useSearchParams } from "react-router";
import { Band } from "../../band.tsx";
import { judging } from "../../lib/judging.ts";
import { LANGUAGE_CODES } from "../../lib/problems.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { Pages } from "../../search-parts.tsx";
import { VerdictLamp } from "../practice/results.tsx";
import { submittedAt } from "../../lib/time.ts";

export function SubmissionsPage() {
  const [params] = useSearchParams();
  const problem = params.get("problem");
  const query = new URLSearchParams(
    ["problem", "page"].flatMap((name) => {
      const value = params.get(name);
      return value ? [[name, value]] : [];
    }),
  ).toString();
  const load = useCallback(() => judging.history(new URLSearchParams(query)), [query]);
  const { state, retry } = useLoad(load);

  return (
    <>
      <title>Bài đã nộp - ThayQuyt</title>
      <Band className="pt-10 pb-8">
        <h1 className="text-4xl sm:text-5xl">Bài đã nộp</h1>
        {problem && (
          <p className="mt-3">
            Đang xem riêng một bài.{" "}
            <Link to={`/luyen-tap/${encodeURIComponent(problem)}`}>Quay lại làm bài</Link> hoặc{" "}
            <Link to="/bai-nop">xem tất cả</Link>.
          </p>
        )}
      </Band>
      <LoadView state={state} retry={retry} what="các bài đã nộp">
        {({ data, meta }) => (
          <>
            <p role="status" className="mt-8 mb-3 text-muc-nhat">
              {meta.total} lần nộp
            </p>
            {data.length === 0 ? <Empty /> : <List submissions={data} />}
            <Pages query={query} page={meta.page} last={Math.ceil(meta.total / meta.pageSize)} />
          </>
        )}
      </LoadView>
    </>
  );
}

function List({ submissions }: { submissions: SubmissionSummary[] }) {
  return (
    <ul className="border-t-4 border-muc">
      {submissions.map(({ id, problem, verdict, score, languageCode, submittedAt: at }) => (
        <li
          key={id}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 border-b-3 border-ke py-2 sm:grid-cols-[minmax(0,1fr)_8rem_6rem_6rem_10rem]"
        >
          <Link
            to={`/bai-nop/${id}`}
            className="inline-flex min-h-11 items-center justify-self-start wrap-anywhere"
          >
            {problem.title}
          </Link>
          <VerdictLamp verdict={verdict} pending="Đang chờ" />
          <span className="max-sm:order-1 max-sm:text-right">
            {score === null ? "" : `${score} điểm`}
          </span>
          <span className="text-muc-nhat max-sm:hidden">{LANGUAGE_CODES[languageCode]}</span>
          <time dateTime={at} className="text-muc-nhat sm:text-right">
            {submittedAt(at)}
          </time>
        </li>
      ))}
    </ul>
  );
}

function Empty() {
  return (
    <div className="flex flex-wrap items-center gap-6 py-4">
      <img src={VERDICTS.PENDING.image} alt="" width="96" height="96" />
      <p>
        Chưa có lần nộp nào. <Link to="/luyen-tap">Chọn một bài để làm</Link>
      </p>
    </div>
  );
}
