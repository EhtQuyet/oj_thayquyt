import { Button } from "@thayquyt/ui";
import { type KeyboardEvent, type ReactNode, type SubmitEvent, useRef, useState } from "react";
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
}: {
  initial: Item;
  schema: S;
  send: (content: z.output<S>) => Promise<Item>;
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
      setErrors(next);
      const first = [...(form.current?.elements ?? [])].find(
        (el) => (el.getAttribute("name") ?? "") in next,
      );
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

  const formProps = {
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
  };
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
        <h2 className="text-2xl">{title}</h2>
        {note && <p className="mt-1 text-muc-nhat">{note}</p>}
      </div>
      {children}
    </section>
  );
}

/** Cột bên phải: đúng thứ học sinh sẽ đọc, đổi theo từng chữ đang gõ. */
export function StudentPreview({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section
      aria-labelledby="xem-thu"
      tabIndex={0}
      className="tq-khung min-w-0 self-start px-5 pb-5 lg:sticky lg:top-[calc(var(--dau)+1rem)] lg:max-h-[calc(100dvh-var(--dau)-2rem)] lg:overflow-y-auto"
    >
      <p id="xem-thu" className="border-b border-ke py-3 text-muc-nhat">
        Học sinh sẽ thấy
      </p>
      <h2 className="my-5 text-3xl wrap-anywhere">{title || "Chưa có tên"}</h2>
      {children}
    </section>
  );
}
