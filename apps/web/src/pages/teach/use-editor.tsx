import { TOTAL_POINTS } from "@thayquyt/contracts";
import { Button } from "@thayquyt/ui";
import {
  type KeyboardEvent,
  type ReactNode,
  type SubmitEvent,
  useId,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import type { z } from "zod";
import { fieldErrors } from "../../lib/api.ts";
import { useLeaveGuard } from "../../lib/use-leave-guard.tsx";
import { TaskFailure, useTask } from "../../task.tsx";

export type Errors = Record<string, string>;

export const replaceAt = <T,>(list: T[], index: number, change: Partial<T>) =>
  list.map((item, i) => (i === index ? { ...item, ...change } : item));
export const removeAt = <T,>(list: T[], index: number) => list.filter((_, i) => i !== index);

/** Bản nháp của một bài đang soạn: kiểm tra bằng schema của API, lưu cả bài một lần. */
export function useEditor<Item extends Draft, Draft extends object, S extends z.ZodType>({
  initial,
  schema,
  send,
  onInvalid,
}: {
  initial: Item;
  schema: S;
  send: (content: z.output<S>) => Promise<Item>;
  /** Mở phần chứa ô sai đầu tiên, để đặt con trỏ vào đó được. */
  onInvalid?: (path: string) => void;
}) {
  const [item, setItem] = useState(initial);
  /** Nội dung đang sửa; null khi mọi thứ đã lưu. */
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const { busy, failure, run } = useTask();
  const form = useRef<HTMLFormElement>(null);
  const leaveDialog = useLeaveGuard(draft !== null);
  const content: Draft = draft ?? item;

  async function save() {
    if (!draft || busy) return;
    const parsed = schema.safeParse(draft);
    if (!parsed.success) {
      const next = fieldErrors(
        parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      );
      // Vẽ lỗi ra trước: câu hỏi có lỗi tự mở lúc này, ô của nó mới có trên trang.
      flushSync(() => setErrors(next));
      const first = [...(form.current?.elements ?? [])].find(
        (el) => (el.getAttribute("name") ?? "") in next,
      );
      flushSync(() => onInvalid?.(first?.getAttribute("name") ?? Object.keys(next)[0] ?? ""));
      if (first instanceof HTMLElement) first.focus();
      return;
    }
    setErrors({});
    await run(async () => {
      setItem(await send(parsed.data));
      // Người soạn có thể đã gõ tiếp trong lúc chờ; phần đó vẫn là chưa lưu.
      setDraft((now) => (now === draft ? null : now));
    });
  }

  const formId = useId();
  const formProps = {
    id: formId,
    ref: form,
    noValidate: true,
    onSubmit(e: SubmitEvent) {
      e.preventDefault();
      void save();
    },
    onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void save();
      }
    },
  };
  const saveBar = (
    <div className="tq-khung sticky top-[calc(var(--dau)+0.5rem)] z-10 flex flex-wrap items-center gap-x-5 px-4 py-2">
      <Button type="submit" variant="secondary" disabled={!draft || busy}>
        {busy ? "Đang lưu" : "Lưu bài"}
      </Button>
      <p role="status">
        {Object.keys(errors).length > 0 ? "Có ô cần sửa" : draft ? "Chưa lưu" : "Đã lưu"}
      </p>
      <TaskFailure failure={failure} />
    </div>
  );
  return {
    item,
    setItem,
    content,
    unsaved: draft !== null,
    errors,
    edit: (change: Partial<Draft>) => setDraft({ ...content, ...change }),
    /** Sửa dựa trên bản mới nhất, dùng cho việc bấm sau khi nội dung đã đổi. */
    update: (change: (now: Draft) => Partial<Draft>) =>
      setDraft((now) => ({ ...(now ?? item), ...change(now ?? item) })),
    leaveDialog,
    formProps,
    saveBar,
    /** Cho nút lưu nằm ngoài form. */
    save: { form: formId, label: "Lưu bài", busy, unsaved: draft !== null, failure },
  };
}

type Failure = ReturnType<typeof useTask>["failure"];

/** Thanh đứng yên khi cuộn: đang thiếu gì, nút lưu, và việc của cả trang ở `children`. */
export function EditBar({
  note,
  save,
  failure,
  children,
}: {
  note: string;
  save: { form: string; busy: boolean; unsaved: boolean; failure: Failure };
  failure: Failure;
  children?: ReactNode;
}) {
  return (
    <div className="tq-khung tq-thanh-soan px-4 sm:px-5">
      <p role="status" className="min-w-0 flex-1 basis-60 py-2">
        {note}
      </p>
      <div className="flex flex-wrap items-center gap-2 py-1">
        <Button
          type="submit"
          form={save.form}
          title="Ctrl+S"
          variant={save.unsaved ? "primary" : "secondary"}
          disabled={!save.unsaved || save.busy}
        >
          {save.busy ? "Đang lưu" : "Lưu thay đổi"}
        </Button>
        {children}
      </div>
      <TaskFailure failure={save.failure ?? failure} />
    </div>
  );
}

export function Part({
  title,
  note,
  children,
}: {
  title: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="tq-khung grid min-w-0 grid-cols-1 gap-5 p-5">
      <div>
        <h2 className="text-xl">{title}</h2>
        {note && <p className="mt-0.5 text-sm text-muc-nhat">{note}</p>}
      </div>
      {children}
    </section>
  );
}

/** Tổng điểm đã chia trên 100, kèm chữ nói còn thiếu hay dư. */
export function PointsBar({ total }: { total: number }) {
  const left = TOTAL_POINTS - total;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <div
        aria-hidden="true"
        className="tq-thanh flex-1 basis-40"
        data-lech={left !== 0 || undefined}
      >
        <span style={{ width: `${Math.min(100, (total / TOTAL_POINTS) * 100)}%` }} />
      </div>
      <p className="text-sm">
        Đã chia {total} trên {TOTAL_POINTS} điểm.
        {left !== 0 && ` ${left > 0 ? `Còn thiếu ${left}` : `Dư ${-left}`}.`}
      </p>
    </div>
  );
}

/** Cột bên phải: đúng thứ học sinh sẽ đọc, đổi theo từng chữ đang gõ. */
export function StudentPreview({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-labelledby="xem-thu" className="tq-khung min-w-0 px-5 pb-5">
      <p id="xem-thu" className="border-b border-ke py-2.5 text-sm text-muc-nhat">
        Học sinh sẽ thấy, đổi ngay khi gõ
      </p>
      <h2 className="mt-4 mb-4 text-2xl wrap-anywhere">{title || "Chưa có tên"}</h2>
      {children}
    </section>
  );
}
