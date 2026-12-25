import { Icon } from "@thayquyt/ui";
import { type ReactNode, useId } from "react";
import { Link } from "react-router";

/** Khung có tên, dùng cho các phần của trang chủ và cột phụ. */
export function Panel({
  title,
  more,
  children,
}: {
  title: string;
  /** Lối đi tiếp ở góc phải. */
  more?: { to: string; label: string };
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="tq-muc">
      <div className="tq-muc-dau">
        <h2 id={id}>{title}</h2>
        {more && (
          <Link to={more.to}>
            {more.label}
            <Icon name="right" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
