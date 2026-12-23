import type { ReactNode } from "react";

/** Phần mở đầu trang trên nền kem, ngăn với nội dung bên dưới bằng một vạch mực tràn ngang. */
export function Band({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`tq-mo ${className}`}>{children}</div>;
}
