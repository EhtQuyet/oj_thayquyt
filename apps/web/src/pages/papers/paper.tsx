import type { PaperDetail } from "@thayquyt/contracts";
import { Button, Icon, useConfirm } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { num } from "../../lib/class-labels.ts";
import { duration } from "../../lib/course-labels.ts";
import { letter } from "../../lib/contests.ts";
import { PAPER_KINDS, papers } from "../../lib/papers.ts";
import { useSession } from "../../lib/session.ts";
import { moment, submittedAt } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { NotHere } from "../../not-here.tsx";
import { BackLink } from "../../page-head.tsx";
import { Panel } from "../../panel.tsx";
import { PrimaryLink } from "../../primary-link.tsx";
import { Ring } from "../../ring.tsx";
import { RowActions, RowLink } from "../../row-actions.tsx";
import { TaskFailure, useTask } from "../../task.tsx";
import { DifficultyMark } from "../practice/difficulty.tsx";
import { Bar, Running } from "./index.tsx";

export function PaperPage() {
  const { id = "" } = useParams();
  const session = useSession();
  if (session.status === "loading") return null;
  return <Loaded key={`${id}${session.status}`} id={id} />;
}

function Loaded({ id }: { id: string }) {
  const load = useCallback(() => papers.get(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="đề thi">
      {(paper) =>
        paper ? (
          <View paper={paper} onTurn={retry} />
        ) : (
          <NotHere title="Không có đề này">
            Có thể đề đang được sửa. <Link to="/tin-hoc/de-thi">Xem các đề khác</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

function View({ paper, onTurn }: { paper: PaperDetail; onTurn: () => void }) {
  const { title, kind, year, place, durationMinutes, problems, mine, running, instructions } =
    paper;
  const total = problems.reduce((sum, p) => sum + p.points, 0);
  return (
    <>
      <title>{`${title} - ThayQuyt`}</title>
      <div className="mt-5">
        <BackLink to="/tin-hoc/de-thi" label="Các đề thi" />
      </div>
      {running && running.paperId !== paper.id && (
        <Running trial={running} serverNow={paper.serverNow} onEnd={onTurn} />
      )}
      <section
        aria-labelledby="ten-de"
        className="tq-khung tq-cho-thi mt-2 items-center lg:grid-cols-[minmax(0,1fr)_21rem]"
      >
        <div className="min-w-0">
          <h1 id="ten-de" className="text-3xl wrap-anywhere">
            {title}
          </h1>
          <p className="mt-1 text-muc-nhat">
            {PAPER_KINDS[kind]}, năm {year}
            {place && `. ${place}`}
          </p>
          <p>
            {problems.length} bài, {total} điểm, làm trong {duration(durationMinutes)}.
          </p>
          {mine && (
            <div className="mt-4 max-w-sm">
              <p className="text-sm font-semibold">
                Em đã giải đúng {mine.solved} trên {problems.length} bài
              </p>
              <Bar part={mine.solved / Math.max(1, problems.length)} />
            </div>
          )}
        </div>
        <Start paper={paper} />
      </section>
      <div className="tq-hai-cot">
        <div>
          {instructions && (
            <section className="tq-khung p-5">
              <h2 className="text-xl">Lời dặn</h2>
              <p className="tq-doc mt-2 max-w-prose whitespace-pre-line wrap-anywhere">
                {instructions}
              </p>
            </section>
          )}
          <Problems paper={paper} />
        </div>
        <aside>
          {paper.trials.length > 0 && <Trials paper={paper} />}
          <Panel title="Thi thử thế nào">
            <ul className="text-sm">
              <li>Đồng hồ chạy ngay khi bấm bắt đầu và không tạm dừng được.</li>
              <li>Mỗi bài lấy lần nộp cao điểm nhất, nộp xong biết kết quả ngay.</li>
              <li>Trong lúc thi, bot hỏi đáp, lời giải và bình luận tạm đóng.</li>
              <li>Thi lại bao nhiêu lần cũng được. Kết quả chỉ em thấy và không tính rating.</li>
            </ul>
          </Panel>
        </aside>
      </div>
    </>
  );
}

function Start({
  paper: { id, durationMinutes, running, mine, playerCount },
}: {
  paper: PaperDetail;
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { busy, failure, run } = useTask();
  const [ask, dialog] = useConfirm();
  const others =
    playerCount > 0 ? `${playerCount} bạn đã thi thử đề này.` : "Chưa ai thi thử đề này.";
  if (!mine) {
    return (
      <div className="grid justify-items-start gap-3">
        <Link to="/dang-nhap" state={{ from: pathname }} className="tq-nut" data-kieu="primary">
          Đăng nhập để thi thử
        </Link>
        <p className="text-sm text-muc-nhat">{others} Chưa đăng nhập vẫn đọc được từng bài.</p>
      </div>
    );
  }
  if (running?.paperId === id) {
    return (
      <div className="grid justify-items-start gap-3">
        <PrimaryLink to={`/tin-hoc/thi-thu/${running.id}`}>Vào thi tiếp</PrimaryLink>
        <p className="text-sm text-muc-nhat">
          Em đang thi đề này, hết giờ lúc {moment(running.deadlineAt)}.
        </p>
      </div>
    );
  }
  async function start() {
    const yes = await ask({
      title: "Bắt đầu thi thử?",
      text: `Đồng hồ chạy ${duration(durationMinutes)} và không tạm dừng được. Chuẩn bị giấy nháp trước nhé.`,
      action: "Bắt đầu",
    });
    if (!yes) return;
    await run(async () => {
      const trial = await papers.start(id);
      await navigate(`/tin-hoc/thi-thu/${trial.id}`);
    });
  }
  return (
    <div className="grid justify-items-start gap-3">
      {dialog}
      <Button disabled={busy || running !== null} onClick={() => void start()}>
        <span className="flex items-center gap-2">
          <Icon name="clock" />
          {busy ? "Đang mở đề" : mine.trials > 0 ? "Thi thử lần nữa" : "Thi thử"}
        </span>
      </Button>
      <p className="text-sm text-muc-nhat">
        {running ? "Kết thúc đề đang thi rồi mới bắt đầu đề này được." : others}
      </p>
      <TaskFailure failure={failure} />
    </div>
  );
}

function Problems({ paper: { problems, mine, running, id } }: { paper: PaperDetail }) {
  const inside = running?.paperId === id ? `?thu=${running.id}` : "";
  return (
    <section aria-label="Các bài trong đề" className="tq-khung-ds mt-0!">
      <ol className="tq-ds">
        {problems.map((p, i) => {
          const to = `/tin-hoc/luyen-tap/${p.slug}${inside}`;
          return (
            <li
              key={p.id}
              className="grid items-center gap-x-6 gap-y-2 sm:grid-cols-[minmax(0,1fr)_7rem_8rem]"
            >
              <div className="flex min-w-0 items-center gap-4">
                <span aria-hidden="true" className="tq-chu-bai" data-dung={p.solved || undefined}>
                  {letter(i)}
                </span>
                <div className="min-w-0">
                  {p.difficulty ? (
                    <Link to={to} className="tq-phu-dong text-lg font-semibold wrap-anywhere">
                      <span className="sr-only">{letter(i)}. </span>
                      {p.title}
                    </Link>
                  ) : (
                    <span className="text-lg font-semibold wrap-anywhere">{p.title}</span>
                  )}
                  <p className="text-sm text-muc-nhat">
                    {p.points} điểm
                    {!p.difficulty
                      ? ". Bài đang được sửa nên chưa mở."
                      : mine &&
                        (p.solved
                          ? ", em đã giải đúng"
                          : p.best !== null && `, em từng đúng ${p.best}%`)}
                  </p>
                </div>
              </div>
              {p.difficulty && (
                <div className="flex items-center justify-between gap-3 sm:contents">
                  <DifficultyMark difficulty={p.difficulty} />
                  <RowActions>
                    <RowLink to={to} icon="code" about={p.title}>
                      {inside ? "Làm bài" : "Luyện bài"}
                    </RowLink>
                  </RowActions>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Trials({ paper: { trials } }: { paper: PaperDetail }) {
  return (
    <Panel title="Các lần em thi">
      <ul>
        {trials.map((t) => (
          <li key={t.id} className="flex items-center gap-3">
            <Ring part={t.score / Math.max(1, t.total)} />
            <div className="min-w-0">
              <Link to={`/tin-hoc/thi-thu/${t.id}`} className="tq-phu-dong font-semibold">
                {num(t.score)} trên {t.total} điểm
              </Link>
              <p className="text-sm text-muc-nhat">
                {t.endedAt ? submittedAt(t.startedAt) : "Đang thi"}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
