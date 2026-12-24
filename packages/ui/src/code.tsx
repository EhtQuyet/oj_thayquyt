import { type ReactNode, useEffect, useRef, useState } from "react";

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
  /** Các dòng cần chú ý, tính từ 1. */
  marked?: number[];
}

/** Đoạn dài hơn khung thì phải tới được bằng phím để cuộn ngang. Đoạn trang trí thì không. */
function useScrolls() {
  const ref = useRef<HTMLOListElement>(null);
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const list = ref.current;
    if (!list || typeof ResizeObserver === "undefined") return;
    if (list.closest('[aria-hidden="true"]')) return;
    const measure = new ResizeObserver(() => setScrolls(list.scrollWidth > list.clientWidth));
    measure.observe(list);
    return () => measure.disconnect();
  }, []);
  return [ref, scrolls] as const;
}

/** Đặt trong vùng .tq-dem: màu code được chọn cho nền tối. */
export function CodeLines({ code, active, error, marked }: Props) {
  const [ref, scrolls] = useScrolls();
  return (
    <ol
      ref={ref}
      className="tq-code"
      tabIndex={scrolls ? 0 : undefined}
      aria-label={scrolls ? "Đoạn code, cuộn ngang được" : undefined}
    >
      {code.split("\n").map((line, i) => {
        const mark =
          i + 1 === active
            ? "chay"
            : i + 1 === error
              ? "loi"
              : marked?.includes(i + 1)
                ? "giong"
                : undefined;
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
