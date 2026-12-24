import {
  type DraftBody,
  draftBodySchema,
  type DraftKind,
  type DraftLevel,
  type Drafts,
  MAX_BRIEF,
} from "@thayquyt/contracts";
import { Button, Chips, Icon, TextAreaField } from "@thayquyt/ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { fieldErrors } from "../../lib/api.ts";
import { requestDraft, useAssistantStatus } from "../../lib/assistant.ts";
import { useSession } from "../../lib/session.ts";
import { TaskFailure, useTask } from "../../task.tsx";

const LEVELS: { value: DraftLevel; label: string }[] = [
  { value: "primary", label: "Tiểu học" },
  { value: "lower", label: "THCS" },
  { value: "upper", label: "THPT" },
];
/** Nhớ cấp đã chọn lần trước trong phiên này; mỗi người thường chỉ dạy một hai cấp. */
let lastLevel: DraftLevel = "lower";

type Options<K extends DraftKind> = Omit<
  Extract<DraftBody, { kind: K }>,
  "kind" | "brief" | "title" | "level"
>;
interface Done {
  text: string;
  warnings?: string[];
  /** Trả bản nháp về như trước khi AI điền. */
  undo?: () => void;
}

/** Đường dẫn mở trang soạn với khung AI đã bật sẵn. */
export const withAi = (path: string) => `${path}?ai=1`;

/** Khung "Soạn nhanh bằng AI" đứng trên đầu mỗi trang soạn. AI chỉ điền vào bản nháp, không tự lưu. */
export function AiDraft<K extends DraftKind>({
  kind,
  title,
  about,
  placeholder,
  options,
  children,
  onDraft,
}: {
  kind: K;
  title: string;
  /** Nói rõ AI sẽ điền những gì. */
  about: string;
  placeholder: string;
  options: Options<K>;
  /** Các lựa chọn riêng của loại này. */
  children?: ReactNode;
  onDraft: (draft: Drafts[K]) => Done;
}) {
  const status = useAssistantStatus();
  const session = useSession();
  const [open, setOpen] = useState(useSearchParams()[0].has("ai"));
  const [brief, setBrief] = useState("");
  const [level, setLevel] = useState(lastLevel);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<Done | null>(null);
  const { busy, failure, run } = useTask();
  // Thầy cô có thể sửa tiếp trong lúc AI đang soạn, nên khi xong phải điền vào bản mới nhất.
  const latest = useRef(onDraft);
  const here = useRef(true);
  useEffect(() => {
    latest.current = onDraft;
  });
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);

  if (!status) return null;
  if (!status.ready) {
    const boss = session.status === "user" && session.user.roles.includes("admin");
    return (
      <p className="mt-5 text-sm text-muc-nhat">
        AI soạn nhanh đang tắt.{" "}
        {boss ? (
          <Link to="/quan-tri/bot">Bật ở trang Bot hỏi đáp</Link>
        ) : (
          "Muốn dùng thì nhờ quản trị viên bật bot hỏi đáp."
        )}
      </p>
    );
  }

  async function send() {
    const parsed = draftBodySchema.safeParse({ kind, title, brief, level, ...options });
    if (!parsed.success) {
      const next = fieldErrors(
        parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      );
      return setErrors(next);
    }
    setErrors({});
    setDone(null);
    lastLevel = level;
    await run(async () => {
      const draft = await requestDraft<K>(kind, parsed.data);
      if (here.current) setDone(latest.current(draft));
    });
  }

  return (
    <section aria-label="Soạn nhanh bằng AI" className="tq-khung mt-5 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 flex-1 basis-60">
          <h2 className="text-lg">Soạn nhanh bằng AI</h2>
          <p className="text-sm text-muc-nhat">{about}</p>
        </div>
        <Button
          variant="secondary"
          className="gap-2"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {!open && <Icon name="bolt" />}
          {open ? "Thu gọn" : "Mở khung soạn"}
        </Button>
      </div>
      {open && (
        <form
          noValidate
          aria-label="Yêu cầu cho AI"
          className="mt-4 grid gap-5 border-t border-ke pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <TextAreaField
            name="brief"
            label="Muốn soạn gì"
            hint="Càng rõ càng đúng ý: chủ đề, các em đã học tới đâu, cần nhấn vào chỗ nào."
            placeholder={placeholder}
            rows={3}
            maxLength={MAX_BRIEF}
            className="tq-tu-gian"
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            error={errors.brief}
          />
          <div className="flex flex-wrap items-start gap-x-8 gap-y-5">
            <Chips
              name="ai-level"
              legend="Dành cho"
              options={LEVELS}
              value={level}
              onChange={(v) => setLevel(v as DraftLevel)}
            />
            {children}
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Button type="submit" variant="secondary" disabled={busy || status.remaining === 0}>
              {busy ? "Đang soạn" : done ? "Soạn lại" : "Soạn nháp"}
            </Button>
            <p className="min-w-0 flex-1 basis-60 text-sm text-muc-nhat">
              {busy ? (
                <Waiting />
              ) : (
                `Còn ${status.remaining} lượt hôm nay. Đừng ghi tên hay thông tin riêng của học sinh.`
              )}
            </p>
          </div>
          <TaskFailure failure={failure} />
        </form>
      )}
      {done && (
        <div role="status" className="mt-4 grid gap-3 border-t border-ke pt-4">
          <p className="font-medium">{done.text}</p>
          {done.warnings && done.warnings.length > 0 && (
            <ul className="tq-bao">
              {done.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
          {done.undo && (
            <Button
              variant="secondary"
              className="justify-self-start"
              onClick={() => {
                done.undo?.();
                setDone(null);
              }}
            >
              Bỏ bản AI soạn
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

function Waiting() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return <>Đã {seconds} giây. Thường mất dưới hai phút, thầy cô cứ làm việc khác trên trang này.</>;
}

/** Hai nút ở form tạo mới: tạo thường, hoặc tạo rồi mở luôn khung AI. */
export function useCreateWithAi() {
  const ready = useAssistantStatus()?.ready ?? false;
  const chosen = useRef(false);
  return {
    /** Đường dẫn cần mở sau khi tạo. */
    next: (path: string) => (chosen.current ? withAi(path) : path),
    plain: () => void (chosen.current = false),
    aiButton: (pending: boolean) =>
      ready && (
        <Button
          type="submit"
          variant="secondary"
          disabled={pending}
          onClick={() => void (chosen.current = true)}
        >
          Tạo rồi soạn bằng AI
        </Button>
      ),
  };
}
