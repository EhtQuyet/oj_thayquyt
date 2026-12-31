import {
  type ChatMessage,
  MAX_CHAT_MESSAGES,
  MAX_QUESTION_CHARS,
  MAX_REPLY_CHARS,
} from "@thayquyt/contracts";
import { BotQuyt, CodeLines, Icon, IconButton } from "@thayquyt/ui";
import { FormulaText } from "./formula-text.tsx";
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router";
import { ApiRequestError } from "./lib/api.ts";
import { askAssistant, useAssistant } from "./lib/assistant.ts";
import { useSpot } from "./lib/use-spot.ts";

/** Quả quýt nổi, ban đầu ở góc dưới phải và kéo đi đâu cũng được, cùng khung hỏi đáp. Cuộc trò chuyện chỉ nằm trên trang, tải lại là hết. */
export function Assistant({ userId }: { userId: string }) {
  const status = useAssistant(userId);
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [fresh, setFresh] = useState(false);
  const { attributes, handlers, wasDragged } = useSpot();
  const button = useRef<HTMLButtonElement>(null);
  if (!status?.ready || pathname.startsWith("/lam-bai/") || pathname.includes("/tro-choi/"))
    return null;
  const show = (next: boolean) => {
    setOpen(next);
    setFresh(false);
  };
  const close = () => {
    show(false);
    button.current?.focus();
  };
  const news = fresh && !open;
  return createPortal(
    <>
      <button
        ref={button}
        type="button"
        className="tq-quyt-noi"
        aria-expanded={open}
        aria-label={news ? "Hỏi bot, có câu trả lời mới" : "Hỏi bot"}
        {...attributes}
        {...handlers}
        onClick={() => {
          if (!wasDragged()) show(!open);
        }}
      >
        <BotQuyt size={48} />
        <span aria-hidden="true">{news ? "Có câu trả lời" : "Hỏi bot"}</span>
        {news && <i aria-hidden="true" />}
      </button>
      {/* Luôn dựng sẵn để đóng rồi mở lại vẫn còn câu cũ. */}
      <Panel
        open={open}
        spot={attributes}
        onClose={close}
        onReply={() => setFresh(true)}
        remaining={status.remaining}
        pathname={pathname}
      />
    </>,
    document.body,
  );
}

/** Gửi kèm vài tin gần nhất, luôn bắt đầu bằng một câu hỏi. */
export function recent(messages: ChatMessage[]): ChatMessage[] {
  const tail = messages.slice(-(MAX_CHAT_MESSAGES - 1));
  return tail
    .slice(tail.findIndex((m) => m.role === "user"))
    .map((m) => ({ ...m, content: m.content.slice(0, MAX_REPLY_CHARS) }));
}

/** Câu hỏi gợi sẵn khi chưa trò chuyện, bấm là hỏi luôn. */
const STARTERS = {
  problem: ["Giải thích đề này giúp mình", "Gợi ý bước đầu tiên", "Bài này dễ sai ở chỗ nào?"],
  other: [
    "Khi nào dùng for, khi nào dùng while?",
    "Mảng trong C++ là gì?",
    "Vì sao chương trình chạy quá thời gian?",
  ],
};

