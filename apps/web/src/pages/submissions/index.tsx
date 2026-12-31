import {
  errorNotebookPath,
  type ListedSubmission,
  type SubmissionScope,
} from "@thayquyt/contracts";
import { VERDICTS } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link } from "react-router";
import { Empty } from "../../empty.tsx";
import { FilterForm, useFilters } from "../../filters.tsx";
import { options } from "../../lib/course-labels.ts";
import { judging, SOURCES } from "../../lib/judging.ts";
import { useSession } from "../../lib/session.ts";
import { isReviewer } from "../../lib/teaching.ts";
import { submittedAt } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { ListFrame, Total } from "../../list-frame.tsx";
import { PageHead } from "../../page-head.tsx";
import { RowActions, RowLink } from "../../row-actions.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { Paged } from "../../paged.tsx";
import { Choice } from "../../search-parts.tsx";
import { LanguageTag } from "../practice/language-tag.tsx";
import { numbers, VerdictLamp } from "../practice/results.tsx";

const FILTERS = ["scope", "q", "verdict", "source", "student", "problem", "page"];
const KINDS = Object.entries(VERDICTS)
  .filter(([value]) => value !== "PENDING")
  .map(([value, { label, short }]) => ({ value, label: short ? `${short}: ${label}` : label }));

const pick = (params: URLSearchParams, names: string[]) =>
  Object.fromEntries(
    names.flatMap((name) => {
      const value = params.get(name);
      return value ? [[name, value]] : [];
    }),
  );

export function SubmissionsPage() {
  const session = useSession();
  const roles = session.status === "user" ? session.user.roles : [];
  const staff = isReviewer(roles);
  const isAdmin = roles.includes("admin");
  const filters = useFilters(FILTERS);
  const { params, query } = filters;
  const load = useCallback(() => judging.list(new URLSearchParams(query)), [query]);
  const { state, retry } = useLoad(load);

  const scope = params.get("scope") ?? "all";
  const tabs: [SubmissionScope, string][] = [
    ["all", "Tất cả"],
    // Quản trị viên mở được mọi bài nên mục này sẽ trùng với "Tất cả".
    ...(staff && !isAdmin
      ? ([["review", "Bài tôi được chấm"]] as [SubmissionScope, string][])
      : []),
    ["mine", staff ? "Của tôi" : "Của em"],
  ];
  // Mở từ trang khác tới thì đang xem riêng một em hoặc một bài, giữ nguyên khi lọc tiếp.
  const only = pick(params, ["student", "problem"]);
  const everything = scope === "all" ? "/tin-hoc/bai-nop" : `/tin-hoc/bai-nop?scope=${scope}`;
  return (
    <>
      <title>Bài nộp - ThayQuyt</title>
      <PageHead
        icon="bolt"
        title="Bài nộp"
        actions={
          <ActionLink icon="notebook" to={errorNotebookPath}>
            Sổ tay lỗi sai
          </ActionLink>
        }
        lead={
          Object.keys(only).length > 0 ? (
            <>
              Đang xem riêng {only.student ? "một học sinh" : "một bài"}
              {only.student && only.problem && " ở một bài"}.{" "}
              <Link to={everything}>Xem tất cả</Link>
            </>
          ) : isAdmin ? (
            "Mọi bài nộp trên trang, mới nhất ở trên."
          ) : staff ? (
            "Bạn mở được code của lớp mình dạy và của đề mình ra."
          ) : (
            "Kết quả thì ai cũng thấy, còn code thì em chỉ mở được bài của em."
          )
        }
      />
      <ListFrame
        tabs={
          <nav aria-label="Bài của ai" className="tq-loc-nhanh">
            {tabs.map(([value, label]) => (
              <Link
                key={value}
                to={`?${new URLSearchParams({ ...(value !== "all" && { scope: value }), ...only })}`}
                aria-current={scope === value ? "true" : undefined}
                className="tq-muc-loc"
              >
                {label}
                {scope === value && <Total of={state} />}
              </Link>
            ))}
          </nav>
        }
        tools={
          <FilterForm
            filters={filters}
            search={staff ? "Tên học sinh hoặc tên bài" : "Tên bài hoặc biệt danh"}
            keep={{ ...pick(params, ["scope"]), ...only }}
          >
            <Choice name="verdict" label="Kết quả" value={params.get("verdict")} items={KINDS} />
            <Choice
              name="source"
              label="Nộp ở đâu"
              value={params.get("source")}
              items={options(SOURCES)}
            />
          </FilterForm>
        }
      >
        <LoadView state={state} retry={retry} what="danh sách bài nộp">
          {({ data, meta }) => (
            <Paged meta={meta} unit="bài nộp">
              {data.length === 0 ? (
                <Empty image={VERDICTS.PENDING.image}>
                  <p>
                    Không có bài nộp nào khớp.{" "}
                    {query ? (
                      <Link to="/tin-hoc/bai-nop">Bỏ hết bộ lọc</Link>
                    ) : (
                      <Link to="/tin-hoc/luyen-tap">Chọn một bài để làm</Link>
                    )}
                  </p>
                </Empty>
              ) : (
                <List items={data} you={staff ? "Bạn" : "Em"} />
              )}
            </Paged>
          )}
        </LoadView>
      </ListFrame>
    </>
  );
}

