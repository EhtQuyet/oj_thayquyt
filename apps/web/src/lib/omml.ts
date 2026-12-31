import { attribute } from "./read-sheet.ts";

/** Đổi công thức soạn bằng Equation của Word (OMML) sang LaTeX. Chỉ các dạng hay gặp trong đề phổ thông. */

const child = (node: Element, name: string) => [...node.children].find((c) => c.localName === name);
const all = (node: Element, name: string) => [...node.children].filter((c) => c.localName === name);
/** Giá trị trong phần thuộc tính, ví dụ dấu của dấu mũ hay kiểu ngoặc. */
function setting(node: Element, group: string, name: string): string | null {
  const found = child(node, group) && child(child(node, group) as Element, name);
  if (!found) return null;
  return attribute(found, "val") ?? "";
}

const FUNCTIONS = /^(sin|cos|tan|cot|log|ln|lim|max|min|exp|gcd)$/;
const SYMBOLS: Record<string, string> = {
  "∑": "\\sum",
  "∏": "\\prod",
  "∫": "\\int",
  "∬": "\\iint",
  "∮": "\\oint",
  "⋃": "\\bigcup",
  "⋂": "\\bigcap",
  "×": "\\times ",
  "÷": "\\div ",
  "·": "\\cdot ",
  "⋅": "\\cdot ",
  "±": "\\pm ",
  "≤": "\\le ",
  "≥": "\\ge ",
  "≠": "\\ne ",
  "≈": "\\approx ",
  "→": "\\to ",
  "⇒": "\\Rightarrow ",
  "⇔": "\\Leftrightarrow ",
  "∞": "\\infty ",
  "∈": "\\in ",
  "∉": "\\notin ",
  "∅": "\\varnothing ",
  "°": "^\\circ ",
  "∠": "\\angle ",
  "⊥": "\\perp ",
  "−": "-",
  π: "\\pi ",
  α: "\\alpha ",
  β: "\\beta ",
  γ: "\\gamma ",
  Δ: "\\Delta ",
  λ: "\\lambda ",
  φ: "\\varphi ",
  ω: "\\omega ",
  Ω: "\\Omega ",
  μ: "\\mu ",
  ρ: "\\rho ",
};
const ACCENTS: Record<string, string> = {
  "\u0302": "\\widehat",
  "\u0305": "\\overline",
  "\u0304": "\\overline",
  "\u0303": "\\tilde",
  "\u20d7": "\\overrightarrow",
  "\u2192": "\\overrightarrow",
  "\u0307": "\\dot",
};

/** Chữ nghiêng của Word là ký tự riêng (𝑥), đưa về chữ thường; chữ có dấu thì không phải ký hiệu toán. */
function plain(text: string): string {
  const flat = text.normalize("NFKC").replace(/[\\{}$%&#_^]/g, (c) => (c === "\\" ? "" : `\\${c}`));
  if (FUNCTIONS.test(flat.trim())) return `\\${flat.trim()} `;
  if (/[À-ỹđĐ]/.test(flat)) return `\\text{${flat}}`;
  return [...flat].map((c) => SYMBOLS[c] ?? c).join("");
}

const fence = (mark: string, side: "left" | "right") => {
  const shown = /^[{}]$/.test(mark) ? `\\${mark}` : mark || ".";
  return `\\${side}${shown}`;
};

function inside(node: Element | undefined): string {
  return node ? [...node.children].map(piece).join("") : "";
}
const part = (node: Element, name: string) => inside(child(node, name)).trim();
/** Cơ số dài hơn một ký tự phải có ngoặc nhọn để số mũ ôm đúng cả cụm. */
const base = (tex: string) => (/^(\\?[A-Za-z]+|\d+|.)$/.test(tex) ? tex : `{${tex}}`);

function piece(node: Element): string {
  switch (node.localName) {
    case "r": {
      const text = all(node, "t")
        .map((t) => t.textContent)
        .join("");
      return plain(text);
    }
    case "f": {
      const [top, bottom] = [part(node, "num"), part(node, "den")];
      return setting(node, "fPr", "type") === "noBar"
        ? `\\binom{${top}}{${bottom}}`
        : `\\frac{${top}}{${bottom}}`;
    }
    case "sSup":
      return `${base(part(node, "e"))}^{${part(node, "sup")}}`;
    case "sSub":
      return `${base(part(node, "e"))}_{${part(node, "sub")}}`;
    case "sSubSup":
      return `${base(part(node, "e"))}_{${part(node, "sub")}}^{${part(node, "sup")}}`;
    case "rad": {
      const degree = part(node, "deg");
      return `\\sqrt${degree ? `[${degree}]` : ""}{${part(node, "e")}}`;
    }
    case "d": {
      const open = setting(node, "dPr", "begChr") ?? "(";
      const close = setting(node, "dPr", "endChr") ?? ")";
      const body = all(node, "e")
        .map((e) => inside(e).trim())
        .join(setting(node, "dPr", "sepChr") ?? "|");
      return `${fence(open, "left")}${body}${fence(close, "right")}`;
    }
    case "nary": {
      const mark = setting(node, "naryPr", "chr") ?? "∫";
      const [low, high] = [part(node, "sub"), part(node, "sup")];
      return `${SYMBOLS[mark] ?? mark}${low && `_{${low}}`}${high && `^{${high}}`} ${part(node, "e")}`;
    }
    case "func":
      return `${part(node, "fName")} ${part(node, "e")}`;
    case "limLow":
      return `${part(node, "e")}_{${part(node, "lim")}}`;
    case "limUpp":
      return `\\overset{${part(node, "lim")}}{${part(node, "e")}}`;
    case "acc":
      return `${ACCENTS[setting(node, "accPr", "chr") ?? "\u0302"] ?? "\\widehat"}{${part(node, "e")}}`;
    case "bar":
      return `${setting(node, "barPr", "pos") === "top" ? "\\overline" : "\\underline"}{${part(node, "e")}}`;
    case "groupChr":
      return part(node, "e");
    case "eqArr":
      return `\\begin{aligned}${all(node, "e")
        .map((e) => inside(e).trim())
        .join("\\\\")}\\end{aligned}`;
    case "m":
      return `\\begin{matrix}${all(node, "mr")
        .map((row) =>
          all(row, "e")
            .map((e) => inside(e).trim())
            .join("&"),
        )
        .join("\\\\")}\\end{matrix}`;
    // Phần thuộc tính không phải nội dung.
    default:
      return node.localName.endsWith("Pr") ? "" : inside(node);
  }
}

export const toLatex = (math: Element): string => inside(math).replace(/\s+/g, " ").trim();