function Panel({
  open,
  spot,
  onClose,
  onReply,
  remaining,
  pathname,
}: {
  open: boolean;
  /** Quả quýt đang đứng đâu thì khung mở cạnh đó. */
  spot: ReturnType<typeof useSpot>["attributes"];
  onClose: () => void;
  /** Có câu trả lời mới, kể cả khi khung đang đóng. */
  onReply: () => void;
  remaining: number;
  pathname: string;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [failure, setFailure] = useState("");
  const [wide, setWide] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const slug = /^\/tin-hoc\/luyen-tap\/([^/]+)$/.exec(pathname)?.[1];
  const problem = slug ? decodeURIComponent(slug) : undefined;

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  useEffect(() => {
    // Câu trả lời dài thì đọc từ đầu, nên chỉ kéo tới câu vừa hỏi.
    end.current?.previousElementSibling?.scrollIntoView?.({ block: "nearest" });
  }, [messages, waiting, failure]);

  async function send(asked = text) {
    const question = asked.trim();
    if (!question || waiting) return;
    const next: ChatMessage[] = [...messages, { role: "user", content: question }];
    setMessages(next);
    setText("");
    setFailure("");
    setWaiting(true);
    try {
      const reply = await askAssistant({ messages: recent(next), problem });
      setMessages([...next, { role: "assistant", content: reply }]);
      onReply();
    } catch (error) {
      // Trả câu hỏi về ô nhập để khỏi phải gõ lại.
      setMessages(messages);
      setText(question);
      setFailure(
        error instanceof ApiRequestError
          ? error.message
          : "Chưa nhận được câu trả lời. Kiểm tra mạng rồi gửi lại.",
      );
    } finally {
      setWaiting(false);
      input.current?.focus();
    }
  }

  function onKeyDown(event: KeyboardEvent) {
    // Đang gõ dấu tiếng Việt thì Enter là để chốt chữ, chưa phải gửi.
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void send();
  }

  return (
    <aside
      aria-label="Hỏi bot"
      className="tq-hoi-khung"
      {...spot}
      data-rong={wide || undefined}
      hidden={!open}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div className="tq-hoi-dau tq-dem">
        <span className="tq-hoi-mat">
          <BotQuyt />
        </span>
        <div className="min-w-0 flex-1">
          <h2>Quýt Bot</h2>
          <p>
            <span className="tq-led" data-den={waiting ? "vang" : "xanh"} />
            {waiting ? "Đang trả lời" : problem ? "Đã đọc đề đang mở" : "Sẵn sàng"}
          </p>
        </div>
        {messages.length > 0 && (
          <IconButton
            icon="trash"
            label="Xoá cuộc trò chuyện"
            disabled={waiting}
            onClick={() => {
              setMessages([]);
              setFailure("");
            }}
          />
        )}
        <IconButton
          icon={wide ? "shrink" : "expand"}
          label={wide ? "Thu nhỏ khung" : "Mở rộng khung"}
          className="max-sm:hidden"
          onClick={() => setWide(!wide)}
        />
        <IconButton icon="close" label="Đóng" onClick={onClose} />
      </div>
      <div className="tq-hoi-tin" role="log" aria-label="Cuộc trò chuyện">
        <FromBot>
          <p>
            {problem
              ? "Mình đọc được đề bài đang mở. Bạn kẹt ở đâu, hoặc dán đoạn code đang sai vào đây."
              : "Chào bạn! Hỏi mình về C++, Python, Scratch hoặc thuật toán nhé."}
          </p>
          <p>
            Mình gợi ý để bạn tự làm, không viết sẵn lời giải. Mình là máy nên có lúc trả lời sai.
          </p>
        </FromBot>
        {messages.length === 0 && (
          <ul className="tq-hoi-goi" aria-label="Câu hỏi gợi ý">
            {STARTERS[problem ? "problem" : "other"].map((question) => (
              <li key={question}>
                <button type="button" onClick={() => void send(question)}>
                  {question}
                </button>
              </li>
            ))}
          </ul>
        )}
        {messages.map(({ role, content }, i) =>
          role === "user" ? (
            <div key={i} className="tq-hoi-minh">
              <span className="sr-only">Bạn hỏi:</span>
              {content}
            </div>
          ) : (
            <FromBot key={i}>
              <span className="sr-only">Bot trả lời:</span>
              <Reply text={content} />
            </FromBot>
          ),
        )}
        {waiting && (
          <FromBot>
            <p className="tq-hoi-cho">
              <span className="sr-only">Bot đang trả lời</span>
              <i />
              <i />
              <i />
            </p>
          </FromBot>
        )}
        {failure && (
          <p role="alert" className="text-but-do">
            {failure}
          </p>
        )}
        <div ref={end} />
      </div>
      <form
        className="tq-hoi-go"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <label htmlFor="cau-hoi" className="sr-only">
          Câu hỏi
        </label>
        <div className="tq-hoi-o">
          <textarea
            ref={input}
            id="cau-hoi"
            rows={1}
            placeholder="Viết câu hỏi hoặc dán code"
            maxLength={MAX_QUESTION_CHARS}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
          />
          <button type="submit" aria-label="Gửi" title="Gửi" disabled={waiting || !text.trim()}>
            <Icon name="send" />
          </button>
        </div>
        <p className="mt-2 text-sm text-muc-nhat">
          <span className="font-semibold text-muc">Còn {remaining} câu hôm nay</span>. Câu hỏi được
          gửi tới dịch vụ AI bên ngoài, đừng ghi tên thật, số điện thoại hay mật khẩu.
        </p>
      </form>
    </aside>
  );
}

function FromBot({ children }: { children: ReactNode }) {
  return (
    <div className="tq-hoi-bot">
      <span className="tq-hoi-mat">
        <BotQuyt />
      </span>
      <div>{children}</div>
    </div>
  );
}

const LANGUAGES: Record<string, string> = {
  cpp: "C++",
  "c++": "C++",
  c: "C",
  python: "Python",
  python3: "Python",
  py: "Python",
};

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="tq-hoi-ma tq-dem">
      <div>
        <span>{LANGUAGES[language.toLowerCase()] ?? "Đoạn mẫu"}</span>
        <IconButton
          icon={copied ? "check" : "copy"}
          label={copied ? "Đã chép" : "Chép đoạn code"}
          onBlur={() => setCopied(false)}
          onClick={() =>
            void navigator.clipboard.writeText(code).then(
              () => setCopied(true),
              () => setCopied(false),
            )
          }
        />
      </div>
      <CodeLines code={code} />
    </div>
  );
}

