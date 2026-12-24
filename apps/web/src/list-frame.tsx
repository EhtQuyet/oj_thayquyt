import { Icon } from "@thayquyt/ui";
import { type ReactNode, useState } from "react";
import { matches } from "./lib/find.ts";
import type { LoadState } from "./lib/use-load.ts";

/**
 * Khung của mọi danh sách: thanh công cụ và bảng nằm chung một khung.
 * `cards`: nội dung là lưới thẻ, đứng dưới thanh công cụ chứ không nằm trong khung.
 */
export function ListFrame({
  title,
  count,
  tabs,
  tools,
  cards = false,
  children,
}: {
  /** Tên của phần, dùng khi một trang có nhiều danh sách. */
  title?: string;
  count?: number;
  /** Các mục lọc nhanh, đứng bên trái. */
  tabs?: ReactNode;
  /** Ô tìm, bộ lọc và nút của danh sách, đứng bên phải. */
  tools?: ReactNode;
  cards?: boolean;
  children: ReactNode;
}) {
  const bar = (title || tabs || tools) && (
    <div className="tq-thanh-ds">
      {title && (
        <h2 className="flex items-center gap-2.5 text-lg">
          {title}
          {count !== undefined && <span className="tq-so-muc">{count}</span>}
        </h2>
      )}
      {tabs}
      {tools && <div className="tq-cong-cu">{tools}</div>}
    </div>
  );
  if (cards) {
    return (
      <>
        <div className="tq-khung-ds">{bar}</div>
        <div className="mt-5">{children}</div>
      </>
    );
  }
  return (
    <section className="tq-khung-ds" aria-label={title}>
      {bar}
      {children}
    </section>
  );
}

/** Tổng số mục, đứng trong mục lọc đang mở. Chưa tải xong thì chưa hiện. */
export function Total({ of }: { of: LoadState<{ meta: { total: number } }> }) {
  if (of.status !== "ready") return null;
  return <span className="tq-so-muc">{of.data.meta.total.toLocaleString("vi-VN")}</span>;
}

/** Tìm ngay trên danh sách đã tải hết. */
export function useQuickFind<T extends { title: string }>(items: T[]) {
  const [text, setText] = useState("");
  const box = (
    <div className="tq-o-tim">
      <Icon name="search" />
      <input
        type="search"
        className="tq-o-nhap"
        aria-label="Tìm theo tên"
        placeholder="Tìm theo tên"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
    </div>
  );
  return { found: items.filter((item) => matches(item.title, text)), box };
}
