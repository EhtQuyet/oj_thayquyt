export interface ChipOption {
  value: string;
  label: string;
}

/** Chọn một trong vài mục, nhìn thấy hết các mục cùng lúc. Vẫn là nút radio thật. */
export function Chips({
  name,
  legend,
  options,
  error,
  ...choice
}: {
  name: string;
  legend: string;
  options: ChipOption[];
  error?: string;
} & ({ defaultValue?: string } | { value: string; onChange: (value: string) => void })) {
  return (
    <fieldset className="min-w-0" aria-describedby={error ? `${name}-loi` : undefined}>
      <legend className="mb-1">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value} className="tq-chip">
            <input
              type="radio"
              name={name}
              value={o.value}
              className="sr-only"
              {...("onChange" in choice
                ? { checked: o.value === choice.value, onChange: () => choice.onChange(o.value) }
                : { defaultChecked: o.value === choice.defaultValue })}
            />
            {o.label}
          </label>
        ))}
      </div>
      {error && (
        <p id={`${name}-loi`} className="mt-1 text-sm text-but-do">
          {error}
        </p>
      )}
    </fieldset>
  );
}
