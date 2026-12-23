import { flushSync } from "react-dom";

/** Đổi vị trí có trượt. Trình duyệt cũ hoặc người dùng tắt chuyển động thì đổi ngay. */
export function withMotion(update: () => void) {
  if (
    !("startViewTransition" in document) ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return update();
  }
  document.startViewTransition(() => flushSync(update));
}
