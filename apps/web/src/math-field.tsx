import { MAX_ANSWER_LENGTH, previewOf } from "@thayquyt/contracts";
import { TextField } from "@thayquyt/ui";
import { useRef, useState } from "react";
import { FormulaText } from "./formula-text.tsx";

interface Key {
  label: string;
  /** Chữ hoặc công thức trên nút. */
  face: string;
  /** Chữ được gõ vào; dấu | là chỗ con trỏ đứng lại. */
  put: string;
}
const PRIMARY: Key[] = [
  { label: "Phân số", face: "$\\frac{a}{b}$", put: "|/" },
  { label: "Dấu phẩy thập phân", face: ",", put: "," },
];
const KEYS: Key[] = [
  { label: "Phân số", face: "$\\frac{a}{b}$", put: "|/" },
  { label: "Bình phương", face: "$x^2$", put: "^2" },
  { label: "Số mũ", face: "$x^n$", put: "^(|)" },
  { label: "Căn bậc hai", face: "$\\sqrt{x}$", put: "√(|)" },
  { label: "Ngoặc tròn", face: "( )", put: "(|)" },
  { label: "Số pi", face: "$\\pi$", put: "π" },
  { label: "Nhỏ hơn hoặc bằng", face: "≤", put: "≤" },
  { label: "Lớn hơn hoặc bằng", face: "≥", put: "≥" },
  { label: "Vô cực", face: "∞", put: "∞" },
  { label: "Dấu ngăn hai nghiệm", face: ";", put: "; " },
];

/** Ô gõ đáp số Toán: các nút ký hiệu, và công thức máy hiểu được hiện ngay bên dưới. */
export function MathField({
  name,
  value,
  disabled,
  primary,
  onChange,
}: {
  name: string;
  value: string;
  disabled: boolean;
  /** Tiểu học chỉ cần vài nút. */
  primary: boolean;
  onChange: (value: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const preview = previewOf(value);
  function press({ put }: Key) {
    const field = box.current?.querySelector("input");
    if (!field) return;
    const from = field.selectionStart ?? field.value.length;
    const [before = "", after = ""] = put.split("|");
    field.focus();
    field.setRangeText(before + after, from, field.selectionEnd ?? from, "end");
    field.setSelectionRange(from + before.length, from + before.length);
    if (after === "") field.setSelectionRange(from + put.length, from + put.length);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }
  return (
    <div ref={box} onFocus={() => setOpen(true)}>
      <TextField
        name={name}
        label="Câu trả lời"
        hint={
          primary
            ? "Chỉ cần ghi kết quả."
            : "Ghi dạng nào cũng được, miễn cùng giá trị: 1/2 hay 0,5. Có nhiều nghiệm thì ngăn bằng dấu chấm phẩy."
        }
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        maxLength={MAX_ANSWER_LENGTH}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {open && !disabled && (
        <div role="group" aria-label="Ký hiệu toán" className="mt-2 flex flex-wrap gap-1.5">
          {(primary ? PRIMARY : KEYS).map((k) => (
            <button
              key={k.label}
              type="button"
              title={k.label}
              aria-label={k.label}
              className="tq-ct-nut"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => press(k)}
            >
              <FormulaText>{k.face}</FormulaText>
            </button>
          ))}
        </div>
      )}
      {preview && (
        <p className="mt-2 text-muc-nhat">
          Máy hiểu là{" "}
          <span className="text-lg text-muc">
            <FormulaText>{`$${preview}$`}</FormulaText>
          </span>
        </p>
      )}
    </div>
  );
}