/** Hiện câu trả lời dưới dạng chữ. Không dựng HTML từ nội dung bot viết ra. */
export function Reply({ text }: { text: string }) {
  return text.split(/^[ \t]*```/m).map((part, i) => {
    if (i % 2 === 1) {
      // Dòng đầu của khối là tên ngôn ngữ.
      const code = part.slice(part.indexOf("\n") + 1).trimEnd();
      const language = part.slice(0, part.indexOf("\n")).trim();
      return code ? <CodeBlock key={i} language={language} code={code} /> : null;
    }
    return part.split(/\n{2,}/).map((block, j) => {
      const lines = block.split("\n").filter((l) => l.trim());
      if (lines.length === 0) return null;
      const key = `${i}-${j}`;
      const isItem = (line: string) => /^\s*[-*]\s+/.test(line);
      const lead = lines.filter((l) => !isItem(l));
      const items = lines.filter(isItem);
      // Lẫn lộn chữ và gạch đầu dòng theo thứ tự khác thì giữ nguyên từng dòng.
      const tidy = lines.slice(0, lead.length).every((l) => !isItem(l));
      if (!tidy) return lines.map((l, k) => <p key={`${key}-${k}`}>{inline(l)}</p>);
      return (
        <div key={key}>
          {lead.length > 0 && <p className="whitespace-pre-line">{inline(lead.join("\n"))}</p>}
          {items.length > 0 && (
            <ul className="list-disc pl-5">
              {items.map((l, k) => (
                <li key={k}>{inline(l.replace(/^\s*[-*]\s+/, ""))}</li>
              ))}
            </ul>
          )}
        </div>
      );
    });
  });
}

const inline = (line: string): ReactNode[] =>
  line.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/).map((piece, i) => {
    if (i % 2 === 0) return <FormulaText key={i}>{piece}</FormulaText>;
    return piece.startsWith("`") ? (
      <code key={i}>{piece.slice(1, -1)}</code>
    ) : (
      <strong key={i}>
        <FormulaText>{piece.slice(2, -2)}</FormulaText>
      </strong>
    );
  });
