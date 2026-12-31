import type { CourseAction, CourseStatus } from "@thayquyt/contracts";
import { Button, TextAreaField, useConfirm } from "@thayquyt/ui";
import { type FormEvent, type ReactNode, useState } from "react";
import { Link } from "react-router";
import { Lamp } from "../../lamp.tsx";
import { options, STATUSES } from "../../lib/course-labels.ts";
import { TaskFailure, useTask } from "../../task.tsx";

const LAMPS: Record<CourseStatus, "vang" | "xanh" | undefined> = {
  draft: undefined,
  review: "vang",
  published: "xanh",
  archived: undefined,
};

export function StatusLamp({ status }: { status: CourseStatus }) {
  return <Lamp den={LAMPS[status]}>{STATUSES[status]}</Lamp>;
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
    <nav aria-label="Trạng thái" className="tq-loc-nhanh">
      {tabs.map(({ value, label, count }) => (
        <Link
          key={value}
          to={value ? `?trang-thai=${value}` : "?"}
          aria-current={value === (wanted ?? "") ? "true" : undefined}
          className="tq-muc-loc"
        >
          {label}
          <span className="tq-so-muc">{count}</span>
        </Link>
      ))}
    </nav>
  );
}

/** Bài đang ở đâu, và học sinh có đang thấy bản cũ hơn không. */
export function Standing({
  status,
  liveVersion,
  children,
}: {
  status: CourseStatus;
  liveVersion: number | null;
  /** Các liên kết đi kèm. */
  children?: ReactNode;
}) {
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
      <StatusLamp status={status} />
      {liveVersion !== null && status !== "published" && status !== "archived" && (
        <span>Học sinh đang thấy bản {liveVersion}</span>
      )}
      {children}
    </div>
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

/** Các nút đưa bài đi duyệt, xuất bản, cất đi; kèm lời nhắn của người duyệt. */
export function usePublish({
  status,
  actions,
  reviewNote,
  unsaved,
  archive,
  send,
}: {
  status: CourseStatus;
  actions: CourseAction[];
  reviewNote: string | null;
  /** Còn phần chưa lưu thì chưa gửi đi được. */
  unsaved: boolean;
  archive: { title: string; text: string };
  send: (action: CourseAction, note?: string) => Promise<void>;
}) {
  const { busy, failure, run } = useTask();
  const [ask, dialog] = useConfirm();
  const [rejecting, setRejecting] = useState(false);

  const act = (action: CourseAction, note?: string) =>
    run(async () => {
      await send(action, note);
      setRejecting(false);
    });
  async function press(action: CourseAction) {
    if (action === "reject") return setRejecting(true);
    if (action === "archive" && !(await ask({ ...archive, action: "Cất đi" }))) return;
    await act(action);
  }
  function sendBack(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void act("reject", String(new FormData(event.currentTarget).get("note")));
  }

  const buttons = actions.toReversed().map((action) => {
    const main = action === "submit" || action === "publish";
    return (
      <Button
        key={action}
        icon={action === "archive" || action === "reject" ? "close" : "edit"}
        // Còn chưa lưu thì nút lưu mới là việc chính, đừng để hai nút cam cùng lúc.
        variant={main && !unsaved ? "primary" : "secondary"}
        disabled={busy || (main && unsaved)}
        title={main && unsaved ? "Lưu trước rồi mới gửi đi được" : undefined}
        onClick={() => void press(action)}
      >
        {ACTIONS[action]}
      </Button>
    );
  });
  const asking = rejecting && actions.includes("reject");
  const notices = (
    <>
      {dialog}
      {(reviewNote || asking || failure) && (
        <div className="tq-khung mt-4 grid gap-4 p-4">
          {reviewNote && (
            <div>
              <p className="font-semibold">Người duyệt nhắn</p>
              <p className="mt-1 whitespace-pre-line text-but-do wrap-anywhere">{reviewNote}</p>
            </div>
          )}
          {asking && (
            <form onSubmit={sendBack} className="grid gap-3">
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
          <TaskFailure failure={failure} />
        </div>
      )}
    </>
  );
  /** Đang soạn hoặc chờ duyệt thì mới cần nhắc chỗ thiếu. */
  return { buttons, notices, checking: status === "draft" || status === "review" };
}
