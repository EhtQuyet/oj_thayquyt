import { useEffect, useSyncExternalStore } from "react";
import { notices } from "./classes.ts";

const CHECK_MS = 60_000;

let unread = 0;
const listeners = new Set<() => void>();
export function setUnread(count: number) {
  unread = count;
  for (const notify of listeners) notify();
}
function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => void listeners.delete(notify);
}

/** Số thông báo chưa đọc trên đầu trang. Không hỏi được thì giữ số cũ. */
export function useUnread(userId: string | null): number {
  useEffect(() => {
    if (!userId) return;
    let left = false;
    const ask = () => {
      if (document.hidden) return;
      notices.list().then(
        ({ meta }) => {
          if (!left) setUnread(meta.unread);
        },
        () => undefined,
      );
    };
    ask();
    const timer = setInterval(ask, CHECK_MS);
    return () => {
      left = true;
      clearInterval(timer);
      setUnread(0);
    };
  }, [userId]);
  return useSyncExternalStore(subscribe, () => unread);
}
