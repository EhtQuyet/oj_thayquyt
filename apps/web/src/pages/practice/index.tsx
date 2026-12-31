import {
  type LanguageCode,
  type ProblemListItem,
  topicSchema,
  type TriedProblem,
} from "@thayquyt/contracts";
import { VERDICTS } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link } from "react-router";
import { Empty } from "../../empty.tsx";
import { FilterForm, useFilters } from "../../filters.tsx";
import { DIFFICULTIES, options } from "../../lib/course-labels.ts";
import { judging, useJudgeOnline } from "../../lib/judging.ts";
import { LANGUAGE_CODES, practice, TOPICS } from "../../lib/problems.ts";
import { useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { ListFrame } from "../../list-frame.tsx";
import { PageHead } from "../../page-head.tsx";
import { Paged } from "../../paged.tsx";
import { Choice } from "../../search-parts.tsx";
import { Ring } from "../../ring.tsx";
import { DifficultyMark } from "./difficulty.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { NextUp } from "./next-up.tsx";
import { TopicPath, useTopicPath } from "./topic-path.tsx";

const FILTERS = ["topic", "language", "difficulty", "q", "page"];
const nothing = () => Promise.resolve(null);

export function PracticePage() {
  const online = useJudgeOnline();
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

  const keep: Record<string, string> = {};
  const difficulty = params.get("difficulty");
  if (topic) keep.topic = topic;
  if (difficulty) keep.difficulty = difficulty;
  const { state: whole } = useLoad(practice.total);
  const total = whole.status === "ready" ? whole.data : null;
  const path = useTopicPath();

  return (
    <>
      <title>Luyện tập - ThayQuyt</title>
      <PageHead
        icon="code"
        title="Luyện tập"
        lead={
          <>
            Chọn một bài, viết code hoặc ghép khối Scratch, sửa tới khi đúng hết. Muốn luyện cả đề
            thì sang <Link to="/tin-hoc/de-thi">Đề thi</Link>, muốn ôn lý thuyết thì làm{" "}
            <Link to="/tin-hoc/trac-nghiem">Trắc nghiệm</Link>.
          </>
        }
        actions={tried && total !== null && <Mine tried={tried} total={total} />}
      />
      <div role="status">
        {online === false && (
          <p className="tq-khung mt-4 px-4 py-3">
            <strong>Máy chấm đang nghỉ.</strong> Em vẫn có thể làm và nộp bài. Chạy thử sẽ mở lại
            khi máy chấm hoạt động.
          </p>
        )}
      </div>
      <div className="tq-luyen mt-5" data-thu={!path.open || undefined}>
        <TopicPath current={topic} tried={tried} total={total} {...path} />
        <div className="grid min-w-0 gap-4">
          {signedIn && !topic && <NextUp />}
          <ListFrame
            title={topic ? TOPICS[topic] : "Tất cả bài"}
            count={state.status === "ready" ? state.data.meta.total : undefined}
            tabs={<Levels query={query} />}
            tools={
              <FilterForm filters={filters} search="Tên bài" keep={keep}>
                <Choice
                  name="language"
                  label="Ngôn ngữ"
                  value={params.get("language")}
                  items={options(LANGUAGE_CODES)}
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

/** Lọc theo độ khó, bấm là lọc ngay và giữ các bộ lọc khác. */
function Levels({ query }: { query: string }) {
  const now = new URLSearchParams(query).get("difficulty");
  const to = (value: string | null) => {
    const next = new URLSearchParams(query);
    next.delete("page");
    next.delete("difficulty");
    if (value) next.set("difficulty", value);
    return `?${next}`;
  };
  return (
    <nav aria-label="Độ khó" className="tq-loc-nhanh">
      {[{ value: null, label: "Mọi độ khó" }, ...options(DIFFICULTIES)].map(({ value, label }) => (
        <Link
          key={label}
          to={to(value)}
          className="tq-muc-loc"
          aria-current={now === value ? "true" : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

function Mine({ tried, total }: { tried: TriedProblem[]; total: number }) {
  const solved = tried.filter((p) => p.solved).length;
  const open = tried.length - solved;
  return (
    <section
      aria-label="Bài của em"
      className="flex flex-wrap items-center gap-x-6 gap-y-3 max-sm:w-full"
    >
      <div className="min-w-56 flex-1">
        <p className="flex justify-between gap-4 text-sm">
          <span className="font-semibold">
            Đã giải {solved} trên {total} bài
          </span>
          {open > 0 && <span className="text-muc-nhat">{open} bài đang dở</span>}
        </p>
        <span aria-hidden="true" className="tq-ti-le mt-1.5">
          <span style={{ width: `${Math.min(100, (solved / Math.max(1, total)) * 100)}%` }} />
        </span>
      </div>
      <ActionLink icon="bolt" to="/tin-hoc/bai-nop?scope=mine">
        Bài em đã nộp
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
  const mine = new Map(tried?.map((p) => [p.slug, p]));
  return (
    <ul className="tq-ds tq-ds-bai" data-em={tried ? "" : undefined}>
      <li aria-hidden="true" className="tq-dau-bang max-md:hidden">
        {tried && <span />}
        <span>Tên bài</span>
        <span className="max-xl:hidden">Chủ đề</span>
        <span>Độ khó</span>
        <span className="text-right">Tỉ lệ giải được</span>
      </li>
      {problems.map(({ slug, title, difficulty, topics, languages, triers, solvers }) => {
        const names = topics.map((t) => TOPICS[t]).join(", ");
        const of = mine.get(slug);
        return (
          <li key={slug}>
            {tried && <Status of={of} />}
            <div className="min-w-0">
              <Link to={`/tin-hoc/luyen-tap/${slug}`} className="tq-phu-dong wrap-anywhere">
                {title}
              </Link>
              {/* Hầu hết bài nhận C++ và Python, nên chỉ nhắc khi bài kén ngôn ngữ hoặc nhận Scratch. */}
              {note(languages) && (
                <span className="ml-3 text-sm text-muc-nhat">{note(languages)}</span>
              )}
              {of && !of.solved && (
                <span aria-hidden="true" className="ml-3 text-sm whitespace-nowrap text-quyt-toi">
                  {of.best === null ? "đang dở" : `${of.best} điểm`}
                </span>
              )}
              {names && <p className="text-sm text-muc-nhat max-md:hidden xl:hidden">{names}</p>}
            </div>
            <span className="text-sm text-muc-nhat max-xl:hidden">{names}</span>
            <DifficultyMark difficulty={difficulty} />
            <Solvers triers={triers} solvers={solvers} />
          </li>
        );
      })}
    </ul>
  );
}

function note(languages: LanguageCode[]) {
  const [only, ...others] = languages;
  if (only && others.length === 0) return `chỉ ${LANGUAGE_CODES[only]}`;
  return languages.includes("scratch3") ? "có Scratch" : "";
}

function Status({ of }: { of: TriedProblem | undefined }) {
  const text = !of
    ? "Em chưa làm"
    : of.solved
      ? "Em đã giải được"
      : `Em đang làm dở${of.best === null ? "" : `, điểm cao nhất ${of.best}`}`;
  return (
    <span title={text}>
      <Ring part={of && (of.solved ? 1 : Math.min(0.95, (of.best ?? 0) / 100))} />
      <span className="sr-only">{text}</span>
    </span>
  );
}

function Solvers({ triers, solvers }: { triers: number; solvers: number }) {
  if (triers === 0) return <span className="text-sm text-muc-nhat">Chưa ai thử</span>;
  return (
    <span className="tq-ti-le-giai">
      <b className="font-semibold text-muc">{Math.round((solvers / triers) * 100)}%</b>
      <span className="sr-only"> giải được, </span>
      <span>
        {solvers}/{triers} bạn
      </span>
    </span>
  );
}

function Nothing({ filtered }: { filtered: boolean }) {
  return (
    <Empty image={VERDICTS.WRONG_ANSWER.image}>
      {filtered ? (
        <p>
          Không có bài nào khớp. <Link to="/tin-hoc/luyen-tap">Bỏ hết bộ lọc</Link>
        </p>
      ) : (
        <p>Chưa có bài nào. Thầy cô đang soạn những bài đầu tiên.</p>
      )}
    </Empty>
  );
}
