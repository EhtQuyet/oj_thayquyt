import type { ContestCell } from "@thayquyt/contracts";
import { MAX_BOARD_ROWS } from "@thayquyt/contracts";
import { Button, Icon } from "@thayquyt/ui";
import { type ReactNode, useCallback } from "react";
import { Link, useParams } from "react-router";
import { Lamp } from "../../lamp.tsx";
import { num } from "../../lib/class-labels.ts";
import { contests, letter, type LiveContest, SCORINGS, useFresh } from "../../lib/contests.ts";
import { hour, moment, period, span } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { ListFrame } from "../../list-frame.tsx";
import { LoadView } from "../../load-view.tsx";
import { NotHere } from "../../not-here.tsx";
import { BackLink } from "../../page-head.tsx";
import { Panel } from "../../panel.tsx";
import { RowActions, RowLink } from "../../row-actions.tsx";
import { TaskFailure, useTask } from "../../task.tsx";
import { useLeft, useServerNow } from "../attempt/clock.tsx";
import { examPhase } from "../classes/parts.tsx";
import { useSection } from "../teach/classes/parts.tsx";
import { CountTiles } from "./countdown.tsx";
import { Board, nameOf, Rank, scoreText, tieText } from "./board.tsx";

/** Bảng điểm và giờ thi tự mới theo nhịp này. */
const REFRESH_MS = 15_000;
/** Đợi thêm một nhịp để máy chủ chắc chắn đã qua mốc giờ. */
const SETTLE_MS = 1500;

