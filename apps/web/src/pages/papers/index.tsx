import type { PaperSummary, RunningTrial } from "@thayquyt/contracts";
import { ActionIcon, Art, SelectField } from "@thayquyt/ui";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { duration, options } from "../../lib/course-labels.ts";
import { kindsIn, PAPER_KINDS, papers, skewOf, yearsIn } from "../../lib/papers.ts";
import { useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
import { ListFrame, useQuickFind } from "../../list-frame.tsx";
import { LoadView } from "../../load-view.tsx";
import { PageHead } from "../../page-head.tsx";
import { PrimaryLink } from "../../primary-link.tsx";
import { RowActions, RowLink } from "../../row-actions.tsx";
import { Clock } from "../attempt/clock.tsx";

export function PapersPage() {
  const session = useSession();
  // Chờ biết ai đang ngồi máy rồi mới hỏi, để tiến độ không hiện trống rồi mới đầy.
  if (session.status === "loading") return null;
  return <Loaded key={session.status} />;
}

function Loaded() {
  const { state, retry } = useLoad(papers.list);
  const items = state.status === "ready" ? state.data.items : [];
  return (
    <>
      <title>Đề thi - ThayQuyt</title>
      <PageHead
        icon="paper"
        title="Đề thi"
        lead="Giải từng bài trong đề, hoặc bấm giờ thi thử cả đề như lúc thi thật."
        actions={items.some((p) => p.mine) && <Mine items={items} />}
      />
      <LoadView state={state} retry={retry} what="danh sách đề">
        {({ items: all, running, serverNow }) => (
          <>
            {running && <Running trial={running} serverNow={serverNow} onEnd={retry} />}
            {all.length === 0 ? <Nothing /> : <List items={all} />}
          </>
        )}
      </LoadView>
    </>
  );
}

function Nothing() {
  return (
    <div className="tq-khung mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 p-6">
      <Art name="books" size={96} />
      <p className="min-w-0 flex-1 basis-56 text-lg">
        Chưa có đề nào. Thầy cô đang gom những đề đầu tiên.{" "}
        <Link to="/tin-hoc/luyen-tap">Luyện từng bài trong lúc chờ</Link>
      </p>
    </div>
  );
}

const done = ({ mine, problemCount }: PaperSummary) =>
  mine !== null && problemCount > 0 && mine.solved >= problemCount;

function Mine({ items }: { items: PaperSummary[] }) {
  const finished = items.filter(done).length;
  return (
    <div className="min-w-56 max-sm:w-full">
      <p className="text-sm font-semibold">
        Đã giải hết {finished} trên {items.length} đề
      </p>
      <Bar part={finished / items.length} />
    </div>
  );
}

export function Bar({ part }: { part: number }) {
  return (
    <span aria-hidden="true" className="tq-ti-le mt-1.5">
      <span style={{ width: `${Math.min(100, part * 100)}%` }} />
    </span>
  );
}

/** Lượt thi thử còn giờ: việc cần làm ngay, đứng trên mọi thứ. */
export function Running({
  trial,
  serverNow,
  onEnd,
}: {
  trial: RunningTrial;
  serverNow: string;
  onEnd: () => void;
}) {
  const [skew] = useState(() => skewOf(serverNow));
  return (
    <section
      aria-label="Đang thi thử"
      className="tq-khung mt-5 flex flex-wrap items-center gap-x-8 gap-y-3 p-4 sm:px-5"
    >
      <p className="min-w-0 flex-1 basis-60">
        Em đang thi thử <strong className="wrap-anywhere">{trial.title}</strong>
      </p>
      <Clock deadlineAt={trial.deadlineAt} skew={skew} onEnd={onEnd} />
      <PrimaryLink to={`/tin-hoc/thi-thu/${trial.id}`}>Vào thi tiếp</PrimaryLink>
    </section>
  );
}

const COLUMNS =
  "md:grid-cols-[minmax(0,1fr)_9rem_9rem] xl:grid-cols-[minmax(0,1fr)_4rem_8rem_8rem_11rem_9rem]";
const KIND = "loai";
const YEAR = "nam";
const LEFT = "con-lai";

function List({ items }: { items: PaperSummary[] }) {
  const { found, box } = useQuickFind(items);
  const [params, setParams] = useSearchParams();
  const kind = kindsIn(items).find((k) => k === params.get(KIND));
  const year = params.get(YEAR);
  const onlyLeft = params.has(LEFT);
  const signedIn = items.some((p) => p.mine);
  const set = (name: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    return next;
  };
  const shown = found.filter(
    (p) =>
      (!kind || p.kind === kind) && (!year || String(p.year) === year) && (!onlyLeft || !done(p)),
  );
  const tab = (value: string | null, label: string, count: number) => (
    <Link
      key={label}
      to={`?${set(KIND, value)}`}
      replace
      preventScrollReset
      className="tq-muc-loc"
      aria-current={(kind ?? null) === value ? "true" : undefined}
    >
      {label}
      <span className="tq-so-muc">{count}</span>
    </Link>
  );
  return (
    <ListFrame
      tabs={
        <nav aria-label="Loại đề" className="tq-loc-nhanh">
          {tab(null, "Tất cả", items.length)}
          {options(PAPER_KINDS)
            .filter(({ value }) => items.some((p) => p.kind === value))
            .map(({ value, label }) =>
              tab(value, label, items.filter((p) => p.kind === value).length),
            )}
        </nav>
      }
      tools={
        <>
          {signedIn && (
            <label className="flex min-h-11 cursor-pointer items-center gap-2 whitespace-nowrap">
              <input
                type="checkbox"
                className="size-4 accent-chinh"
                checked={onlyLeft}
                onChange={(e) =>
                  setParams(set(LEFT, e.target.checked ? "1" : null), { replace: true })
                }
              />
              Ẩn đề đã giải hết
            </label>
          )}
          <SelectField
            name={YEAR}
            label="Năm"
            hideLabel
            value={year ?? ""}
            onChange={(e) => setParams(set(YEAR, e.target.value), { replace: true })}
          >
            <option value="">Mọi năm</option>
            {yearsIn(items).map((y) => (
              <option key={y} value={y}>
                Năm {y}
              </option>
            ))}
          </SelectField>
          {box}
        </>
      }
    >
      {shown.length === 0 && (
        <p className="py-3">
          Không có đề nào khớp. <Link to="/tin-hoc/de-thi">Bỏ hết bộ lọc</Link>
        </p>
      )}
      <ul className="tq-ds" hidden={shown.length === 0}>
        <li aria-hidden="true" className={`tq-dau-bang grid gap-x-6 max-xl:hidden ${COLUMNS}`}>
          <span>Đề</span>
          <span>Năm</span>
          <span>Thời gian</span>
          <span>Đã thi thử</span>
          <span>{signedIn ? "Em đã giải" : "Số bài"}</span>
          <span>Thao tác</span>
        </li>
        {shown.map((p) => (
          <Row key={p.id} paper={p} />
        ))}
      </ul>
    </ListFrame>
  );
}

function Row({ paper }: { paper: PaperSummary }) {
  const { id, title, kind, year, place, durationMinutes, problemCount, playerCount, mine } = paper;
  const to = `/tin-hoc/de-thi/${id}`;
  return (
    <li className={`grid items-center gap-x-6 gap-y-2 ${COLUMNS}`}>
      <div className="min-w-0">
        <Link to={to} className="tq-phu-dong font-semibold wrap-anywhere">
          {title}
        </Link>
        <p className="text-sm text-muc-nhat">
          {PAPER_KINDS[kind]}
          {place && `, ${place}`}
          <span className="xl:hidden">
            , {year}, {duration(durationMinutes)}
          </span>
        </p>
      </div>
      <span className="tabular-nums max-xl:hidden">{year}</span>
      <span className="max-xl:hidden">{duration(durationMinutes)}</span>
      <span className="text-sm text-muc-nhat max-xl:hidden">
        {playerCount > 0 ? `${playerCount} bạn` : "Chưa ai"}
      </span>
      <div className="text-sm">
        {mine ? (
          <>
            <p className="flex items-center gap-1.5">
              {done(paper) && (
                <span className="text-la">
                  <ActionIcon name="check" />
                </span>
              )}
              {mine.solved} trên {problemCount} bài
            </p>
            <Bar part={mine.solved / Math.max(1, problemCount)} />
          </>
        ) : (
          `${problemCount} bài`
        )}
      </div>
      <RowActions>
        <RowLink to={to} icon="view" about={title}>
          Xem đề
        </RowLink>
      </RowActions>
    </li>
  );
}
