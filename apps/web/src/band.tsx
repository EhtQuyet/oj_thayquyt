import type { ReactNode } from "react";

/** Phần mở đầu trang tràn hết bề ngang, ngăn với nội dung bên dưới bằng một vạch mảnh. */
export function Band({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`tq-mo ${className}`}>{children}</div>;
}
