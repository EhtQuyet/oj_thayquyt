import type { ProblemListItem, TriedProblem } from "@thayquyt/contracts";
import { Icon, VERDICTS } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link } from "react-router";
import { Empty } from "../../empty.tsx";
import { FilterForm, useFilters } from "../../filters.tsx";
import { DIFFICULTIES, options } from "../../lib/course-labels.ts";
import { judging } from "../../lib/judging.ts";
import { LANGUAGE_CODES, practice } from "../../lib/problems.ts";
import { useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { PageHead } from "../../page-head.tsx";
import { Choice, Pages } from "../../search-parts.tsx";
import { DifficultyMark } from "./difficulty.tsx";
import { LanguageTag } from "./language-tag.tsx";

const FILTERS = ["language", "difficulty", "q", "page"];
const nothing = () => Promise.resolve(null);

export function PracticePage() {
  const filters = useFilters(FILTERS);
  const { params, query } = filters;
  const load = useCallback(
    (signal: AbortSignal) => practice.list(new URLSearchParams(query), signal),
    [query],
  );
  const { state, retry } = useLoad(load);
  const signedIn = useSession().status === "user";
  const mine = useLoad(signedIn ? judging.tried : nothing).state;
  const tried = mine.status === "ready" ? mine.data : null;

  return (
    <>
      <title>Luyện tập - ThayQuyt</title>
      <PageHead title="Luyện tập" lead="Chọn một bài, viết code, bắt cho hết bọ." />
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="gap-5 max-lg:contents lg:sticky lg:grid lg:top-[calc(var(--dau)+1rem)] lg:order-last">
          <FilterForm filters={filters} search="Tên bài" side>
            <Choice
              name="language"
              label="Ngôn ngữ"
              value={params.get("language")}
              items={options(LANGUAGE_CODES)}
            />
            <Choice
              name="difficulty"
              label="Độ khó"
              value={params.get("difficulty")}
              items={options(DIFFICULTIES)}
            />
          </FilterForm>
          {tried && <Mine tried={tried} />}
        </div>
        <LoadView state={state} retry={retry} what="danh sách bài">
          {({ data, meta }) => (
            <div className="min-w-0">
              {data.length === 0 ? (
                <Nothing filtered={query !== ""} />
              ) : (
                <List problems={data} tried={tried} />
              )}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6">
                <p role="status" className="text-muc-nhat">
                  {meta.total} bài
                </p>
                <Pages
                  query={query}
                  page={meta.page}
                  last={Math.ceil(meta.total / meta.pageSize)}
                />
              </div>
            </div>
          )}
        </LoadView>
      </div>
    </>
  );
}

function Mine({ tried }: { tried: TriedProblem[] }) {
  const solved = tried.filter((p) => p.solved).length;
  const open = tried.length - solved;
  return (
    <section
      aria-label="Bài của em"
      className="tq-khung flex flex-wrap items-center gap-x-4 gap-y-2 p-4 max-lg:order-1"
    >
      <span className="tq-o-lam size-12" data-lam="xong">
        <Icon name="check" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-tieu text-lg font-bold">Em đã giải {solved} bài</p>
        {open > 0 && <p className="text-muc-nhat">{open} bài đang làm dở</p>}
        <Link to="/bai-nop?scope=mine" className="inline-flex min-h-11 items-center">
          Các bài em đã nộp
        </Link>
      </div>
    </section>
  );
}

function List({
  problems,
  tried,
}: {
  problems: ProblemListItem[];
  /** null khi chưa đăng nhập hoặc chưa tải xong: không đoán là em chưa làm. */
  tried: TriedProblem[] | null;
}) {
  const status = new Map(tried?.map((p) => [p.slug, p]));
  return (
    <ul className="tq-ds">
      {problems.map(({ slug, title, difficulty, languages, triers, solvers }) => (
        <li
          key={slug}
          className={`grid items-center gap-x-4 gap-y-2 ${
            tried
              ? "grid-cols-[36px_minmax(0,1fr)] md:grid-cols-[36px_minmax(0,1fr)_9.5rem_11rem]"
              : "md:grid-cols-[minmax(0,1fr)_9.5rem_11rem]"
          }`}
        >
          {tried && <Status of={status.get(slug)} />}
          <div className="min-w-0">
            <Link
              to={`/luyen-tap/${slug}`}
              className="tq-phu-dong inline-flex min-h-8 items-center text-lg wrap-anywhere"
            >
              {title}
            </Link>
            <span className="mt-1 flex flex-wrap gap-2">
              {languages.map((code) => (
                <LanguageTag key={code} code={code} />
              ))}
            </span>
          </div>
          {/* Trên điện thoại hai thông tin này đứng chung một hàng cho danh sách ngắn lại. */}
          <div
            className={`flex flex-wrap items-center gap-x-2 gap-y-1 md:contents ${tried ? "col-start-2" : ""}`}
          >
            <span>
              <DifficultyMark difficulty={difficulty} />
            </span>
            <Solvers triers={triers} solvers={solvers} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Status({ of }: { of: TriedProblem | undefined }) {
  if (!of) {
    return (
      <span className="tq-o-lam">
        <span className="sr-only">Em chưa làm</span>
      </span>
    );
  }
  if (of.solved) {
    return (
      <span className="tq-o-lam" data-lam="xong">
        <Icon name="check" />
        <span className="sr-only">Em đã giải được</span>
      </span>
    );
  }
  return (
    <span className="tq-o-lam" data-lam="thu" title="Em đang làm dở">
      <span className="sr-only">Em đang làm dở, điểm cao nhất </span>
      {of.best ?? "?"}
    </span>
  );
}

function Solvers({ triers, solvers }: { triers: number; solvers: number }) {
  if (triers === 0) return <span className="text-sm text-muc-nhat">Chưa ai thử</span>;
  return (
    <span className="text-sm">
      {solvers}/{triers} bạn giải được
      <span aria-hidden="true" className="tq-ti-le mt-1.5 max-md:hidden">
        <span style={{ width: `${Math.round((solvers / triers) * 100)}%` }} />
      </span>
    </span>
  );
}

function Nothing({ filtered }: { filtered: boolean }) {
  return (
    <Empty image={VERDICTS.WRONG_ANSWER.image}>
      {filtered ? (
        <p>
          Không có bài nào khớp. <Link to="/luyen-tap">Bỏ hết bộ lọc</Link>
        </p>
      ) : (
        <p>Chưa có bài nào. Thầy cô đang soạn những bài đầu tiên.</p>
      )}
    </Empty>
  );
}
