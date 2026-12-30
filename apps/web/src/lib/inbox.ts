import type { NotificationsResponse } from "@thayquyt/contracts";
import { useEffect, useSyncExternalStore } from "react";
import { notices } from "./classes.ts";

const CHECK_MS = 60_000;

let inbox: NotificationsResponse | null = null;
const listeners = new Set<() => void>();
export function setInbox(next: NotificationsResponse | null) {
  inbox = next;
  for (const notify of listeners) notify();
}
function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => void listeners.delete(notify);
}

/** Thông báo của người đang đăng nhập, tự hỏi lại mỗi phút. Không hỏi được thì giữ danh sách cũ. */
export function useInbox(userId: string): NotificationsResponse | null {
  useEffect(() => {
    let left = false;
    const ask = () => {
      if (document.hidden) return;
      notices.list().then(
        (reply) => {
          if (!left) setInbox(reply);
        },
        () => undefined,
      );
    };
    ask();
    const timer = setInterval(ask, CHECK_MS);
    return () => {
      left = true;
      clearInterval(timer);
      setInbox(null);
    };
  }, [userId]);
  return useSyncExternalStore(subscribe, () => inbox);
}
