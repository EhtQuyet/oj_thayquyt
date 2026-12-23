import {
  type ActivityDetail,
  type ProjectSubmission,
  submitProjectBodySchema,
} from "@thayquyt/contracts";
import { Button, TextAreaField, TextField } from "@thayquyt/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router";
import { Band } from "../../band.tsx";
import { type Origin, originBody, originUrl, useOrigin } from "../../lib/origin.ts";
import { scratch } from "../../lib/scratch.ts";
import { useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { LoadView } from "../../load-view.tsx";
import { OriginNote } from "../../origin-note.tsx";
import { PrimaryLink } from "../../primary-link.tsx";
import { FormFailure } from "../account/parts.tsx";
import { DifficultyMark } from "../practice/difficulty.tsx";
import { Criteria, Materials, ProjectResult, StepBlock } from "./parts.tsx";

const HAND_IN = "nop";

export function ScratchActivityPage() {
  const { slug = "" } = useParams();
  const load = useCallback((signal: AbortSignal) => scratch.activity(slug, signal), [slug]);
  const { state, retry } = useLoad(load);
  return (
    <div data-khoi="tieu-hoc" className="text-(length:--co-chu)">
      <LoadView page state={state} retry={retry} what="dự án">
        {(activity) => (activity ? <View key={activity.id} activity={activity} /> : <Missing />)}
      </LoadView>
    </div>
  );
}

function Missing() {
  return (
    <Band className="py-10">
      <h1 className="text-4xl">Không có dự án này</h1>
      <p className="mt-3">
        Có thể thầy cô đã cất nó đi. <Link to="/scratch">Chọn dự án khác</Link>
      </p>
    </Band>
  );
}

function View({ activity }: { activity: ActivityDetail }) {
  const { id, slug, title, goal, difficulty, steps, criteria } = activity;
  const [params] = useSearchParams();
  const origin = useOrigin();
  const itemId = origin?.kind === "assignment" ? origin.itemId : null;
  /** Đường tới một bước, giữ nguyên phần bài giao trên URL. */
  const stepUrl = (step: number | typeof HAND_IN) => {
    const next = new URLSearchParams(params);
    next.set("buoc", String(step));
    return `?${next}`;
  };
  const wanted = params.get("buoc");
  // Đang ở bước nào thì nằm trên URL, để tải lại trang hay quay lại vẫn đúng chỗ.
  const at =
    wanted === HAND_IN
      ? steps.length
      : Math.min(Math.max(Math.trunc(Number(wanted)) || 1, 1), steps.length) - 1;
  const step = steps[at];
  const signedIn = useSession().status === "user";
  const [latest, setLatest] = useState<ProjectSubmission | null>(null);
  const result = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!signedIn) return;
    let left = false;
    const query = new URLSearchParams({ activity: slug, ...(itemId && { item: itemId }) });
    scratch.mine(query).then(
      ({ data }) => {
        // Vừa nộp xong trong lúc chờ thì giữ bản mới nộp.
        if (!left) setLatest((now) => now ?? data[0] ?? null);
      },
      // Không đọc được lần nộp trước thì vẫn làm bài và nộp được.
      () => undefined,
    );
    return () => {
      left = true;
    };
  }, [signedIn, slug, itemId]);

  function sent(submission: ProjectSubmission) {
    setLatest(submission);
    requestAnimationFrame(() => result.current?.focus());
  }

  return (
    <>
      <title>{`${title} - Scratch - ThayQuyt`}</title>
      <Band className="pt-4 pb-8">
        <Link
          to={origin ? originUrl(origin) : "/scratch"}
          className="inline-flex min-h-(--cham) items-center"
        >
          {origin ? "Về bài giao" : "Các dự án Scratch"}
        </Link>
        <h1 className="text-4xl wrap-anywhere sm:text-5xl">{title}</h1>
        <p className="mt-3 max-w-[60ch] whitespace-pre-line wrap-anywhere">{goal}</p>
        <p className="mt-2">
          <DifficultyMark difficulty={difficulty} />
        </p>
        {origin && signedIn && <OriginNote origin={origin} round={latest?.submittedAt ?? ""} />}
      </Band>
      {latest && (
        <section
          ref={result}
          tabIndex={-1}
          aria-label="Lần nộp gần nhất"
          aria-live="polite"
          className="tq-khung mt-8 max-w-3xl p-5"
        >
          <ProjectResult submission={latest} />
        </section>
      )}
      <StepMap count={steps.length} at={at} stepUrl={stepUrl} />
      <div className="mt-8 grid items-start gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {step === undefined ? (
          <HandIn
            activityId={id}
            origin={origin}
            waiting={latest?.status === "SUBMITTED"}
            onSent={sent}
          />
        ) : (
          <section aria-label={`Bước ${at + 1}`} className="min-w-0">
            <StepBlock number={at + 1} text={step} />
            <div className="mt-8 flex flex-wrap gap-4">
              <PrimaryLink
                preventScrollReset
                to={stepUrl(at + 1 < steps.length ? at + 2 : HAND_IN)}
              >
                {at + 1 < steps.length ? "Xong, bước tiếp" : "Xong, đi nộp"}
              </PrimaryLink>
              {at > 0 && (
                <Link preventScrollReset to={stepUrl(at)} className="tq-nut" data-kieu="secondary">
                  Bước trước
                </Link>
              )}
            </div>
          </section>
        )}
        <aside className="grid min-w-0 gap-8">
          <Materials {...activity} />
          <section>
            <h2 className="mb-2 text-2xl">Thầy cô sẽ xem</h2>
            <Criteria criteria={criteria} />
          </section>
        </aside>
      </div>
    </>
  );
}

