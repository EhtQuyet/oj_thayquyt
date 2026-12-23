import type { CourseAction, CourseStatus } from "@thayquyt/contracts";
import { Button, TextAreaField, useConfirm } from "@thayquyt/ui";
import { type FormEvent, type ReactNode, useState } from "react";
import { Link } from "react-router";
import { options, STATUSES } from "../../lib/course-labels.ts";
import { TaskFailure, useTask } from "../../task.tsx";
import type { Check } from "./readiness.ts";

const LAMPS: Record<CourseStatus, string | undefined> = {
  draft: undefined,
  review: "vang",
  published: "xanh",
  archived: undefined,
};

export function StatusLamp({ status }: { status: CourseStatus }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="tq-led" data-den={LAMPS[status]} />
      {STATUSES[status]}
    </span>
  );
}

/** Hàng lọc theo trạng thái, chỉ hiện trạng thái đang có thứ gì đó. Mục đang chọn nằm trên URL. */
export function StatusTabs({
  items,
  wanted,
}: {
  items: { status: CourseStatus }[];
  wanted: string | null;
}) {
  const tabs = [
    { value: "", label: "Tất cả", count: items.length },
    ...options(STATUSES).map((o) => ({
      ...o,
      count: items.filter((c) => c.status === o.value).length,
    })),
  ].filter((t) => t.value === "" || t.count > 0);
  return (
    <nav aria-label="Trạng thái" className="flex flex-wrap gap-x-6 border-b-3 border-ke">
      {tabs.map(({ value, label, count }) => (
        <Link
          key={value}
          to={value ? `?trang-thai=${value}` : "?"}
          aria-current={value === (wanted ?? "") ? "true" : undefined}
          className="tq-muc-loc"
        >
          {label} ({count})
        </Link>
      ))}
    </nav>
  );
}

const STAGES: CourseStatus[] = ["draft", "review", "published"];

/** Đang ở chặng nào trên đường từ xưởng ra tay học sinh. */
export function Track({
  status,
  liveVersion,
}: {
  status: CourseStatus;
  liveVersion: number | null;
}) {
  if (status === "archived") {
    return <p className="mt-3 text-lg">Đã cất. Học sinh không thấy.</p>;
  }
  return (
    <>
      <ol className="mt-4 flex flex-wrap gap-x-7 gap-y-2" aria-label="Chặng xuất bản">
        {STAGES.map((stage) => {
          const here = stage === status;
          return (
            <li
              key={stage}
              aria-current={here ? "step" : undefined}
              className={`flex items-center gap-2 ${here ? "text-muc" : "text-muc-nhat"}`}
            >
              <span
                className="tq-led"
                data-den={here ? (stage === "published" ? "xanh" : "vang") : undefined}
              />
              {STATUSES[stage]}
            </li>
          );
        })}
      </ol>
      {liveVersion !== null && status !== "published" && (
        <p className="mt-2 text-muc-nhat">
          Học sinh vẫn đang thấy bản {liveVersion} cho tới khi bạn xuất bản lại.
        </p>
      )}
    </>
  );
}

const ACTIONS: Record<CourseAction, string> = {
  submit: "Gửi duyệt",
  withdraw: "Rút lại để sửa",
  reject: "Trả lại",
  publish: "Xuất bản",
  archive: "Cất đi",
  restore: "Lấy ra soạn tiếp",
};

interface Props {
  status: CourseStatus;
  actions: CourseAction[];
  reviewNote: string | null;
  checks: Check[];
  /** Lời nhắc khi còn phần chưa lưu; có nó thì chưa gửi đi được. */
  unsaved: string | undefined;
  ready: string;
  archive: { title: string; text: string };
  send: (action: CourseAction, note?: string) => Promise<void>;
  children?: ReactNode;
}

/** Bàn phóng: dãy đèn kiểm tra trước khi xuất bản, giống dãy đèn chấm bài của học sinh. */
export function Launch(props: Props) {
  const { status, actions, reviewNote, checks, unsaved, ready, archive, send, children } = props;
  const { busy, failure, run } = useTask();
  const [ask, dialog] = useConfirm();
  const [rejecting, setRejecting] = useState(false);
  // Đèn chưa đạt chỉ chuyển đỏ sau khi bấm gửi, như bài nộp bị chấm sai.
  const [judged, setJudged] = useState(false);
  const missing = checks.filter((c) => !c.ok);
  const checking = status === "draft" || status === "review";

  async function act(action: CourseAction, note?: string) {
    setJudged(action === "submit" || action === "publish");
    await run(async () => {
      await send(action, note);
      setRejecting(false);
    });
  }
  async function press(action: CourseAction) {
    if (action === "reject") return setRejecting(true);
    if (action === "archive" && !(await ask({ ...archive, action: "Cất đi" }))) return;
    await act(action);
  }
  function sendBack(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void act("reject", String(new FormData(event.currentTarget).get("note")));
  }

  return (
    <section aria-label="Xuất bản" className="tq-khung mt-6">
      {dialog}
      {checking && (
        <ol
          aria-label="Kiểm tra trước khi xuất bản"
          className="grid grid-cols-2 border-b-3 border-ke sm:grid-cols-5"
        >
          {checks.map(({ name, ok }) => (
            <li
              key={name}
              className="tq-den px-2 text-center max-sm:border-b max-sm:last:col-span-2"
              data-test={ok ? "ACCEPTED" : judged ? "WRONG_ANSWER" : undefined}
            >
              {name}
              <span className="sr-only">{ok ? ": đạt" : ": còn thiếu"}</span>
            </li>
          ))}
        </ol>
      )}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4 p-4">
        <div className="min-w-0 flex-1 basis-60">
          {checking && (
            <p>
              {unsaved ?? missing[0]?.todo ?? ready}
              {!unsaved && missing.length > 1 && (
                <span className="text-muc-nhat"> Còn {missing.length} đèn chưa sáng.</span>
              )}
            </p>
          )}
          {children}
        </div>
        <div className="flex flex-wrap gap-3">
          {actions.toReversed().map((action) => {
            const main = action === "submit" || action === "publish";
            return (
              <Button
                key={action}
                variant={main ? "primary" : "secondary"}
                disabled={busy || (main && unsaved !== undefined)}
                onClick={() => void press(action)}
              >
                {ACTIONS[action]}
              </Button>
            );
          })}
        </div>
      </div>
      {reviewNote && (
        <div className="border-t-3 border-ke p-4">
          <p>Người duyệt nhắn</p>
          <p className="mt-1 whitespace-pre-line text-but-do wrap-anywhere">{reviewNote}</p>
        </div>
      )}
      {rejecting && actions.includes("reject") && (
        <form onSubmit={sendBack} className="grid gap-3 border-t-3 border-ke p-4">
          <TextAreaField name="note" label="Cần sửa gì?" rows={3} maxLength={1000} required />
          <div className="flex flex-wrap gap-3">
            <Button type="submit" variant="danger" disabled={busy}>
              Trả lại cho giáo viên
            </Button>
            <Button variant="secondary" onClick={() => setRejecting(false)}>
              Thôi
            </Button>
          </div>
        </form>
      )}
      {failure && (
        <div className="border-t-3 border-ke px-4 pb-4">
          <TaskFailure failure={failure} />
        </div>
      )}
    </section>
  );
}
