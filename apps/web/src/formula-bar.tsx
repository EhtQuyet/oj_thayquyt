import { CODING_SUBJECT, type Subject } from "@thayquyt/contracts";
import { ActionIcon } from "@thayquyt/ui";
import { type ReactNode, useRef } from "react";
import { FormulaText } from "./formula-text.tsx";

interface Sample {
  label: string;
  /** Công thức được chèn. Dấu ? đầu tiên được bôi đen để gõ đè lên. */
  tex: string;
  /** Hình trên nút, khi khác với công thức chèn. */
  face?: string;
}
const COMMON: Sample[] = [
  { label: "Phân số", tex: "\\frac{?}{b}", face: "\\frac{a}{b}" },
  { label: "Số mũ", tex: "x^{?}", face: "x^2" },
  { label: "Chỉ số dưới", tex: "x_{?}", face: "x_1" },
  { label: "Căn bậc hai", tex: "\\sqrt{?}", face: "\\sqrt{x}" },
];
const SAMPLES: Partial<Record<Subject, Sample[]>> = {
  math: [
    ...COMMON,
    { label: "Nhân", tex: "?\\times b", face: "\\times" },
    { label: "Nhỏ hơn hoặc bằng", tex: "?\\le b", face: "\\le" },
    { label: "Lớn hơn hoặc bằng", tex: "?\\ge b", face: "\\ge" },
    { label: "Khác", tex: "?\\ne b", face: "\\ne" },
    { label: "Số pi", tex: "\\pi" },
    { label: "Góc", tex: "\\widehat{?}", face: "\\widehat{ABC}" },
    { label: "Vectơ", tex: "\\overrightarrow{?}", face: "\\overrightarrow{AB}" },
    {
      label: "Hệ phương trình",
      tex: "\\begin{cases} ? \\\\ x - y = 1 \\end{cases}",
      face: "\\begin{cases} x \\\\ y \\end{cases}",
    },
    { label: "Tích phân", tex: "\\int_{a}^{b} ? \\,dx", face: "\\int" },
  ],
  physics: [
    ...COMMON,
    { label: "Độ C", tex: "?^\\circ\\text{C}", face: "^\\circ\\text{C}" },
    { label: "Mũ mười", tex: "?\\cdot 10^{8}", face: "10^n" },
    { label: "Đơn vị", tex: "?\\ \\text{m/s}", face: "\\text{m/s}" },
    { label: "Vectơ", tex: "\\vec{?}", face: "\\vec{F}" },
    { label: "Độ biến thiên", tex: "\\Delta ?", face: "\\Delta" },
    { label: "Ôm", tex: "?\\ \\Omega", face: "\\Omega" },
    { label: "Bước sóng", tex: "\\lambda" },
    { label: "Ômêga", tex: "\\omega" },
  ],
  chemistry: [
    { label: "Công thức hoá học", tex: "\\ce{?}", face: "\\ce{H2SO4}" },
    { label: "Phản ứng một chiều", tex: "\\ce{? -> 2H2O}", face: "\\ce{A -> B}" },
    { label: "Phản ứng thuận nghịch", tex: "\\ce{? <=> 2NH3}", face: "\\ce{A <=> B}" },
    {
      label: "Điều kiện phản ứng",
      tex: "\\ce{? ->[t^\\circ] CaO + CO2 ^}",
      face: "\\ce{->[t^\\circ]}",
    },
    { label: "Ion", tex: "\\ce{?^{2-}}", face: "\\ce{SO4^{2-}}" },
    { label: "Đồng vị", tex: "\\ce{^{14}_{6}?}", face: "\\ce{^{14}_{6}C}" },
    ...COMMON.slice(0, 2),
    { label: "Độ C", tex: "?^\\circ\\text{C}", face: "^\\circ\\text{C}" },
  ],
};

type Field = HTMLInputElement | HTMLTextAreaElement;
const isField = (el: EventTarget): el is Field =>
  (el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && el.type === "text")) &&
  !el.readOnly &&
  el.dataset.congThuc !== "khong";

/** Con trỏ đang nằm giữa một cặp $ thì chèn tiếp vào đó, không mở thêm cặp mới. */
const inFormula = (before: string) =>
  before
    .slice(before.lastIndexOf("\n") + 1)
    .replaceAll("\\$", "")
    .split("$").length %
    2 ===
  0;

function insert(field: Field, { tex }: Sample) {
  const from = field.selectionStart ?? field.value.length;
  const to = field.selectionEnd ?? from;
  const chosen = field.value.slice(from, to);
  // Đang bôi đen chữ nào thì chữ đó vào chỗ của dấu ?.
  const body = chosen ? tex.replace("?", () => chosen) : tex;
  const [open, close] = inFormula(field.value.slice(0, from)) ? ["", ""] : ["$", "$"];
  field.focus();
  field.setRangeText(`${open}${body}${close}`, from, to, "end");
  const hole = chosen ? -1 : body.indexOf("?");
  if (hole >= 0) {
    const at = from + open.length + hole;
    field.setSelectionRange(at, at + 1);
  }
  // React nghe sự kiện này để cập nhật bản nháp.
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

/** Các môn không viết công thức. */
const WORDS: Subject[] = [CODING_SUBJECT, "literature", "english", "history-geography", "civics"];
/** Khoa học tự nhiên gộp lí và hoá; môn quản trị tự thêm thì dùng bộ của Toán. */
const samplesOf = (subject: Subject) =>
  subject === "science"
    ? [...(SAMPLES.physics ?? []), ...(SAMPLES.chemistry ?? [])].filter(
        ({ label }, i, all) => all.findIndex((s) => s.label === label) === i,
      )
    : (SAMPLES[subject] ?? SAMPLES.math ?? []);

/** Các nút chèn công thức vào ô đang gõ. Môn không có công thức thì không hiện. */
export function FormulaBar({ subject, children }: { subject: Subject; children: ReactNode }) {
  const last = useRef<Field | null>(null);
  const box = useRef<HTMLDivElement>(null);
  if (WORDS.includes(subject)) return children;
  return (
    <div
      ref={box}
      className="grid min-w-0 grid-cols-1 gap-5"
      onFocus={(e) => {
        if (isField(e.target)) last.current = e.target;
      }}
    >
      <details className="tq-ct-thanh">
        <summary>
          <ActionIcon name="plus" />
          Chèn công thức
        </summary>
        <div role="group" aria-label="Chèn công thức" className="flex flex-wrap gap-1.5 pt-2">
          {samplesOf(subject).map((sample) => (
            <button
              key={sample.label}
              type="button"
              title={sample.label}
              aria-label={sample.label}
              className="tq-ct-nut"
              // Giữ con trỏ ở ô đang gõ.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const field = last.current?.isConnected
                  ? last.current
                  : box.current?.querySelector("textarea");
                if (field) insert(field, sample);
              }}
            >
              <FormulaText>{`$${sample.face ?? sample.tex}$`}</FormulaText>
            </button>
          ))}
        </div>
        <p className="pt-2 text-sm text-muc-nhat">
          Đặt con trỏ vào ô cần chèn rồi bấm. Công thức nằm giữa hai dấu $, xem thử ở cột bên.
        </p>
      </details>
      {children}
    </div>
  );
}
