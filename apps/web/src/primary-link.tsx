import { ActionIcon, type ActionIconName } from "@thayquyt/ui";
import { Link, type LinkProps } from "react-router";

/** Liên kết đóng vai hành động chính. Mỗi vùng nhìn chỉ có một. */
export function PrimaryLink({ className = "", ...rest }: LinkProps) {
  return <Link className={`tq-nut ${className}`} data-kieu="primary" {...rest} />;
}

/**
 * Liên kết là một việc để bấm, đứng riêng chứ không nằm giữa câu: luôn có khung và biểu tượng.
 * `small`: đứng cạnh nhãn trạng thái hoặc trong thanh công cụ.
 */
export function ActionLink({
  icon,
  small = false,
  className = "",
  children,
  ...rest
}: LinkProps & { icon: ActionIconName; small?: boolean }) {
  return (
    <Link
      className={`tq-nut gap-2 ${small ? "tq-nut-nho" : ""} ${className}`}
      data-kieu="secondary"
      {...rest}
    >
      <ActionIcon name={icon} />
      {children}
    </Link>
  );
}
