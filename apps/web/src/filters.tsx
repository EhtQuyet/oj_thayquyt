import { Button, Icon, TextField } from "@thayquyt/ui";
import { type ReactNode, useEffect, useRef } from "react";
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

/**
 * Ô tìm và các ô lọc, đặt ở `tools` của ListFrame. Chọn một ô lọc là lọc ngay; ô tìm thì bấm Tìm
 * hoặc Enter. Đổi bộ lọc luôn quay về trang 1.
 */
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
  const form = useRef<HTMLFormElement>(null);
  // Địa chỉ trang là gốc: bấm lùi, bỏ lọc thì các ô đổi theo mà con trỏ vẫn ở chỗ cũ.
  useEffect(() => {
    const now = new URLSearchParams(query);
    for (const field of form.current?.elements ?? []) {
      if (field instanceof HTMLSelectElement || field instanceof HTMLInputElement) {
        const value = now.get(field.name);
        if (value !== null || !(field.name in keep)) field.value = value ?? "";
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ khi địa chỉ đổi, không đè lên chữ đang gõ
  }, [query]);
  return (
    <form
      ref={form}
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
      onChange={(e) => {
        if (e.target instanceof HTMLSelectElement) e.currentTarget.requestSubmit();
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
        <Button type="submit" variant="secondary">
          Tìm
        </Button>
      </div>
      {children}
      {filtered && (
        <ActionLink icon="close" to={`?${new URLSearchParams(keep)}`} className="whitespace-nowrap">
          Bỏ lọc
        </ActionLink>
      )}
    </form>
  );
}
