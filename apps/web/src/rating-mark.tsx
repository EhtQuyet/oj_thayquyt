import { tierOf } from "@thayquyt/contracts";

/** Con số rating mang màu của bậc. `named`: kèm tên bậc. */
export function RatingMark({ value, named = false }: { value: number | null; named?: boolean }) {
  if (value === null) return <span className="text-sm text-muc-nhat">Chưa có rating</span>;
  const tier = tierOf(value);
  return (
    <span className="tq-rating text-sm" data-bac={tier.code}>
      {value}
      <span className={named ? "font-medium" : "sr-only"}>{tier.name}</span>
    </span>
  );
}
