import { Link, type LinkProps } from "react-router";

/** Liên kết đóng vai hành động chính. Mỗi vùng nhìn chỉ có một. */
export function PrimaryLink({ className = "", ...rest }: LinkProps) {
  return <Link className={`tq-nut bg-quyt text-tren-quyt no-underline ${className}`} {...rest} />;
}
