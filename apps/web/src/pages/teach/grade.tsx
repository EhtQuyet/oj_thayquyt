import { type GradingDetail, reviewBodySchema, TOTAL_POINTS } from "@thayquyt/contracts";
import { Button, TextAreaField, TextField } from "@thayquyt/ui";
import { FileLink } from "../../file-pick.tsx";
import { type SubmitEvent, useCallback, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { NotHere } from "../../not-here.tsx";
import { DeskHead } from "../../page-head.tsx";
import { fieldErrors } from "../../lib/api.ts";
import { grading } from "../../lib/scratch.ts";
import { useSession } from "../../lib/session.ts";
import { useLeaveGuard } from "../../lib/use-leave-guard.tsx";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { Panel } from "../../panel.tsx";
import { TaskFailure, useTask } from "../../task.tsx";
import { ProjectResult } from "../scratch/parts.tsx";
import { submittedAt } from "../../lib/time.ts";
import type { Errors } from "./use-editor.tsx";

export function GradePage() {
  const { id = "" } = useParams();
  const load = useCallback(() => grading.get(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="bài nộp">
      {(detail) =>
        detail ? (
          <Grade key={`${detail.id}:${detail.submittedAt}`} initial={detail} />
        ) : (
          <NotHere title="Không có bài nộp này">
            Có thể đây là bài của giáo viên khác. <Link to="/soan/cham">Về danh sách chấm</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

function Grade({ initial }: { initial: GradingDetail }) {
  const session = useSession();
  const [detail, setDetail] = useState(initial);
  const [points, setPoints] = useState(() =>
    initial.criteria.map((_, i) => String(initial.review?.points[i] ?? "")),
  );
  const [feedback, setFeedback] = useState(initial.review?.feedback ?? "");
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const { busy, failure, run } = useTask();
  const form = useRef<HTMLFormElement>(null);
  const leaveDialog = useLeaveGuard(dirty);
  const { criteria, review } = detail;
  const given = points.map((p) => (/^\d+$/.test(p.trim()) ? Number(p) : 0));
  const score = given.reduce((sum, p) => sum + p, 0);

  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (busy) return;
    const next: Errors = {};
    criteria.forEach((c, i) => {
      const ok = /^\d+$/.test((points[i] ?? "").trim()) && (given[i] ?? 0) <= c.points;
      if (!ok) next[`points.${i}`] = `Từ 0 tới ${c.points}`;
    });
    const parsed = reviewBodySchema.safeParse({
      submittedAt: detail.submittedAt,
      points: given,
      feedback,
    });
    if (!parsed.success) {
      Object.assign(
        next,
        fieldErrors(
          parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
        ),
      );
    }
    setErrors(next);
    if (!parsed.success || Object.keys(next).length > 0) {
      const first = [...(form.current?.elements ?? [])].find(
        (el) => (el.getAttribute("name") ?? "") in next,
      );
      if (first instanceof HTMLElement) first.focus();
      return;
    }
    await run(async () => {
      setDetail(await grading.review(detail.id, parsed.data));
      setDirty(false);
    });
  }

  return (
    <>
      <title>{`Chấm bài của ${detail.student} - ThayQuyt`}</title>
      {leaveDialog}
      <DeskHead
        icon="grade"
        title={detail.student}
        back={{ to: "/soan/cham", label: "Chấm dự án" }}
        lead={`${detail.activity.title}, nộp lúc ${submittedAt(detail.submittedAt)}`}
      />
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        <section aria-label="Dự án" className="tq-khung grid min-w-0 gap-5 p-5">
          {detail.projectUrl && <Player url={detail.projectUrl} />}
          {detail.file && (
            <div>
              <FileLink file={detail.file}>Tải dự án của học sinh</FileLink>
              <p className="mt-1 text-muc-nhat">
                Mở Scratch, vào mục Tập tin, chọn Tải lên từ máy tính của bạn rồi chọn tệp này.
              </p>
            </div>
          )}
          <div>
            <p className="text-muc-nhat">Yêu cầu</p>
            <p className="whitespace-pre-line wrap-anywhere">{detail.goal}</p>
          </div>
          {detail.note && (
            <div>
              <p className="text-muc-nhat">Học sinh nhắn</p>
              <p className="whitespace-pre-line wrap-anywhere">{detail.note}</p>
            </div>
          )}
        </section>
        <div className="grid min-w-0 gap-5">
          <form
            ref={form}
            noValidate
            className="tq-khung grid gap-5 p-5"
            onSubmit={(e) => void save(e)}
          >
            <h2 className="text-xl">Cho điểm</h2>
            <ul className="border-t border-ke">
              {criteria.map((c, i) => (
                <li
                  key={i}
                  className="grid grid-cols-[5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 border-b border-ke py-2.5 sm:grid-cols-[minmax(0,1fr)_5rem_4.5rem]"
                >
                  <span className="wrap-anywhere max-sm:col-span-full">{c.text}</span>
                  <TextField
                    name={`points.${i}`}
                    hideLabel
                    label={`${c.text}, tối đa ${c.points} điểm`}
                    inputMode="numeric"
                    autoComplete="off"
                    value={points[i] ?? ""}
                    onChange={(e) => {
                      setPoints(points.map((p, j) => (j === i ? e.target.value : p)));
                      setErrors({ ...errors, [`points.${i}`]: "" });
                      setDirty(true);
                    }}
                    error={errors[`points.${i}`]}
                  />
                  <span aria-hidden="true">trên {c.points}</span>
                </li>
              ))}
            </ul>
            <p className="flex items-baseline justify-between gap-x-4">
              Tổng điểm
              <span>
                <b className="text-2xl font-semibold">{score}</b> trên {TOTAL_POINTS}
              </span>
            </p>
            <TextAreaField
              name="feedback"
              label="Lời phê"
              hint="Học sinh đọc được lời này kèm tên của bạn."
              rows={3}
              maxLength={2000}
              className="tq-tu-gian min-h-24"
              value={feedback}
              onChange={(e) => {
                setFeedback(e.target.value);
                setDirty(true);
              }}
              error={errors.feedback}
            />
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <Button
                type="submit"
                variant={review && !dirty ? "secondary" : "primary"}
                disabled={busy || (review !== null && !dirty)}
              >
                {busy ? "Đang lưu" : review ? "Lưu điểm mới" : "Lưu điểm"}
              </Button>
              {detail.nextId && (
                <Link
                  to={`/soan/cham/${detail.nextId}`}
                  className="tq-nut"
                  data-kieu={review && !dirty ? "primary" : "secondary"}
                >
                  Bài kế tiếp
                </Link>
              )}
              <p role="status">
                {review && !dirty && (detail.nextId ? "Đã lưu." : "Đã lưu. Không còn bài nào chờ.")}
              </p>
            </div>
            <TaskFailure failure={failure} />
          </form>
          <Panel title="Học sinh sẽ thấy">
            {points.some((p) => p.trim() !== "") ? (
              <div className="p-5">
                <ProjectResult
                  submission={{
                    ...detail,
                    review: {
                      points: given,
                      score,
                      feedback,
                      reviewer: session.status === "user" ? session.user.displayName : "",
                      reviewedAt: detail.submittedAt,
                    },
                  }}
                />
              </div>
            ) : (
              <p className="text-muc-nhat">Bắt đầu cho điểm thì bản xem trước hiện ở đây.</p>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

/** Chỉ tải Scratch khi giáo viên bấm, để mở trang chấm không tự gọi sang máy chủ khác. */
function Player({ url }: { url: string }) {
  const [playing, setPlaying] = useState(false);
  return (
    <div>
      {playing ? (
        <iframe
          className="aspect-[485/402] w-full rounded-lg border border-ke"
          src={`${url}/embed`}
          title="Dự án Scratch của học sinh"
          allow="fullscreen"
          sandbox="allow-scripts allow-same-origin"
          referrerPolicy="no-referrer"
        />
      ) : (
        <div className="o-ly grid aspect-[485/402] w-full place-items-center rounded-lg border border-ke">
          <Button variant="secondary" onClick={() => setPlaying(true)}>
            Chạy dự án ở đây
          </Button>
        </div>
      )}
      <p className="mt-2">
        <a href={url} target="_blank" rel="noreferrer" className="tq-nut" data-kieu="secondary">
          Mở trên Scratch
        </a>
      </p>
      <p className="mt-2 text-sm text-muc-nhat">
        Mở trên Scratch thì xem được khối lệnh. Không chạy được thì có thể học sinh chưa bấm Chia
        sẻ, hoặc đã xoá dự án.
      </p>
    </div>
  );
}