const COLUMNS =
  "lg:grid-cols-[11rem_minmax(0,1fr)_minmax(0,1.2fr)_13.5rem] xl:grid-cols-[11.5rem_minmax(0,1fr)_minmax(0,1.3fr)_5.5rem_7.5rem_8.5rem_13.5rem]";

function List({ items, you }: { items: ListedSubmission[]; you: string }) {
  return (
    <ul className="tq-ds">
      {/* Từng dòng đã tự nói đủ cho trình đọc màn hình. */}
      <li aria-hidden="true" className={`tq-dau-bang grid gap-x-5 max-lg:hidden ${COLUMNS}`}>
        <span>Kết quả</span>
        <span>Người nộp</span>
        <span>Bài</span>
        <span className="max-xl:hidden">Ngôn ngữ</span>
        <span className="max-xl:hidden">Chạy hết</span>
        <span className="max-xl:hidden">Nộp lúc</span>
        <span>Thao tác</span>
      </li>
      {items.map((s) => {
        const time = <time dateTime={s.submittedAt}>{submittedAt(s.submittedAt)}</time>;
        return (
          <li
            key={s.id}
            data-minh={s.mine || undefined}
            className={`grid grid-cols-1 items-center gap-x-5 gap-y-1.5 ${COLUMNS}`}
          >
            <span className="max-lg:order-2">
              <VerdictLamp verdict={s.verdict} score={s.score} pending="Đang chờ" />
            </span>
            <span className="min-w-0 wrap-anywhere">
              {s.mine ? (
                <b className="font-semibold">{you}</b>
              ) : (
                (s.student.name ?? <span className="text-muc-nhat">Bạn ẩn danh</span>)
              )}
              <span className="block text-sm text-muc-nhat xl:hidden">{time}</span>
            </span>
            <span className="min-w-0">
              {s.canView ? (
                <Link to={`/tin-hoc/bai-nop/${s.id}`} className="tq-phu-dong wrap-anywhere">
                  {s.problem.title}
                </Link>
              ) : (
                <span className="font-semibold wrap-anywhere">{s.problem.title}</span>
              )}
              <span className="block text-sm text-muc-nhat wrap-anywhere">
                {SOURCES[s.source]}
                {s.classroom && `, ${s.classroom}`}
              </span>
            </span>
            <span className="max-xl:hidden">
              <LanguageTag code={s.languageCode} />
            </span>
            <span className="text-sm text-muc-nhat tabular-nums max-xl:hidden">
              {numbers(s.executionTimeMs, s.memoryKb).join(", ")}
            </span>
            <span className="text-sm text-muc-nhat max-xl:hidden">{time}</span>
            <span className="max-lg:order-3">
              <RowActions>
                {s.problemOpen && (
                  <RowLink
                    to={`/tin-hoc/luyen-tap/${encodeURIComponent(s.problem.slug)}`}
                    icon="code"
                    about={s.problem.title}
                  >
                    Mở đề
                  </RowLink>
                )}
                {s.canView && (
                  <RowLink to={`/tin-hoc/bai-nop/${s.id}`} icon="code" about={s.problem.title}>
                    Xem code
                  </RowLink>
                )}
              </RowActions>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
