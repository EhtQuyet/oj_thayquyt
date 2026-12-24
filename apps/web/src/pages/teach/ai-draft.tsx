import {
  type DraftBody,
  draftBodySchema,
  type DraftKind,
  type DraftLevel,
  type Drafts,
  MAX_BRIEF,
} from "@thayquyt/contracts";
import { BotQuyt, Button, Chips, Icon, TextAreaField } from "@thayquyt/ui";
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

/** Dấu gắn vào mọi thứ do AI làm ra, ở đâu cũng một kiểu. */
export const AiTag = () => <span className="tq-ai-dau">AI</span>;

/**
 * Máy soạn bằng AI: màn tối, quýt máy, đèn trạng thái, để biết ngay đang làm việc với AI.
 * AI chỉ điền vào bản nháp, không tự lưu.
 */
export function AiDraft<K extends DraftKind>({
  kind,
  title,
  about,
  makes,
  ideas,
  placeholder,
  options,
  children,
  result,
  fold = false,
  onDraft,
}: {
  kind: K;
  title: string;
  /** AI thay hay nối thêm vào nội dung đang có. */
  about: string;
  /** Những phần AI sẽ viết. */
  makes: string[];
  /** Yêu cầu mẫu, bấm là điền vào ô. */
  ideas: string[];
  placeholder: string;
  options: Options<K>;
  /** Các lựa chọn riêng của loại này. */
  children?: ReactNode;
  /** Kết quả cần xem trước, nằm ngay trong khung. */
  result?: ReactNode;
  /** Thu gọn được, dùng khi khung đứng trên đầu trang chứ không ở cột bên. */
  fold?: boolean;
  onDraft: (draft: Drafts[K]) => Done;
}) {
  const status = useAssistantStatus();
  const session = useSession();
  const wanted = useSearchParams()[0].has("ai");
  const [open, setOpen] = useState(!fold || wanted);
  const [brief, setBrief] = useState("");
  const [level, setLevel] = useState(lastLevel);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<Done | null>(null);
  const { busy, failure, run } = useTask();
  // Thầy cô có thể sửa tiếp trong lúc AI đang soạn, nên khi xong phải điền vào bản mới nhất.
  const latest = useRef(onDraft);
  const here = useRef(true);
  const answer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    latest.current = onDraft;
  });
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);

  // Kết quả nằm dưới các lựa chọn, kéo ra cho thấy ngay khi AI viết xong.
  useEffect(() => {
    if (done) answer.current?.scrollIntoView?.({ block: "nearest" });
  }, [done]);

  if (!status) return null;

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

  const boss = session.status === "user" && session.user.roles.includes("admin");
  const lamp = !status.ready || failure ? "do" : busy ? "vang" : "xanh";
  const stage = busy ? "chay" : done ? "xong" : undefined;
  return (
    <section
      aria-label="Soạn với AI"
      className="tq-ai tq-dem tq-khung"
      data-chay={busy || undefined}
    >
      <header>
        <span className="tq-hoi-mat">
          <BotQuyt />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-lg">
            Quýt soạn bài <AiTag />
          </h2>
          <p className="flex items-center gap-2 text-sm text-muc-nhat">
            <span className="tq-led" data-den={lamp} />
            {!status.ready
              ? "Đang tắt"
              : busy
                ? "Đang soạn"
                : `Sẵn sàng, còn ${status.remaining} lượt hôm nay`}
          </p>
        </div>
        {fold && (
          <Button variant="secondary" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? "Thu gọn" : "Soạn với AI"}
          </Button>
        )}
      </header>
      {open && !status.ready && (
        <p className="px-5 pb-5">
          {boss ? (
            <Link to="/quan-tri/bot">Bật AI ở trang Bot hỏi đáp</Link>
          ) : (
            "Muốn dùng thì nhờ quản trị viên bật bot hỏi đáp."
          )}
        </p>
      )}
      {open && status.ready && (
        <div className="grid min-w-0 grid-cols-1 gap-5 px-5 pb-5">
          <form
            noValidate
            aria-label="Yêu cầu cho AI"
            className="grid min-w-0 grid-cols-1 gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <div>
              <TextAreaField
                name="brief"
                label="Muốn soạn gì"
                placeholder={placeholder}
                rows={4}
                maxLength={MAX_BRIEF}
                className="tq-tu-gian"
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
                error={errors.brief}
              />
              {brief === "" && (
                <ul aria-label="Yêu cầu mẫu" className="tq-ai-mau">
                  {ideas.map((idea) => (
                    <li key={idea}>
                      <button type="button" title={idea} onClick={() => setBrief(idea)}>
                        {idea}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
              <Chips
                name="ai-level"
                legend="Dành cho"
                options={LEVELS}
                value={level}
                onChange={(v) => setLevel(v as DraftLevel)}
              />
              {children}
            </div>
            <button
              type="submit"
              className="tq-nut gap-2"
              data-kieu="ai"
              disabled={busy || status.remaining === 0}
            >
              <Icon name="bolt" />
              {busy ? "Đang soạn" : done ? "Soạn bản khác" : "Soạn nháp"}
            </button>
          </form>
          <div>
            <p className="text-sm text-muc-nhat">
              {busy ? <Waiting /> : done ? "AI đã viết xong:" : about}
            </p>
            <ul className="tq-ai-viec" data-luc={stage}>
              {makes.map((name) => (
                <li key={name}>
                  <span aria-hidden="true">{done && <Icon name="check" />}</span>
                  {name}
                </li>
              ))}
            </ul>
          </div>
          <TaskFailure failure={failure} />
          {done && (
            <div ref={answer} role="status" className="grid gap-3 border-t border-ke pt-4">
              <p>{done.text}</p>
              {done.warnings && done.warnings.length > 0 && (
                <ul className="tq-giay tq-bao">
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
          {result}
          <p className="border-t border-ke pt-3 text-sm text-muc-nhat">
            AI có thể sai. Chưa có gì được lưu cho tới khi thầy cô bấm lưu. Đừng ghi tên hay thông
            tin riêng của học sinh.
          </p>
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
  return <>Đã {seconds} giây, có khi mất tới một phút. Thầy cô cứ sửa tiếp phần khác.</>;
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
        <button
          type="submit"
          className="tq-nut gap-2"
          data-kieu="ai"
          disabled={pending}
          onClick={() => void (chosen.current = true)}
        >
          <Icon name="bolt" />
          Tạo rồi soạn bằng AI
        </button>
      ),
  };
}
