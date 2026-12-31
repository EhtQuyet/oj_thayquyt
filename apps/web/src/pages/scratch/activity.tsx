import {
  type ActivityDetail,
  type FileRef,
  type ProjectSubmission,
  submitLinkBodySchema,
} from "@thayquyt/contracts";
import { Button, Chips, TextAreaField, TextField } from "@thayquyt/ui";
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router";
import { FilePick } from "../../file-pick.tsx";
import { useMenuHere } from "../../lib/here.ts";
import { type Origin, originBody, originMenu, originUrl, useOrigin } from "../../lib/origin.ts";
import { scratch } from "../../lib/scratch.ts";
import { useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { LoadView } from "../../load-view.tsx";
import { NotHere } from "../../not-here.tsx";
import { OriginNote } from "../../origin-note.tsx";
import { PageHead } from "../../page-head.tsx";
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
    <NotHere title="Không có dự án này">
      Có thể thầy cô đã cất nó đi. <Link to="/tin-hoc/scratch">Chọn dự án khác</Link>
    </NotHere>
  );
}

function View({ activity }: { activity: ActivityDetail }) {
  const { id, slug, title, goal, difficulty, steps, criteria } = activity;
  const [params] = useSearchParams();
  const origin = useOrigin();
  useMenuHere(originMenu(origin));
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
      <PageHead
        icon="block"
        title={title}
        back={
          origin
            ? { to: originUrl(origin), label: "Về bài giao" }
            : { to: "/tin-hoc/scratch", label: "Các dự án Scratch" }
        }
        lead={<p className="whitespace-pre-line wrap-anywhere">{goal}</p>}
      >
        <p className="mt-3">
          <DifficultyMark difficulty={difficulty} />
        </p>
        {origin && signedIn && <OriginNote origin={origin} round={latest?.submittedAt ?? ""} />}
      </PageHead>
      {latest && (
        <section
          ref={result}
          tabIndex={-1}
          aria-label="Lần nộp gần nhất"
          aria-live="polite"
          className="tq-khung mt-5 max-w-3xl p-5"
        >
          <ProjectResult submission={latest} />
        </section>
      )}
      <StepMap count={steps.length} at={at} stepUrl={stepUrl} />
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {step === undefined ? (
          <HandIn
            activityId={id}
            origin={origin}
            waiting={latest?.status === "SUBMITTED"}
            onSent={sent}
          />
        ) : (
          <section aria-label={`Bước ${at + 1}`} className="tq-khung min-w-0 p-5 sm:p-6">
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
        <aside className="tq-khung grid min-w-0 gap-6 p-5 sm:p-6">
          <Materials {...activity} />
          <section>
            <h2 className="mb-2 text-xl">Thầy cô sẽ xem</h2>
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
    <nav aria-label="Các bước" className="tq-khung mt-5 px-5 py-4">
      <ol className="tq-cac-buoc">
        {Array.from({ length: count + 1 }, (_, i) => {
          const last = i === count;
          const status = statusOf(i);
          return (
            <li key={i}>
              <Link
                preventScrollReset
                to={stepUrl(last ? HAND_IN : i + 1)}
                className="tq-buoc"
                data-trang-thai={status}
                aria-label={`${last ? "Nộp dự án" : `Bước ${i + 1}`}, ${NAMES[status]}`}
                aria-current={status === "current" ? "step" : undefined}
              >
                {last ? "Nộp" : i + 1}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

type Way = "link" | "file";
const WAYS = [
  { value: "link", label: "Trên trang Scratch" },
  { value: "file", label: "Phần mềm trên máy" },
];
const fileFormSchema = submitLinkBodySchema.omit({ projectUrl: true });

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
  const [way, setWay] = useState<Way>("link");
  const [file, setFile] = useState<FileRef | null>(null);
  const [missing, setMissing] = useState(false);
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: way === "link" ? submitLinkBodySchema : fileFormSchema,
    async send({ note, projectUrl }: { note: string; projectUrl?: string }) {
      const project = projectUrl ? { projectUrl } : { fileId: file?.id ?? "" };
      onSent(await scratch.submit(activityId, { ...project, note, ...originBody(origin) }));
    },
    read: ({ projectUrl, note }) => (way === "link" ? { projectUrl, note } : { note }),
  });
  function handIn(event: FormEvent<HTMLFormElement>) {
    if (way === "file" && !file) {
      event.preventDefault();
      setMissing(true);
      return;
    }
    void onSubmit(event);
  }
  return (
    <section aria-labelledby="nop-du-an" className="tq-khung min-w-0 p-5 sm:p-6">
      <h2 id="nop-du-an" className="text-3xl">
        Nộp dự án
      </h2>
      <div className="mt-4">
        <Chips
          name="way"
          legend="Em làm Scratch ở đâu?"
          options={WAYS}
          value={way}
          onChange={(next) => setWay(next as Way)}
        />
      </div>
      {way === "link" ? <LinkGuide /> : <FileGuide />}
      {session.status === "user" ? (
        <form noValidate className="mt-6 grid gap-5 border-t border-ke pt-6" onSubmit={handIn}>
          {way === "link" ? (
            <TextField
              name="projectUrl"
              label="Dán link dự án vào đây"
              type="url"
              inputMode="url"
              autoComplete="off"
              placeholder="https://scratch.mit.edu/projects/..."
              error={errors.projectUrl}
            />
          ) : (
            <FilePick
              purpose="scratch"
              label="Chọn tệp .sb3"
              value={file}
              error={missing && !file ? "Chọn tệp dự án trước đã" : undefined}
              onPicked={setFile}
            />
          )}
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
              <p className="min-w-0 flex-1 basis-56">Bài mới sẽ thay bài đang chờ chấm.</p>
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

function FileGuide() {
  return (
    <ol className="mt-4 grid gap-3">
      <li>
        1. Trong Scratch, mở mục <strong>Tập tin</strong>, chọn{" "}
        <strong>Lưu về máy tính của bạn</strong>.
      </li>
      <li>
        2. Máy lưu một tệp có đuôi <span className="font-ma">.sb3</span>, thường nằm trong thư mục{" "}
        <strong>Downloads</strong>.
      </li>
      <li>3. Chọn tệp đó ở bên dưới rồi nộp. Chỉ thầy cô chấm bài mới mở được.</li>
    </ol>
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
            className="mt-2 inline-block border border-(--tren-quyt) bg-(--manh-video) px-4 py-1 text-(--tren-quyt)"
          >
            Chia sẻ
          </p>
          <span className="sr-only">Chia sẻ</span>
        </li>
        <li>
          <p>2. Chép cả dòng địa chỉ ở trên cùng trình duyệt. Nó trông như thế này:</p>
          <p className="mt-2 max-w-full border border-muc bg-giay px-3 py-2 wrap-anywhere">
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
      <p className="mt-5 border-t border-ke pt-4">
        Dự án đã chia sẻ thì ai cũng xem được. Đừng ghi họ tên thật, tên trường hay số điện thoại
        vào trong đó.
      </p>
    </>
  );
}
