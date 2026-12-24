import { Button, Icon, TextField } from "@thayquyt/ui";
import type { ReactNode } from "react";
import { useSearchParams } from "react-router";

/** Bộ lọc nằm trên URL để gửi link được. `query` chỉ gồm các tên đã khai và có giá trị. */
export function useFilters(names: readonly string[]) {
  const [params, setParams] = useSearchParams();
  const query = new URLSearchParams(
    names.flatMap((name) => {
      const value = params.get(name);
      return value ? [[name, value]] : [];
    }),
  ).toString();
  return { params, query, setParams };
}

/** Khung tìm và lọc. Đổi bộ lọc luôn quay về trang 1. `side`: từ màn 1024px đứng thành cột bên. */
export function FilterForm({
  filters: { params, query, setParams },
  search,
  keep = {},
  side = false,
  children,
}: {
  filters: ReturnType<typeof useFilters>;
  /** Nhãn của ô tìm theo tên. */
  search: string;
  /** Giá trị đang chọn ở chỗ khác, giữ lại khi tìm. */
  keep?: Record<string, string>;
  side?: boolean;
  children: ReactNode;
}) {
  return (
    <form
      key={query}
      role="search"
      className={`tq-khung tq-loc ${side ? "tq-loc-ben" : ""}`}
      onSubmit={(e) => {
        e.preventDefault();
        const next = new URLSearchParams(keep);
        for (const [name, value] of new FormData(e.currentTarget)) {
          if (typeof value === "string" && value.trim()) next.set(name, value.trim());
        }
        setParams(next);
      }}
    >
      <TextField
        name="q"
        type="search"
        label={search}
        maxLength={100}
        defaultValue={params.get("q") ?? ""}
      />
      {children}
      <Button type="submit" variant="secondary" className="gap-2">
        <Icon name="search" />
        Tìm
      </Button>
    </form>
  );
}