/** Bản đồ các bước. Bấm ô nào cũng được, vì các em hay cần quay lại xem bước cũ. */
function StepMap({
  count,
  at,
  stepUrl,
}: {
  count: number;
  at: number;
  stepUrl: (step: number | typeof HAND_IN) => string;
}) {
  const statusOf = (i: number) => (i < at ? "done" : i === at ? "current" : "todo");
  const NAMES = { done: "đã qua", current: "đang làm", todo: "chưa tới" };
  return (
    <nav aria-label="Các bước" className="tq-khung mt-8">
      <ol className="tq-lo-co o-ly">
        {Array.from({ length: count + 1 }, (_, i) => {
          const last = i === count;
          const status = statusOf(i);
          return (
            <li key={i}>
              <Link
                preventScrollReset
                to={stepUrl(last ? HAND_IN : i + 1)}
                className={`tq-o ${last ? "w-auto px-4 font-chinh text-[1.375rem]" : ""}`}
                data-trang-thai={status}
                aria-label={`${last ? "Nộp dự án" : `Bước ${i + 1}`}, ${NAMES[status]}`}
                aria-current={status === "current" ? "step" : undefined}
              >
                {last ? "Nộp" : i + 1}
                {status === "current" && <span className="tq-soi" />}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function HandIn({
  activityId,
  origin,
  waiting,
  onSent,
}: {
  activityId: string;
  origin: Origin;
  waiting: boolean;
  onSent: (submission: ProjectSubmission) => void;
}) {
  const session = useSession();
  const { pathname, search } = useLocation();
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: submitProjectBodySchema,
    send: async (body) =>
      onSent(await scratch.submit(activityId, { ...body, ...originBody(origin) })),
  });
  return (
    <section aria-labelledby="nop-du-an" className="min-w-0">
      <h2 id="nop-du-an" className="text-3xl">
        Nộp dự án
      </h2>
      <LinkGuide />
      {session.status === "user" ? (
        <form
          noValidate
          className="tq-khung mt-6 grid gap-5 p-5"
          onSubmit={(e) => void onSubmit(e)}
        >
          <TextField
            name="projectUrl"
            label="Dán link dự án vào đây"
            type="url"
            inputMode="url"
            autoComplete="off"
            placeholder="https://scratch.mit.edu/projects/..."
            error={errors.projectUrl}
          />
          <TextAreaField
            name="note"
            label="Nhắn thầy cô"
            hint="Có thể bỏ trống."
            rows={2}
            maxLength={1000}
            className="tq-tu-gian"
            error={errors.note}
          />
          {failure && <FormFailure>{failure.message}</FormFailure>}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <Button type="submit" disabled={pending}>
              {pending ? "Đang nộp" : waiting ? "Nộp lại" : "Nộp dự án"}
            </Button>
            {waiting && (
              <p className="min-w-0 flex-1 basis-56">Link mới sẽ thay link đang chờ chấm.</p>
            )}
          </div>
        </form>
      ) : (
        <div className="mt-6 flex flex-wrap items-center gap-5">
          <PrimaryLink to="/dang-nhap" state={{ from: pathname + search }}>
            Đăng nhập để nộp
          </PrimaryLink>
        </div>
      )}
    </section>
  );
}

/** Chỉ cách lấy link bằng hình thanh địa chỉ, vì các em nhớ chỗ nhìn hơn là nhớ chữ. */
function LinkGuide() {
  return (
    <>
      <ol className="mt-4 grid gap-5">
        <li>
          <p>1. Trong Scratch, bấm nút này để người khác xem được dự án:</p>
          <p
            aria-hidden="true"
            className="mt-2 inline-block border-3 border-(--tren-quyt) bg-(--manh-video) px-4 py-1 text-(--tren-quyt)"
          >
            Chia sẻ
          </p>
          <span className="sr-only">Chia sẻ</span>
        </li>
        <li>
          <p>2. Chép cả dòng địa chỉ ở trên cùng trình duyệt. Nó trông như thế này:</p>
          <p className="mt-2 max-w-full border-3 border-muc bg-giay px-3 py-2 wrap-anywhere">
            https://scratch.mit.edu/
            <wbr />
            projects/
            <wbr />
            <span className="bg-nang">một dãy số</span>
          </p>
        </li>
        <li>
          <p>3. Dán vào ô bên dưới rồi nộp.</p>
        </li>
      </ol>
      <p className="mt-5 border-t-3 border-ke pt-4">
        Dự án đã chia sẻ thì ai cũng xem được. Đừng ghi họ tên thật, tên trường hay số điện thoại
        vào trong đó.
      </p>
    </>
  );
}
