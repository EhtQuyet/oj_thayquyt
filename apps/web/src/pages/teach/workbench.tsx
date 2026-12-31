import { BotQuyt, Button, MenuIcon, type MenuIconName } from "@thayquyt/ui";
import { type KeyboardEvent, type ReactNode, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { useAssistantStatus } from "../../lib/assistant.ts";
import { DeskHead } from "../../page-head.tsx";
import { TaskFailure, type useTask } from "../../task.tsx";
import { AiTag } from "./ai-draft.tsx";

/** Phần nào của bài đang mở, và phần nào AI vừa điền mà chưa lưu. */
export function usePanes<Id extends string>(
  /** Mỗi phần giữ những ô nào, để lưu hỏng thì mở đúng phần có ô sai. */
  fields: Record<Id, string[]>,
  first: NoInfer<Id>,
) {
  const [active, open] = useState<Id>(first);
  const [byAi, markAi] = useState<Id[]>([]);
  const ids = Object.keys(fields) as Id[];
  const holds = (id: Id, path: string) =>
    fields[id].some((name) => path === name || path.startsWith(`${name}.`));
  return {
    ids,
    active,
    open,
    byAi,
    markAi,
    holds,
    /** Mở phần chứa ô này. */
    reveal(path: string) {
      const id = ids.find((one) => holds(one, path));
      if (id) open(id);
    },
  };
}
export type Panes<Id extends string> = ReturnType<typeof usePanes<Id>>;

export interface Pane {
  label: string;
  body: ReactNode;
  /** Số đứng sau tên phần, ví dụ số câu. */
  count?: ReactNode;
  /** Không có cũng xuất bản được. */
  optional?: boolean;
}
export interface Todo<Id extends string> {
  pane: Id;
  message: string;
}

/** Mũi tên trái phải đi giữa các thẻ, như thanh thẻ của hệ điều hành. */
function moveTab(event: KeyboardEvent<HTMLElement>) {
  const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
  if (step === 0) return;
  const all = [...event.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")];
  const next = all[(all.findIndex((t) => t === event.target) + step + all.length) % all.length];
  next?.focus();
  next?.click();
}

/**
 * Bàn soạn dùng chung cho bài học, bài code, dự án Scratch, trắc nghiệm và khoá học.
 * Đầu trang có trạng thái và nút xuất bản, dưới là thanh phần kèm nút lưu, bên phải là
 * màn hình học sinh hoặc khung AI. Mỗi lúc chỉ mở một phần nên không phải cuộn dài.
 */
export function Workbench<Id extends string>({
  title,
  icon,
  back,
  lead,
  actions,
  notices,
  panes,
  parts,
  todos = [],
  errors = {},
  save,
  preview,
  ai,
  frame = (body) => body,
}: {
  title: string;
  icon?: MenuIconName;
  back: { to: string; label: string };
  lead: ReactNode;
  /** Các nút xuất bản. */
  actions?: ReactNode;
  /** Lời nhắn của người duyệt, lỗi khi xuất bản. */
  notices?: ReactNode;
  panes: Panes<Id>;
  parts: Record<Id, Pane>;
  /** Việc còn thiếu trước khi xuất bản. */
  todos?: Todo<Id>[];
  errors?: Record<string, string>;
  /** null: bài này chỉ xem được. */
  save: {
    form: string;
    label: string;
    busy: boolean;
    unsaved: boolean;
    /** Câu thay cho "Đã lưu" khi chưa sửa gì. */
    idle?: string;
    failure: ReturnType<typeof useTask>["failure"];
  } | null;
  preview: ReactNode;
  /** Khung AI; null khi bài không sửa được. */
  ai: ReactNode;
  /** Bọc các phần trong một form chung. */
  frame?: (body: ReactNode) => ReactNode;
}) {
  const wantsAi = useSearchParams()[0].has("ai");
  const status = useAssistantStatus();
  const [chosen, setChosen] = useState<"xem" | "ai">(wantsAi ? "ai" : "xem");
  const aside = useRef<HTMLElement>(null);
  const hasAi = status !== null && ai !== null;
  const side = hasAi ? chosen : "xem";
  const wrong = Object.keys(errors);
  const stateOf = (id: Id) =>
    wrong.some((path) => panes.holds(id, path))
      ? { den: "do", text: "có ô cần sửa" }
      : todos.some((t) => t.pane === id)
        ? { den: undefined, text: "còn thiếu" }
        : { den: "xanh", text: "đủ" };

  return (
    <>
      <DeskHead
        title={title}
        icon={icon}
        back={back}
        lead={lead}
        actions={
          <>
            {hasAi && (
              <button
                type="button"
                className="tq-nut gap-2 lg:hidden"
                data-kieu="ai"
                onClick={() => {
                  setChosen("ai");
                  requestAnimationFrame(() => aside.current?.scrollIntoView({ block: "start" }));
                }}
              >
                <MenuIcon name="chat" />
                Soạn với AI
              </button>
            )}
            {actions}
          </>
        }
      />
      {notices}
      {todos.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-muc-nhat">Còn thiếu để xuất bản:</p>
          <ul className="flex flex-wrap gap-x-4">
            {todos.map(({ pane, message }) => (
              <li key={message}>
                <button
                  type="button"
                  className="min-h-9 cursor-pointer text-left underline underline-offset-4 pointer-coarse:min-h-11"
                  onClick={() => panes.open(pane)}
                >
                  {message}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="tq-khung tq-thanh-soan">
        <div role="tablist" aria-label="Các phần" onKeyDown={moveTab}>
          {panes.ids.map((id) => {
            const { label, count, optional } = parts[id];
            const state = stateOf(id);
            const here = id === panes.active;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                id={`the-${id}`}
                aria-controls={`phan-${id}`}
                aria-selected={here}
                tabIndex={here ? 0 : -1}
                onClick={() => panes.open(id)}
              >
                {!(optional && state.den !== "do") && (
                  <span aria-hidden="true" className="tq-led" data-den={state.den} />
                )}
                {label}
                {count !== undefined && <span className="tq-so-muc">{count}</span>}
                {panes.byAi.includes(id) && <AiTag />}
                {!optional && <span className="sr-only">, {state.text}</span>}
              </button>
            );
          })}
        </div>
        {save && (
          <div className="flex shrink-0 items-center gap-4">
            <p role="status" className="text-sm text-muc-nhat max-sm:sr-only">
              {wrong.length > 0
                ? "Có ô cần sửa"
                : save.unsaved
                  ? "Chưa lưu"
                  : (save.idle ?? "Đã lưu")}
            </p>
            <Button
              type="submit"
              form={save.form}
              title="Ctrl+S"
              variant={save.unsaved ? "primary" : "secondary"}
              // Màn hẹp: đã lưu rồi thì nhường chỗ cho các thẻ.
              className={save.unsaved ? "" : "max-sm:hidden"}
              disabled={!save.unsaved || save.busy}
            >
              {save.busy ? "Đang lưu" : save.label}
            </Button>
          </div>
        )}
        {save?.failure && (
          <div className="w-full pb-2">
            <TaskFailure failure={save.failure} />
          </div>
        )}
      </div>
      <div className="mt-4 grid items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(21rem,1fr)]">
        <div className="min-w-0">
          {frame(
            panes.ids.map((id) => (
              <div
                key={id}
                role="tabpanel"
                id={`phan-${id}`}
                aria-labelledby={`the-${id}`}
                hidden={id !== panes.active}
              >
                {panes.byAi.includes(id) && (
                  <p className="mb-3 flex items-start gap-2.5 rounded-md bg-nang-ai px-4 py-2.5">
                    <AiTag /> AI vừa soạn phần này. Đọc lại rồi mới lưu.
                  </p>
                )}
                {parts[id].body}
              </div>
            )),
          )}
        </div>
        <aside
          ref={aside}
          aria-label="Bên cạnh"
          className={`tq-soan-ben ${side === "ai" ? "max-lg:order-first" : ""}`}
        >
          {hasAi && (
            <div
              role="tablist"
              aria-label="Cột bên cạnh"
              className="tq-ben-the"
              onKeyDown={moveTab}
            >
              <button
                type="button"
                role="tab"
                id="the-xem"
                aria-controls="ben-xem"
                aria-selected={side === "xem"}
                tabIndex={side === "xem" ? 0 : -1}
                onClick={() => setChosen("xem")}
              >
                Học sinh thấy
              </button>
              <button
                type="button"
                role="tab"
                id="the-ai"
                aria-controls="ben-ai"
                aria-selected={side === "ai"}
                tabIndex={side === "ai" ? 0 : -1}
                data-ai
                onClick={() => setChosen("ai")}
              >
                <BotQuyt /> Soạn với AI
              </button>
            </div>
          )}
          <div id="ben-xem" hidden={side !== "xem"}>
            {preview}
          </div>
          {hasAi && (
            <div id="ben-ai" role="tabpanel" aria-labelledby="the-ai" hidden={side !== "ai"}>
              {ai}
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
