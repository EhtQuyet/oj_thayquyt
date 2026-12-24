import type { ReviewSummary, SubmissionSource } from "@thayquyt/contracts";
import { VERDICTS } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link } from "react-router";
import { FilterForm, useFilters } from "../../../filters.tsx";
import { options } from "../../../lib/course-labels.ts";
import { reviewing } from "../../../lib/judging.ts";
import { useSession } from "../../../lib/session.ts";
import { submittedAt } from "../../../lib/time.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { LoadView } from "../../../load-view.tsx";
import { DeskHead } from "../../../page-head.tsx";
import { Choice, Pages } from "../../../search-parts.tsx";
import { LanguageTag } from "../../practice/language-tag.tsx";
import { numbers, VerdictLamp } from "../../practice/results.tsx";

const FILTERS = ["q", "verdict", "source", "student", "problem", "page"];
export const SOURCES: Record<SubmissionSource, string> = {
  practice: "Luyện tập",
  assignment: "Bài giao",
  exam: "Kỳ thi",
};
const KINDS = Object.entries(VERDICTS)
  .filter(([value]) => value !== "PENDING")
  .map(([value, { label, short }]) => ({ value, label: short ? `${short}: ${label}` : label }));

export function ReviewListPage() {
  const session = useSession();
  const isAdmin = session.status === "user" && session.user.roles.includes("admin");
  const filters = useFilters(FILTERS);
  const { params, query } = filters;
  const load = useCallback(() => reviewing.list(new URLSearchParams(query)), [query]);
  const { state, retry } = useLoad(load);
  // Mở từ trang khác tới thì đang xem riêng một em hoặc một bài, giữ nguyên khi lọc tiếp.
  const keep = Object.fromEntries(
    ["student", "problem"].flatMap((name) => {
      const value = params.get(name);
      return value ? [[name, value]] : [];
    }),
  );
  return (
    <>
      <title>Bài nộp code - ThayQuyt</title>
      <DeskHead
        icon="bolt"
        title="Bài nộp code"
        lead={
          Object.keys(keep).length > 0 ? (
            <>
              Đang xem riêng {keep.student ? "một học sinh" : "một bài"}
              {keep.student && keep.problem && " ở một bài"}.{" "}
              <Link to="/soan/bai-nop">Xem tất cả</Link>
            </>
          ) : (
            `${isAdmin ? "Mọi bài nộp trên trang." : "Bài của lớp bạn dạy và bài học sinh luyện từ đề bạn ra."} Mới nhất ở trên.`
          )
        }
      />
      <div className="mt-5">
        <FilterForm filters={filters} search="Tên học sinh hoặc tên bài" keep={keep}>
          <Choice name="verdict" label="Kết quả" value={params.get("verdict")} items={KINDS} />
          <Choice
            name="source"
            label="Nộp ở đâu"
            value={params.get("source")}
            items={options(SOURCES)}
          />
        </FilterForm>
      </div>
      <LoadView state={state} retry={retry} what="danh sách bài nộp">
        {({ data, meta }) => (
          <>
            <p role="status" className="mt-5 mb-3 text-muc-nhat">
              {meta.total.toLocaleString("vi-VN")} bài nộp
            </p>
            {data.length === 0 ? (
              <p>
                Không có bài nộp nào khớp. {query && <Link to="/soan/bai-nop">Bỏ hết bộ lọc</Link>}
              </p>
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

const COLUMNS =
  "md:grid-cols-[11.5rem_minmax(0,1fr)_minmax(0,1.3fr)_7rem] 2xl:grid-cols-[11.5rem_minmax(0,1fr)_minmax(0,1.3fr)_6rem_9rem_9rem]";

function List({ items }: { items: ReviewSummary[] }) {
  return (
    <ul className="tq-ds">
      <li aria-hidden="true" className={`tq-dau-bang grid gap-x-5 max-md:hidden ${COLUMNS}`}>
        <span>Kết quả</span>
        <span>Học sinh</span>
        <span>Bài</span>
        <span className="max-2xl:hidden">Ngôn ngữ</span>
        <span className="max-2xl:hidden">Chạy hết</span>
        <span className="text-right">Nộp lúc</span>
      </li>
      {items.map((s) => (
        <li
          key={s.id}
          className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-1.5 ${COLUMNS}`}
        >
          <span className="max-md:order-2">
            <VerdictLamp verdict={s.verdict} score={s.score} pending="Đang chờ" />
          </span>
          <Link
            to={`/soan/bai-nop/${s.id}`}
            className="tq-phu-dong wrap-anywhere max-md:order-1 max-md:col-span-2"
          >
            {s.student.displayName}
          </Link>
          <span className="min-w-0 max-md:order-1 max-md:col-span-2">
            <span className="block wrap-anywhere">{s.problem.title}</span>
            <span className="block text-sm text-muc-nhat wrap-anywhere">
              {SOURCES[s.source]}
              {s.classroom && `, ${s.classroom}`}
            </span>
          </span>
          <span className="max-2xl:hidden">
            <LanguageTag code={s.languageCode} />
          </span>
          <span className="text-sm text-muc-nhat tabular-nums max-2xl:hidden">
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
