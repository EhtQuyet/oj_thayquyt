import type { ReactNode } from "react";

const TOKEN =
  /("[^"]*")|\b(long|int|double|char|bool|void|string|struct|const|using|namespace|while|for|do|if|elif|else|break|continue|return|def|in|and|or|not|import)\b|\b(\d+)\b|\b(\w+)(?=\()/g;
const CLASSES = ["tq-chuoi", "tq-khoa", "tq-so", "tq-ham"];

/** Tô màu đủ cho các đoạn C++ ngắn trong giao diện. Khu viết code dùng trình soạn thảo thật. */
function highlight(line: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let end = 0;
  for (const match of line.matchAll(TOKEN)) {
    const kind = match.slice(1).findIndex((group) => group !== undefined);
    parts.push(
      line.slice(end, match.index),
      <span key={match.index} className={CLASSES[kind]}>
        {match[0]}
      </span>,
    );
    end = match.index + match[0].length;
  }
  return [...parts, line.slice(end)];
}

interface Props {
  code: string;
  /** Dòng đang chạy, tính từ 1. */
  active?: number;
  /** Dòng có lỗi dịch, tính từ 1. */
  error?: number;
}

/** Đặt trong vùng .tq-dem: màu code được chọn cho nền tối. */
export function CodeLines({ code, active, error }: Props) {
  return (
    <ol className="tq-code">
      {code.split("\n").map((line, i) => {
        const mark = i + 1 === active ? "chay" : i + 1 === error ? "loi" : undefined;
        return (
          <li key={i} data-dong={mark} aria-current={mark === "chay" ? "step" : undefined}>
            <span aria-hidden="true">{i + 1}</span>
            <code>{highlight(line)}</code>
          </li>
        );
      })}
    </ol>
  );
}
