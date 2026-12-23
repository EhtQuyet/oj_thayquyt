import type { LanguageCode } from "@thayquyt/contracts";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const TOUCH = "(pointer: coarse) and (width < 64rem)";
const subscribe = (notify: () => void) => {
  const query = window.matchMedia(TOUCH);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const useTouch = () => useSyncExternalStore(subscribe, () => window.matchMedia(TOUCH).matches);

const engines = {
  touch: () => import("./codemirror.ts").then((m) => m.mountCodeMirror),
  desktop: () => import("./monaco.ts").then((m) => m.mountMonaco),
};

interface Props {
  language: LanguageCode;
  value: string;
  onChange: (value: string) => void;
}

/**
 * Ô viết code. `value` chỉ được đọc lúc dựng; muốn thay cả nội dung thì đổi `key`.
 * Xoay máy có thể đổi trình soạn, khi đó nội dung mới nhất được mang theo.
 */
export function CodeArea({ language, value, onChange }: Props) {
  const host = useRef<HTMLDivElement>(null);
  /** Nội dung mới nhất, để xoay máy đổi trình soạn mà không mất chữ. */
  const text = useRef(value);
  const notify = useRef(onChange);
  const [opened, setOpened] = useState<{ touch: boolean; ok: boolean } | null>(null);
  const touch = useTouch();
  const label = language === "cpp17" ? "Code C++" : "Code Python";

  useEffect(() => {
    notify.current = onChange;
  });

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    let stopped = false;
    // Đợi font để trình soạn đo đúng bề rộng chữ, nếu không con trỏ sẽ lệch.
    const font = document.fonts?.load('15px "JetBrains Mono Variable"').catch(() => []);
    Promise.all([engines[touch ? "touch" : "desktop"](), font]).then(
      ([mount]) => {
        if (stopped || !host.current) return;
        cleanup = mount({
          host: host.current,
          value: text.current,
          language,
          label,
          onChange: (next) => {
            text.current = next;
            notify.current(next);
          },
        });
        setOpened({ touch, ok: true });
      },
      () => {
        if (!stopped) setOpened({ touch, ok: false });
      },
    );
    return () => {
      stopped = true;
      cleanup?.();
    };
  }, [touch, language, label]);

  const state = opened?.touch !== touch ? "loading" : opened.ok ? "ready" : "failed";
  return (
    <div className="relative h-full min-h-0">
      {/* Thư viện tự dựng nội dung bên trong nên React không đặt gì vào đây. */}
      <div ref={host} className="absolute inset-0" />
      {state === "loading" && (
        <p role="status" className="p-4 text-muc-nhat">
          Đang mở ô viết code
        </p>
      )}
      {state === "failed" && (
        <textarea
          aria-label={label}
          defaultValue={value}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
          autoCapitalize="off"
          className="font-ma absolute inset-0 resize-none p-4 text-base"
        />
      )}
    </div>
  );
}
