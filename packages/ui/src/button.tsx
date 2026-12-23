import type { ButtonHTMLAttributes } from "react";
import { Icon, type IconName } from "./icon.tsx";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger";
}

/** Mỗi vùng nhìn chỉ có một nút primary. */
export function Button({ variant = "primary", type = "button", className = "", ...rest }: Props) {
  return <button type={type} className={`tq-nut ${className}`} data-kieu={variant} {...rest} />;
}

/** Nút chỉ có hình. Tên việc nằm ở `label`, hiện khi rê chuột và đọc được bằng trình đọc màn hình. */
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
      <Icon name={icon} />
    </button>
  );
}
