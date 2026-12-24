import { SelectField } from "@thayquyt/ui";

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
