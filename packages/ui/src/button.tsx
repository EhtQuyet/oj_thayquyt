import type { ButtonHTMLAttributes } from "react";

const VARIANTS = {
  primary: "bg-quyt text-tren-quyt",
  secondary: "border-vien bg-giay text-muc",
  danger: "border-but-do bg-giay text-but-do",
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof VARIANTS;
}

/** Mỗi vùng nhìn chỉ có một nút primary. */
export function Button({ variant = "primary", type = "button", className = "", ...rest }: Props) {
  return (
    <button
      type={type}
      className={`tq-nut disabled:border-vien disabled:bg-nen disabled:text-muc-nhat ${VARIANTS[variant]} ${className}`}
      {...rest}
    />
  );
}
