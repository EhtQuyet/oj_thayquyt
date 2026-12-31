import { Button, useConfirm } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link, useParams } from "react-router";
import { num } from "../../lib/class-labels.ts";
import { useFresh } from "../../lib/contests.ts";
import { type LiveTrial, papers } from "../../lib/papers.ts";
import { period, span } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { NotHere } from "../../not-here.tsx";
import { BackLink } from "../../page-head.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { TaskFailure, useTask } from "../../task.tsx";
import { useLeft } from "../attempt/clock.tsx";
import { CountTiles } from "../contests/countdown.tsx";
import { ProblemRows } from "../contests/problem-rows.tsx";

const REFRESH_MS = 15_000;
/** Đợi thêm một nhịp để máy chủ chắc chắn đã qua mốc giờ. */
const SETTLE_MS = 1500;

export function TrialPage() {
  const { id = "" } = useParams();
  const load = useCallback(() => papers.trial(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="bài thi thử">
      {(trial) =>
        trial ? (
          <View key={trial.id} initial={trial} load={load} />
        ) : (
          <NotHere title="Không có lượt thi này">
            Kết quả thi thử chỉ người thi mới xem được.{" "}
            <Link to="/tin-hoc/de-thi">Xem các đề thi</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

function View({ initial, load }: { initial: LiveTrial; load: () => Promise<LiveTrial | null> }) {
  const settled = (t: LiveTrial) => t.endedAt !== null && !t.problems.some((p) => p.cell.judging);
  const {
    value: trial,
    setValue,
    refresh,
  } = useFresh(initial, load, settled(initial) ? null : REFRESH_MS);
  const { paper, startedAt, endedAt, problems, total, score, instructions } = trial;
  const running = endedAt === null;
  const solved = problems.filter((p) => p.cell.solved).length;
  return (
    <>
      <title>{`Thi thử ${paper.title} - ThayQuyt`}</title>
      <div className="mt-5">
        {paper.open ? (
          <BackLink to={`/tin-hoc/de-thi/${paper.id}`} label={paper.title} />
        ) : (
          <BackLink to="/tin-hoc/de-thi" label="Các đề thi" />
        )}
      </div>
      <section
        aria-labelledby="ten-de"
        className="tq-khung tq-dem tq-cho-thi mt-2 items-center lg:grid-cols-[minmax(0,1fr)_auto]"
      >
        <div className="min-w-0">
          <h1 id="ten-de" className="text-3xl wrap-anywhere">
            {running ? "Đang thi thử" : "Kết quả thi thử"}
          </h1>
          <p className="mt-1 wrap-anywhere">{paper.title}</p>
          {endedAt && <p className="text-muc-nhat">{period(startedAt, endedAt)}</p>}
          <dl className="tq-khung tq-o-nho mt-4 max-w-xl max-sm:[&>div]:basis-20 max-sm:[&>div]:px-3">
            <div>
              <dt>Điểm</dt>
              <dd>
                {num(score)} trên {total}
              </dd>
            </div>
            <div>
              <dt>Bài đúng hết</dt>
              <dd>
                {solved} trên {problems.length}
              </dd>
            </div>
            {endedAt && (
              <div>
                <dt>Đã làm trong</dt>
                <dd>
                  {Date.parse(endedAt) - Date.parse(startedAt) < 60_000
                    ? "Dưới 1 phút"
                    : span(startedAt, endedAt)}
                </dd>
              </div>
            )}
          </dl>
        </div>
        {running ? (
          <RunningSide
            trial={trial}
            onChange={setValue}
            onEnd={() => void setTimeout(() => void refresh(), SETTLE_MS)}
          />
        ) : (
          paper.open && (
            <ActionLink icon="paper" to={`/tin-hoc/de-thi/${paper.id}`}>
              Xem đề và thi lại
            </ActionLink>
          )
        )}
      </section>
      {running && instructions && (
        <p className="tq-doc mt-5 max-w-prose whitespace-pre-line wrap-anywhere">{instructions}</p>
      )}
      <section aria-label="Các bài trong đề" className="tq-khung-ds mt-5">
        <ProblemRows
          action={running ? "Làm bài" : "Luyện bài"}
          rows={problems.map(({ id, title, slug, open, points, cell }) => ({
            id,
            title,
            cell,
            to: open ? `/tin-hoc/luyen-tap/${slug}${running ? `?thu=${trial.id}` : ""}` : null,
            note:
              cell.attempts > 0
                ? `${num(cell.earned)} trên ${points} điểm, em nộp ${cell.attempts} lần`
                : `${points} điểm`,
          }))}
        />
      </section>
      {!running && (
        <p className="mt-4 text-muc-nhat">
          Bài chưa đúng hết thì luyện lại, giải xong là xem được lời giải nếu bài có.
        </p>
      )}
    </>
  );
}

function RunningSide({
  trial: { id, deadlineAt, skew, problems },
  onChange,
  onEnd,
}: {
  trial: LiveTrial;
  onChange: (trial: LiveTrial) => void;
  onEnd: () => void;
}) {
  const left = useLeft(deadlineAt, skew, onEnd);
  const { busy, failure, run } = useTask();
  const [ask, dialog] = useConfirm();
  async function finish() {
    const open = problems.filter((p) => p.cell.attempts === 0 && !p.cell.judging).length;
    const yes = await ask({
      title: "Kết thúc bài thi?",
      text: `${open > 0 ? `Còn ${open} bài em chưa nộp. ` : ""}Kết thúc rồi thì không nộp thêm vào lượt này được nữa.`,
      action: "Kết thúc",
    });
    if (yes) await run(async () => onChange(await papers.finish(id)));
  }
  return (
    <div className="grid w-full gap-4 lg:w-md">
      {dialog}
      <CountTiles left={left} ending>
        {left <= 0 ? "Hết giờ" : "Còn"}
      </CountTiles>
      <div>
        <Button variant="secondary" disabled={busy || left <= 0} onClick={() => void finish()}>
          {busy ? "Đang kết thúc" : "Kết thúc bài thi"}
        </Button>
      </div>
      <TaskFailure failure={failure} />
    </div>
  );
}
