import { SelectField } from "@thayquyt/ui";

/** Ô lọc một giá trị trên các trang danh sách. Chưa chọn gì thì ô hiện tên bộ lọc, nghĩa là lấy hết. */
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
    <SelectField name={name} label={label} hideLabel defaultValue={value ?? ""}>
      <option value="">{label}</option>
      {items.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </SelectField>
  );
}
