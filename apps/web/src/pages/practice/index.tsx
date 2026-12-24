import { type ProblemListItem, topicSchema, type TriedProblem } from "@thayquyt/contracts";
import { Icon, VERDICTS } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link } from "react-router";
import { Empty } from "../../empty.tsx";
import { FilterForm, useFilters } from "../../filters.tsx";
import { DIFFICULTIES, options } from "../../lib/course-labels.ts";
import { judging } from "../../lib/judging.ts";
import { LANGUAGE_CODES, practice, TOPICS } from "../../lib/problems.ts";
import { useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { ListFrame } from "../../list-frame.tsx";
import { PageHead } from "../../page-head.tsx";
import { Paged } from "../../paged.tsx";
import { Choice } from "../../search-parts.tsx";
import { DifficultyMark } from "./difficulty.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { LanguageTag } from "./language-tag.tsx";
import { NextUp } from "./next-up.tsx";
import { TopicPath } from "./topic-path.tsx";

const FILTERS = ["topic", "language", "difficulty", "q", "page"];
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
  const topic = topicSchema.safeParse(params.get("topic")).data;

  return (
    <>
      <title>Luyện tập - ThayQuyt</title>
      <PageHead
        title="Luyện tập"
        lead="Chọn một bài, viết code, sửa tới khi đúng hết."
        actions={tried && <Mine tried={tried} />}
      />
      <div className="tq-luyen mt-5">
        <TopicPath current={topic} tried={tried} />
        <div className="min-w-0">
          {signedIn && !topic && <NextUp />}
          <ListFrame
            title={topic ? TOPICS[topic] : "Tất cả bài"}
            count={state.status === "ready" ? state.data.meta.total : undefined}
            tools={
              <FilterForm filters={filters} search="Tên bài" keep={topic && { topic }}>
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
            }
          >
            <LoadView state={state} retry={retry} what="danh sách bài">
              {({ data, meta }) => (
                <Paged meta={meta} unit="bài">
                  {data.length === 0 ? (
                    <Nothing
                      filtered={[...new URLSearchParams(query).keys()].some((k) => k !== "page")}
                    />
                  ) : (
                    <List problems={data} tried={tried} />
                  )}
                </Paged>
              )}
            </LoadView>
          </ListFrame>
        </div>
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
      className="flex flex-wrap items-center gap-x-5 gap-y-2 sm:justify-end"
    >
      <p className="font-semibold">
        Em đã giải {solved} bài{open > 0 && `, ${open} bài đang làm dở`}
      </p>
      <ActionLink icon="bolt" to="/bai-nop?scope=mine">
        Các bài em đã nộp
      </ActionLink>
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
      {problems.map(({ slug, title, difficulty, topics, languages, triers, solvers }) => (
        <li
          key={slug}
          className={`grid items-center gap-x-4 gap-y-2 ${
            tried
              ? "grid-cols-[36px_minmax(0,1fr)] md:grid-cols-[36px_minmax(0,1fr)_9.5rem_11rem] xl:grid-cols-[36px_minmax(0,1.5fr)_minmax(0,1fr)_9.5rem_12rem]"
              : "md:grid-cols-[minmax(0,1fr)_9.5rem_11rem] xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_9.5rem_12rem]"
          }`}
        >
          {tried && <Status of={status.get(slug)} />}
          <div className="min-w-0 xl:contents">
            <div className="min-w-0">
              <Link
                to={`/luyen-tap/${slug}`}
                className="tq-phu-dong inline-flex min-h-8 items-center text-lg wrap-anywhere"
              >
                {title}
              </Link>
              {topics.length > 0 && (
                <p className="text-sm text-muc-nhat">{topics.map((t) => TOPICS[t]).join(" · ")}</p>
              )}
            </div>
            <span className="flex flex-wrap gap-2 max-xl:mt-1">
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
