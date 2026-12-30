import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { splitFormulas } from "./lib/formula.ts";

type Draw = typeof import("./katex.ts").draw;
let draw: Draw | null = null;
let asked = false;
const waiting = new Set<() => void>();
/** Bộ vẽ công thức khá nặng nên chỉ tải khi trang có công thức đầu tiên. */
function subscribe(notify: () => void) {
  waiting.add(notify);
  if (!asked) {
    asked = true;
    import("./katex.ts").then(
      (loaded) => {
        draw = loaded.draw;
        for (const tell of waiting) tell();
      },
      // Mạng rớt lúc tải: công thức vẫn đọc được ở dạng gõ, lần mở sau thử lại.
      () => void (asked = false),
    );
  }
  return () => void waiting.delete(notify);
}

function Formula({ tex, block, source }: { tex: string; block: boolean; source: string }) {
  const ready = useSyncExternalStore(subscribe, () => draw);
  const box = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (ready && box.current) ready(tex, block, box.current);
  }, [ready, tex, block]);
  if (!ready) return <span>{source}</span>;
  return <span ref={box} className={block ? "tq-ct tq-ct-rieng" : "tq-ct"} />;
}

/** Chữ thường có lẫn công thức. Không dựng HTML từ nội dung người dùng viết. */
export function FormulaText({ children }: { children: string }) {
  return splitFormulas(children).map(({ text, formula }, i) =>
    formula ? <Formula key={i} {...formula} source={text} /> : text,
  );
}
