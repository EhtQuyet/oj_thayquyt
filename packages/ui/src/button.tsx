import { ActionIcon, type ActionIconName } from "./action-icon.tsx";
import type { ButtonHTMLAttributes } from "react";
import { Icon, type IconName } from "./icon.tsx";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger";
  /** Hình trước chữ. Nút xanh đậm chỉ có chữ nên bỏ qua. */
  icon?: ActionIconName;
}

/** Mỗi vùng nhìn chỉ có một nút primary. */
export function Button({
  variant = "primary",
  type = "button",
  className = "",
  icon,
  children,
  ...rest
}: Props) {
  const picture = variant === "primary" ? undefined : icon;
  return (
    <button
      type={type}
      className={`tq-nut ${picture ? "gap-2" : ""} ${className}`}
      data-kieu={variant}
      {...rest}
    >
      {picture && <ActionIcon name={picture} />}
      {children}
    </button>
  );
}

/** Nút chỉ có hình. Tên việc nằm ở `label`, hiện khi rê chuột và đọc được bằng trình đọc màn hình. */
/** Nút điều khiển khung nhìn, không phải một việc làm với nội dung: giữ nét mảnh. */
const LINE_ONLY = new Set<IconName>(["close", "plus", "minus"]);

export function IconButton({
  icon,
  label,
  className = "",
  ...rest
}: { icon: IconName; label: string } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children">) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`tq-nut-hinh ${className}`}
      {...rest}
    >
      {LINE_ONLY.has(icon) ? <Icon name={icon} /> : <ActionIcon name={icon} />}
    </button>
  );
}
