import {
  type ChatMessage,
  MAX_CHAT_MESSAGES,
  MAX_QUESTION_CHARS,
  MAX_REPLY_CHARS,
} from "@thayquyt/contracts";
import { Button, CodeLines, Icon, IconButton } from "@thayquyt/ui";
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router";
import { ApiRequestError } from "./lib/api.ts";
import { askAssistant, useAssistant } from "./lib/assistant.ts";

/** Nút "Hỏi bot" trên đầu trang và khung hỏi đáp. Cuộc trò chuyện chỉ nằm trên trang, tải lại là hết. */
export function Assistant({ userId }: { userId: string }) {
  const status = useAssistant(userId);
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  if (!status?.ready || pathname.startsWith("/lam-bai/")) return null;
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  return (
    <>
      <button
        ref={button}
        type="button"
        className="tq-hoi"
        aria-expanded={open}
        aria-label="Hỏi bot"
        onClick={() => setOpen(!open)}
      >
        <Icon name="chat" />
        <span aria-hidden="true">Hỏi bot</span>
      </button>
      {/* Luôn dựng sẵn để đóng rồi mở lại vẫn còn câu cũ. */}
      {createPortal(
        <Panel open={open} onClose={close} remaining={status.remaining} pathname={pathname} />,
        document.body,
      )}
    </>
  );
}

/** Gửi kèm vài tin gần nhất, luôn bắt đầu bằng một câu hỏi. */
export function recent(messages: ChatMessage[]): ChatMessage[] {
  const tail = messages.slice(-(MAX_CHAT_MESSAGES - 1));
  return tail
    .slice(tail.findIndex((m) => m.role === "user"))
    .map((m) => ({ ...m, content: m.content.slice(0, MAX_REPLY_CHARS) }));
}

function Panel({
  open,
  onClose,
  remaining,
  pathname,
}: {
  open: boolean;
  onClose: () => void;
  remaining: number;
  pathname: string;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [failure, setFailure] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const slug = /^\/luyen-tap\/([^/]+)$/.exec(pathname)?.[1];
  const problem = slug ? decodeURIComponent(slug) : undefined;

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  useEffect(() => {
    // Câu trả lời dài thì đọc từ đầu, nên chỉ kéo tới câu vừa hỏi.
    end.current?.previousElementSibling?.scrollIntoView?.({ block: "nearest" });
  }, [messages, waiting, failure]);

  async function send() {
    const question = text.trim();
    if (!question || waiting) return;
    const next: ChatMessage[] = [...messages, { role: "user", content: question }];
    setMessages(next);
    setText("");
    setFailure("");
    setWaiting(true);
    try {
      const reply = await askAssistant({ messages: recent(next), problem });
      setMessages([...next, { role: "assistant", content: reply }]);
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
      hidden={!open}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div className="tq-hoi-dau">
        <Icon name="chat" />
        <h2>Hỏi bot</h2>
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
        <IconButton icon="close" label="Đóng" onClick={onClose} />
      </div>
      <div className="tq-hoi-tin" role="log" aria-label="Cuộc trò chuyện">
        <div className="tq-hoi-bot">
          <p>
            {problem
              ? "Mình đọc được đề bài đang mở. Bạn kẹt ở đâu, hoặc dán đoạn code đang sai vào đây."
              : "Hỏi mình về C++, Python, Scratch hoặc thuật toán."}
          </p>
          <p>
            Mình gợi ý để bạn tự làm, không viết sẵn lời giải. Mình là máy nên có lúc trả lời sai.
          </p>
        </div>
        {messages.map(({ role, content }, i) => (
          <div key={i} className={role === "user" ? "tq-hoi-minh" : "tq-hoi-bot"}>
            <span className="sr-only">{role === "user" ? "Bạn hỏi:" : "Bot trả lời:"}</span>
            {role === "user" ? content : <Reply text={content} />}
          </div>
        ))}
        {waiting && <p className="tq-hoi-cho">Bot đang trả lời</p>}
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
        <textarea
          ref={input}
          id="cau-hoi"
          rows={3}
          className="tq-o-nhap py-2"
          placeholder="Viết câu hỏi hoặc dán code"
          maxLength={MAX_QUESTION_CHARS}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="text-sm text-muc-nhat">Còn {remaining} câu hôm nay</p>
          <Button type="submit" variant="secondary" disabled={waiting || !text.trim()}>
            Gửi
          </Button>
        </div>
        <p className="mt-2 text-sm text-muc-nhat">
          Câu hỏi được gửi tới dịch vụ AI bên ngoài. Đừng ghi tên thật, số điện thoại hay mật khẩu.
        </p>
      </form>
    </aside>
  );
}

/** Hiện câu trả lời dưới dạng chữ. Không dựng HTML từ nội dung bot viết ra. */
export function Reply({ text }: { text: string }) {
  return text.split(/^[ \t]*```/m).map((part, i) => {
    if (i % 2 === 1) {
      // Dòng đầu của khối là tên ngôn ngữ.
      const code = part.slice(part.indexOf("\n") + 1).trimEnd();
      return code ? (
        <div key={i} className="tq-dem">
          <CodeLines code={code} />
        </div>
      ) : null;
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
    if (i % 2 === 0) return piece;
    return piece.startsWith("`") ? (
      <code key={i}>{piece.slice(1, -1)}</code>
    ) : (
      <strong key={i}>{piece.slice(2, -2)}</strong>
    );
  });