export function ContestPage() {
  const { id = "" } = useParams();
  const load = useCallback(() => contests.get(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="contest">
      {(contest) =>
        contest ? (
          <View key={contest.id} initial={contest} />
        ) : (
          <NotHere title="Không có contest này">
            Có thể contest chỉ mở cho lớp khác. <Link to="/contest">Xem các contest của em</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

const TABS = { bai: "Bài thi", "bang-diem": "Bảng điểm", "the-le": "Thể lệ" };

function View({ initial }: { initial: LiveContest }) {
  const load = useCallback(() => contests.get(initial.id), [initial.id]);
  const now = useServerNow(initial.skew);
  // Đọc lại cả lúc đang chờ, vì người mở có thể đổi giờ.
  const past = examPhase(initial, Date.parse(initial.serverNow)) === "over";
  const { value: contest, setValue, refresh } = useFresh(initial, load, past ? null : REFRESH_MS);
  const phase = examPhase(contest, now);
  // Chưa ghi tên thì chưa thấy đề: đọc thể lệ trước.
  const outside = phase === "open" && !contest.joined;
  const { here, tabs } = useSection(TABS, phase === "soon" || outside ? "the-le" : "bai", {
    hidden: phase === "soon" ? ["bai", "bang-diem"] : outside ? ["bai"] : [],
  });
  const settle = () => void setTimeout(() => void refresh(), SETTLE_MS);
  const running = phase === "open";
  return (
    <>
      <title>{`${contest.title} - ThayQuyt`}</title>
      <div className="mt-5">
        <BackLink to="/contest" label="Các contest" />
      </div>
      <Hero contest={contest} phase={phase} onEnd={settle}>
        <Standing contest={contest} phase={phase} onChange={setValue} />
      </Hero>
      {phase === "soon" ? (
        <div className="tq-hai-cot">
          <div className="*:mt-0">
            <Rules contest={contest} />
            {contest.rows.length > 0 && <BoardTab contest={contest} running={false} />}
          </div>
          <aside>
            <Facts contest={contest} />
          </aside>
        </div>
      ) : (
        <>
          <div className="tq-khung mt-4 px-4 *:mt-0 *:border-t-0 sm:px-5">{tabs}</div>
          {here === "bang-diem" ? (
            <BoardTab contest={contest} running={running} />
          ) : (
            <div className="tq-hai-cot mt-4">
              <div>
                {here === "the-le" ? (
                  <Rules contest={contest} />
                ) : (
                  <Problems contest={contest} running={running} />
                )}
              </div>
              <aside>
                <Leaders contest={contest} />
                <Facts contest={contest} />
              </aside>
            </div>
          )}
        </>
      )}
    </>
  );
}

/** Đầu trang của mọi lúc: tên, giờ thi, em đang đứng ở đâu; đồng hồ bên phải. */
function Hero({
  contest,
  phase,
  onEnd,
  children,
}: {
  contest: LiveContest;
  phase: string;
  onEnd: () => void;
  children: ReactNode;
}) {
  const { title, startsAt, endsAt, problemCount, scoring, participantCount } = contest;
  return (
    <section
      aria-labelledby="ten-contest"
      className="tq-khung tq-dem tq-cho-thi mt-2 items-center lg:grid-cols-[minmax(0,1fr)_auto]"
    >
      <div className="min-w-0">
        <h1 id="ten-contest" className="text-3xl wrap-anywhere">
          {title}
        </h1>
        <p className="mt-1">{period(startsAt, endsAt)}</p>
        <p className="text-muc-nhat">
          {problemCount} bài, {SCORINGS[scoring].name.toLowerCase()}, {participantCount} thí sinh.
        </p>
        <div className="mt-4">{children}</div>
      </div>
      {phase === "over" ? (
        <Lamp>Đã kết thúc</Lamp>
      ) : (
        // Đổi giai đoạn thì đếm lại từ đầu, để tới mốc mới lại báo một lần.
        <Counting
          key={phase}
          to={phase === "soon" ? startsAt : endsAt}
          skew={contest.skew}
          ending={phase === "open"}
          onEnd={onEnd}
        />
      )}
    </section>
  );
}

function Counting({
  to,
  skew,
  ending,
  onEnd,
}: {
  to: string;
  skew: number;
  ending: boolean;
  onEnd: () => void;
}) {
  const left = useLeft(to, skew, onEnd);
  return (
    <div className="w-full lg:w-md">
      <CountTiles left={left} ending={ending}>
        {ending
          ? left <= 0
            ? "Hết giờ"
            : "Còn"
          : left <= 0
            ? "Tới giờ rồi, đang mở đề"
            : "Bắt đầu sau"}
      </CountTiles>
    </div>
  );
}

/** Những điều cần biết trước khi thi, đọc lướt là thấy. */
function Facts({ contest }: { contest: LiveContest }) {
  const { startsAt, endsAt, scoring, audience } = contest;
  const facts = [
    ["Mở đề", moment(startsAt)],
    ["Hết giờ", moment(endsAt)],
    ["Thi trong", span(startsAt, endsAt)],
    ["Cách tính", SCORINGS[scoring].name],
    ["Dành cho", audience === "public" ? "Mọi người" : "Lớp được mời"],
    ["Ghi tên", contest.lateJoin ? "Tới khi hết giờ" : "Trước giờ bắt đầu"],
  ];
  return (
    <Panel title="Thông tin">
      <dl className="tq-the-tin">
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

const TOP = 5;

/** Mấy bạn đầu bảng, để theo dõi mà không phải rời trang đề. */
function Leaders({ contest: { rows, scoring } }: { contest: LiveContest }) {
  if (rows.length === 0) return null;
  return (
    <Panel title="Đầu bảng" more={{ to: "?muc=bang-diem", label: "Xem cả bảng" }}>
      <ol>
        {rows.slice(0, TOP).map((row) => (
          <li key={row.seat} className="flex items-center gap-3">
            <Rank row={row} />
            <span className={`min-w-0 flex-1 wrap-anywhere ${row.me ? "font-semibold" : ""}`}>
              {nameOf(row)}
            </span>
            <span className="font-semibold whitespace-nowrap tabular-nums">
              {scoreText(scoring, row.score)}
            </span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

/** Em đang đứng ở đâu, và việc cần làm tiếp nếu chưa ghi tên. */
function Standing({
  contest,
  phase,
  onChange,
}: {
  contest: LiveContest;
  phase: string;
  onChange: (contest: LiveContest) => void;
}) {
  const { busy, failure, run } = useTask();
  const { id, joined, mine, scoring, participantCount } = contest;
  if (!joined) {
    if (phase === "over") {
      return <p>Em không tham gia contest này. Đề và bảng điểm vẫn xem được.</p>;
    }
    if (phase === "open" && !contest.lateJoin) {
      return (
        <p>
          Contest này chỉ nhận ghi tên trước giờ bắt đầu. Đề mở cho mọi bạn xem sau khi hết giờ.
        </p>
      );
    }
    return (
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Button
          disabled={busy}
          onClick={() => void run(async () => onChange(await contests.join(id)))}
        >
          {busy ? "Đang ghi tên" : phase === "open" ? "Ghi tên và vào thi" : "Ghi tên tham gia"}
        </Button>
        <p className="min-w-0 flex-1 basis-60">
          {phase === "open"
            ? `Đề có ${contest.problemCount} bài, ghi tên xong là thấy.`
            : "Tới giờ thì đề hiện ở ngay trang này."}
        </p>
        <TaskFailure failure={failure} />
      </div>
    );
  }
  if (!mine) {
    return (
      <p className="flex items-start gap-2.5">
        <span className="mt-0.5 text-la">
          <Icon name="check" />
        </span>
        <span>
          <strong>Em đã ghi tên.</strong> Tới giờ thì đề hiện ở ngay trang này, không cần tải lại.
        </span>
      </p>
    );
  }
  const tie = mine.score > 0 ? tieText(scoring, mine.penalty) : "";
  return (
    <dl className="tq-khung tq-o-nho max-w-xl max-sm:[&>div]:basis-20 max-sm:[&>div]:px-3">
      <div>
        <dt>Kết quả của em</dt>
        <dd>{scoreText(scoring, mine.score)}</dd>
      </div>
      <div>
        <dt>{scoring === "icpc" ? "Thời gian phạt" : "Đạt được sau"}</dt>
        <dd>{tie || "Chưa có"}</dd>
      </div>
      <div>
        <dt>Hạng</dt>
        <dd>
          {mine.rank} trên {participantCount}
        </dd>
      </div>
    </dl>
  );
}

function lampOf(cell: ContestCell | undefined) {
  if (cell?.judging) return { den: "vang" as const, text: "Đang chấm" };
  if (!cell || cell.attempts === 0) return { den: undefined, text: "Chưa nộp" };
  if (cell.solved) return { den: "xanh" as const, text: "Đã giải đúng" };
  return { den: "do" as const, text: "Chưa đúng hết" };
}

function Problems({ contest, running }: { contest: LiveContest; running: boolean }) {
  const { problems, mine, scoring, id, rows } = contest;
  if (!problems) {
    return <p>Đang lấy đề, đợi một chút.</p>;
  }
  return (
    <ol className="tq-ds">
      {problems.map((p, i) => {
        const cell = mine?.cells[i];
        const lamp = lampOf(cell);
        const tried = cell && cell.attempts > 0;
        const solvers = rows.filter((r) => r.cells[i]?.solved).length;
        const to = `/luyen-tap/${p.slug}${running ? `?contest=${id}` : ""}`;
        return (
          <li
            key={p.id}
            className="grid items-center gap-x-6 gap-y-2 sm:grid-cols-[minmax(0,1fr)_9rem_8rem]"
          >
            <div className="flex min-w-0 items-center gap-4">
              <span aria-hidden="true" className="tq-chu-bai" data-dung={cell?.solved || undefined}>
                {letter(i)}
              </span>
              <div className="min-w-0">
                <Link to={to} className="tq-phu-dong text-lg font-semibold wrap-anywhere">
                  <span className="sr-only">{letter(i)}. </span>
                  {p.title}
                </Link>
                <p className="text-sm text-muc-nhat">
                  {[
                    scoring === "ioi" &&
                      (tried ? `${num(cell.earned)} trên ${p.points} điểm` : `${p.points} điểm`),
                    tried && `em nộp ${cell.attempts} lần`,
                    solvers > 0 && `${solvers} bạn giải đúng`,
                  ]
                    .filter(Boolean)
                    .join(", ") || "Chưa ai giải đúng"}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 sm:contents">
              {mine ? <Lamp den={lamp.den}>{lamp.text}</Lamp> : <span className="max-sm:hidden" />}
              <RowActions>
                <RowLink to={to} icon="code" about={p.title}>
                  {running ? "Làm bài" : "Luyện lại"}
                </RowLink>
              </RowActions>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function BoardTab({ contest, running }: { contest: LiveContest; running: boolean }) {
  const { rows, participantCount, scoring, problems, serverNow, mine } = contest;
  if (rows.length === 0)
    return <p className="mt-5">Chưa có thí sinh nào. Ghi tên là có tên ở đây.</p>;
  const judging = rows.some((r) => r.cells.some((c) => c.judging));
  const outside = mine && !rows.some((r) => r.me);
  return (
    <ListFrame
      title="Bảng điểm"
      tools={
        running && (
          <span className="text-sm text-muc-nhat">Tự cập nhật, mới nhất lúc {hour(serverNow)}</span>
        )
      }
    >
      <Board rows={outside ? [...rows, mine] : rows} scoring={scoring} problems={problems} />
      <p className="text-sm text-muc-nhat">
        {judging && "Còn bài đang chấm nên thứ hạng có thể đổi. "}
        {participantCount > MAX_BOARD_ROWS && `Chỉ hiện ${MAX_BOARD_ROWS} hạng đầu. `}
        Bạn nào ẩn mình trong hồ sơ thì chỉ hiện số báo danh.
      </p>
    </ListFrame>
  );
}

function Rules({ contest }: { contest: LiveContest }) {
  const { scoring, instructions } = contest;
  return (
    <div className="tq-khung p-5 sm:p-6">
      {instructions && (
        <section className="mb-6 border-b border-ke pb-6">
          <h2 className="text-xl">Lời dặn</h2>
          <p className="tq-doc mt-2 max-w-prose whitespace-pre-line wrap-anywhere">
            {instructions}
          </p>
        </section>
      )}
      <h2 className="text-xl">Thể lệ: {SCORINGS[scoring].name.toLowerCase()}</h2>
      <ul className="mt-3 grid max-w-prose list-disc gap-1.5 pl-5">
        {SCORINGS[scoring].rules.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
        <li>Nộp xong biết kết quả ngay, còn thời gian thì nộp lại được.</li>
        <li>Trong giờ thi, bot hỏi đáp và lời giải tạm đóng với thí sinh.</li>
      </ul>
    </div>
  );
}
