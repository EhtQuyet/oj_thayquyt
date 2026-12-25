import { ApiRequestError } from "./api.ts";

/** Một trang hỏng có thể ném cùng lỗi liên tục, chỉ gửi vài lỗi khác nhau mỗi lần tải trang. */
const MAX_REPORTS = 5;
const sent = new Set<string>();

/** Báo lỗi JavaScript về máy chủ. Không gửi ai đang dùng hay nội dung đang làm, và không bao giờ ném lỗi. */
export function reportError(error: unknown): void {
  // Lỗi mạng và lỗi do API trả về đã có chỗ hiện và chỗ ghi riêng.
  if (!(error instanceof Error) || error instanceof ApiRequestError) return;
  if (error instanceof DOMException) return;
  const { name, message, stack = "" } = error;
  const key = `${name}:${message}`;
  if (sent.has(key) || sent.size >= MAX_REPORTS) return;
  sent.add(key);
  void fetch("/api/v1/client-errors", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, message, stack, path: window.location.pathname }),
    keepalive: true,
  }).catch(() => undefined);
}

/** Lỗi ngoài lúc vẽ trang, ví dụ trong nút bấm. */
export function watchErrors(): void {
  window.addEventListener("error", (event) => reportError(event.error));
  window.addEventListener("unhandledrejection", (event) => reportError(event.reason));
}
