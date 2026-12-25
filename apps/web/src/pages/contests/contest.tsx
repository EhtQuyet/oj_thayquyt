import type { ContestCell } from "@thayquyt/contracts";
import { MAX_BOARD_ROWS } from "@thayquyt/contracts";
import { Button, Icon } from "@thayquyt/ui";
import { type ReactNode, useCallback } from "react";
import { Link, useParams } from "react-router";
import { Lamp } from "../../lamp.tsx";
import { num } from "../../lib/class-labels.ts";
import { contests, letter, type LiveContest, SCORINGS, useFresh } from "../../lib/contests.ts";
import { duration } from "../../lib/course-labels.ts";
import { moment, period } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { ListFrame } from "../../list-frame.tsx";
import { LoadView } from "../../load-view.tsx";
import { NotHere } from "../../not-here.tsx";
import { PageHead } from "../../page-head.tsx";
import { Panel } from "../../panel.tsx";
import { RowActions, RowLink } from "../../row-actions.tsx";
import { TaskFailure, useTask } from "../../task.tsx";
import { Clock, useLeft, useServerNow } from "../attempt/clock.tsx";
import { examPhase } from "../classes/parts.tsx";
import { useSection } from "../teach/classes/parts.tsx";
import { CountTiles } from "./countdown.tsx";
import { Board, scoreText, tieText } from "./board.tsx";

/** Bảng điểm tự mới theo nhịp này khi contest đang chạy. */
const REFRESH_MS = 30_000;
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
  const phase = examPhase(initial, now);
  const {
    value: contest,
    setValue,
    refresh,
  } = useFresh(initial, load, phase === "open" ? REFRESH_MS : null);
  // Chưa ghi tên thì chưa thấy đề: đọc thể lệ trước.
  const outside = phase === "open" && !contest.joined;
  const { here, tabs } = useSection(TABS, phase === "soon" || outside ? "the-le" : "bai", {
    hidden: phase === "soon" ? ["bai", "bang-diem"] : outside ? ["bai"] : [],
  });
  const settle = () => void setTimeout(() => void refresh(), SETTLE_MS);
  const head = {
    title: contest.title,
    back: { to: "/contest", label: "Các contest" },
    lead: period(contest.startsAt, contest.endsAt),
  };
  if (phase === "soon") {
    return (
      <>
        <title>{`${contest.title} - ThayQuyt`}</title>
        <PageHead {...head} />
        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(19rem,1fr)]">
          <div className="grid min-w-0 gap-5">
            <Countdown contest={contest} onEnd={settle}>
              <Standing contest={contest} phase={phase} onChange={setValue} />
            </Countdown>
            <Rules contest={contest} />
          </div>
          <Facts contest={contest} />
        </div>
      </>
    );
  }
  return (
    <>
      <title>{`${contest.title} - ThayQuyt`}</title>
      <PageHead
        {...head}
        actions={
          phase === "over" ? (
            <Lamp>Đã kết thúc</Lamp>
          ) : (
            <Clock deadlineAt={contest.endsAt} skew={contest.skew} onEnd={settle} />
          )
        }
      />
      <div className="tq-khung mt-5 px-4 pt-4 sm:px-5">
        <Standing contest={contest} phase={phase} onChange={setValue} />
        {tabs}
      </div>
      {here === "bang-diem" ? (
        <BoardTab contest={contest} running={phase === "open"} />
      ) : here === "the-le" ? (
        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(19rem,1fr)]">
          <Rules contest={contest} />
          <Facts contest={contest} />
        </div>
      ) : (
        <Problems contest={contest} running={phase === "open"} />
      )}
    </>
  );
}

/** Đếm tới giờ mở đề, kèm việc cần làm nếu chưa ghi tên. */
function Countdown({
  contest,
  onEnd,
  children,
}: {
  contest: LiveContest;
  onEnd: () => void;
  children: ReactNode;
}) {
  const left = useLeft(contest.startsAt, contest.skew, onEnd);
  return (
    <section aria-label="Tới giờ thi" className="tq-khung tq-dem tq-cho-thi">
      <CountTiles left={left}>{left <= 0 ? "Tới giờ rồi, đang mở đề" : "Bắt đầu sau"}</CountTiles>
      <div>{children}</div>
    </section>
  );
}

