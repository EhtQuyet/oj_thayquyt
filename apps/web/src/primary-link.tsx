import { Link, type LinkProps } from "react-router";

/** Liên kết đóng vai hành động chính. Mỗi vùng nhìn chỉ có một. */
export function PrimaryLink({ className = "", ...rest }: LinkProps) {
  return <Link className={`tq-nut ${className}`} data-kieu="primary" {...rest} />;
}
