import { ActionIcon, type ActionIconName } from "@thayquyt/ui";
import type { ReactNode } from "react";
import { Link } from "react-router";

/** Cột thao tác ở cuối mỗi dòng. Đặt liên kết hoặc nút bên trong, tối đa ba việc hay dùng nhất. */
export function RowActions({ children }: { children: ReactNode }) {
  return <div className="tq-viec">{children}</div>;
}

/** `about`: tên của dòng, để người dùng trình đọc màn hình phân biệt các nút giống nhau. */
export function RowLink({
  to,
  icon,
  about,
  main = false,
  children,
}: {
  to: string;
  icon?: ActionIconName;
  about: string;
  /** Việc chính của dòng: nền xanh nhạt, các dòng rộng bằng nhau. */
  main?: boolean;
  children: string;
}) {
  return (
    <Link to={to} aria-label={`${children}: ${about}`} data-chinh={main || undefined}>
      {icon && <ActionIcon name={icon} />}
      {children}
    </Link>
  );
}

export function RowButton({
  icon,
  about,
  danger = false,
  main = false,
  disabled,
  expanded,
  onClick,
  children,
}: {
  icon?: ActionIconName;
  about: string;
  danger?: boolean;
  main?: boolean;
  disabled?: boolean;
  /** Nút mở một phần ngay dưới dòng thì cho biết phần đó đang mở hay đóng. */
  expanded?: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      data-nguy={danger || undefined}
      data-chinh={main || undefined}
      disabled={disabled}
      aria-expanded={expanded}
      aria-label={`${children}: ${about}`}
      onClick={onClick}
    >
      {icon && <ActionIcon name={icon} />}
      {children}
    </button>
  );
}