/** Những điều cần biết trước khi thi, đọc lướt là thấy. */
function Facts({ contest }: { contest: LiveContest }) {
  const { startsAt, endsAt, problemCount, scoring, board, audience, participantCount } = contest;
  const minutes = Math.round((Date.parse(endsAt) - Date.parse(startsAt)) / 60_000);
  const facts = [
    ["Mở đề", moment(startsAt)],
    ["Hết giờ", moment(endsAt)],
    ["Thời gian làm", duration(minutes)],
    ["Số bài", `${problemCount} bài`],
    ["Cách tính", SCORINGS[scoring].name],
    ["Bảng điểm", board === "live" ? "Hiện trong lúc thi" : "Hiện sau giờ thi"],
    ["Dành cho", audience === "public" ? "Mọi người" : "Lớp được mời"],
    ["Đã ghi tên", `${participantCount} thí sinh`],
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
  const { id, joined, mine, scoring, participantCount, rows } = contest;
  if (!joined) {
    if (phase === "over") {
      return <p className="pb-3">Em không tham gia contest này. Đề và bảng điểm vẫn xem được.</p>;
    }
    return (
      <div
        className={`flex flex-wrap items-center gap-x-6 gap-y-3 ${phase === "open" ? "pb-4" : ""}`}
      >
        <Button
          disabled={busy}
          onClick={() => void run(async () => onChange(await contests.join(id)))}
        >
          {busy ? "Đang ghi tên" : phase === "open" ? "Ghi tên và vào thi" : "Ghi tên tham gia"}
        </Button>
        <p className="min-w-0 flex-1 basis-60">
          {participantCount > 0 ? `Đã có ${participantCount} thí sinh. ` : ""}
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
    <dl className="tq-khung tq-o-nho mb-4 max-sm:[&>div]:basis-20 max-sm:[&>div]:px-3">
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
          {rows && mine.rank !== null
            ? `${mine.rank} trên ${participantCount}`
            : "Hiện sau giờ thi"}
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
  const { problems, mine, scoring, id } = contest;
  if (!problems) {
    return <p className="mt-5">Đang lấy đề, đợi một chút.</p>;
  }
  return (
    <ListFrame>
      <ol className="tq-ds">
        {problems.map((p, i) => {
          const cell = mine?.cells[i];
          const lamp = lampOf(cell);
          const to = `/luyen-tap/${p.slug}${running ? `?contest=${id}` : ""}`;
          return (
            <li
              key={p.id}
              className="grid items-center gap-x-6 gap-y-2 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_11rem_9rem]"
            >
              <Link to={to} className="tq-phu-dong flex min-w-0 items-baseline gap-3 text-lg">
                <span className="font-ma font-semibold">{letter(i)}</span>
                <span className="min-w-0 wrap-anywhere">{p.title}</span>
              </Link>
              <p className="text-sm">
                {scoring === "ioi" &&
                  (cell && cell.attempts > 0
                    ? `${num(cell.earned)} trên ${p.points} điểm`
                    : `${p.points} điểm`)}
                {cell && cell.attempts > 0 && (
                  <span className="block text-muc-nhat">Đã nộp {cell.attempts} lần</span>
                )}
              </p>
              {mine ? <Lamp den={lamp.den}>{lamp.text}</Lamp> : <span />}
              <RowActions>
                <RowLink to={to} icon="code" about={p.title}>
                  {running ? "Làm bài" : "Luyện lại"}
                </RowLink>
              </RowActions>
            </li>
          );
        })}
      </ol>
    </ListFrame>
  );
}

function BoardTab({ contest, running }: { contest: LiveContest; running: boolean }) {
  const { rows, participantCount, scoring, problems, serverNow, mine } = contest;
  if (!rows) {
    return (
      <p className="mt-5">
        Bảng điểm hiện sau khi hết giờ, lúc {moment(contest.endsAt)}. Trong giờ em chỉ thấy kết quả
        của mình.
      </p>
    );
  }
  if (rows.length === 0) return <p className="mt-5">Chưa có thí sinh nào.</p>;
  const judging = rows.some((r) => r.cells.some((c) => c.judging));
  const outside = mine && !rows.some((r) => r.me);
  return (
    <ListFrame
      title="Bảng điểm"
      tools={
        running && (
          <span className="text-sm text-muc-nhat">Tự cập nhật, tính tới {moment(serverNow)}</span>
        )
      }
    >
      <Board rows={outside ? [...rows, mine] : rows} scoring={scoring} problems={problems} />
      <p className="text-sm text-muc-nhat">
        {judging && "Còn bài đang chấm nên thứ hạng có thể đổi. "}
        {participantCount > MAX_BOARD_ROWS && `Chỉ hiện ${MAX_BOARD_ROWS} hạng đầu. `}
        Tên trên bảng là biệt danh của bạn đã đặt và không ẩn mình trong hồ sơ, các bạn khác là số
        báo danh.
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
