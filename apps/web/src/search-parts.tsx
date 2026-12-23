import { SelectField } from "@thayquyt/ui";
import { Link } from "react-router";

/** Ô lọc một giá trị trên các trang danh sách. Giá trị rỗng nghĩa là lấy hết. */
export function Choice({
  name,
  label,
  value,
  items,
}: {
  name: string;
  label: string;
  value: string | null;
  items: { value: string; label: string }[];
}) {
  return (
    <SelectField name={name} label={label} defaultValue={value ?? ""}>
      <option value="">Tất cả</option>
      {items.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </SelectField>
  );
}

export function Pages({ query, page, last }: { query: string; page: number; last: number }) {
  if (last <= 1) return null;
  const to = (n: number) => {
    const next = new URLSearchParams(query);
    next.set("page", String(n));
    return `?${next}`;
  };
  return (
    <nav aria-label="Trang" className="mt-10 flex items-center gap-6">
      {page > 1 && <Link to={to(page - 1)}>Trang trước</Link>}
      <span>
        Trang {page} trên {last}
      </span>
      {page < last && <Link to={to(page + 1)}>Trang sau</Link>}
    </nav>
  );
}
