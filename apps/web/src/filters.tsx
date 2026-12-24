import { Button, Icon, TextField } from "@thayquyt/ui";
import type { ReactNode } from "react";
import { ActionLink } from "./primary-link.tsx";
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

/** Ô tìm và các ô lọc, đặt ở `tools` của ListFrame. Đổi bộ lọc luôn quay về trang 1. */
export function FilterForm({
  filters: { params, query, setParams },
  search,
  keep = {},
  children,
}: {
  filters: ReturnType<typeof useFilters>;
  /** Nhãn của ô tìm theo tên. */
  search: string;
  /** Giá trị đang chọn ở chỗ khác, giữ lại khi tìm. */
  keep?: Record<string, string>;
  children: ReactNode;
}) {
  const filtered = [...new URLSearchParams(query).keys()].some((n) => n !== "page" && !(n in keep));
  return (
    <form
      key={query}
      role="search"
      className="tq-loc"
      onSubmit={(e) => {
        e.preventDefault();
        const next = new URLSearchParams(keep);
        for (const [name, value] of new FormData(e.currentTarget)) {
          if (typeof value === "string" && value.trim()) next.set(name, value.trim());
        }
        setParams(next);
      }}
    >
      <div className="tq-o-tim">
        <Icon name="search" />
        <TextField
          name="q"
          type="search"
          label={search}
          hideLabel
          placeholder={search}
          maxLength={100}
          defaultValue={params.get("q") ?? ""}
        />
      </div>
      {children}
      <Button type="submit" variant="secondary">
        Tìm
      </Button>
      {filtered && (
        <ActionLink icon="close" to={`?${new URLSearchParams(keep)}`} className="whitespace-nowrap">
          Bỏ lọc
        </ActionLink>
      )}
    </form>
  );
}
