import katex from "katex";
import "katex/contrib/mhchem";
import { escapeXml } from "./sheet.ts";

/**
 * Đổi công thức LaTeX sang Equation của Word (OMML), nên mở bằng Word vẫn sửa được từng ký hiệu.
 * KaTeX đọc LaTeX và cho ra MathML, ở đây chỉ đổi MathML sang dạng của Word.
 */

const run = (text: string, plain = false) =>
  text
    ? `<m:r>${plain ? '<m:rPr><m:sty m:val="p"/></m:rPr>' : ""}<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/></w:rPr><m:t xml:space="preserve">${escapeXml(text)}</m:t></m:r>`
    : "";
const upright = (text: string) =>
  `<m:r><m:rPr><m:nor/></m:rPr><w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/></w:rPr><m:t xml:space="preserve">${escapeXml(text)}</m:t></m:r>`;
const kids = (node: Element) => [...node.children];
/** Chữ đứng, như ký hiệu hoá học hay tên hàm. */
const isUpright = (node: Element) =>
  node.localName === "mi" &&
  ((node.textContent ?? "").length > 1 || node.getAttribute("mathvariant") === "normal");
const SCRIPTS = ["msub", "msup", "msubsup"];
/** Nối các phần đứng cạnh nhau. */
function all(nodes: Element[]): string {
  const out: string[] = [];
  let letters = "";
  const flush = () => {
    if (letters) out.push(upright(letters));
    letters = "";
  };
  for (const node of nodes) {
    // "Na" là một ký hiệu, không phải N nhân a.
    if (isUpright(node)) {
      letters += node.textContent ?? "";
      continue;
    }
    flush();
    const [base] = kids(node);
    const before = out.at(-1);
    // Công thức hoá học đặt chỉ số vào một chỗ trống đứng sau ký hiệu; Word cần nó gắn vào ký hiệu.
    if (before && base && SCRIPTS.includes(node.localName) && !convert(base)) {
      out[out.length - 1] = scripts(node, before);
      continue;
    }
    const made = convert(node);
    if (made) out.push(made);
  }
  flush();
  return out.join("");
}
/** Phần tử con thứ i, gói trong thẻ mà Word cần. */
const part = (tag: string, node: Element | undefined) =>
  `<m:${tag}>${node ? convert(node) : ""}</m:${tag}>`;

/** Chỉ số trên, dưới của `base`, là phần đã đổi xong. */
function scripts(node: Element, base: string): string {
  const [, b, c] = kids(node);
  const e = `<m:e>${base}</m:e>`;
  if (node.localName === "msup") return `<m:sSup>${e}${part("sup", b)}</m:sSup>`;
  if (node.localName === "msub") return `<m:sSub>${e}${part("sub", b)}</m:sSub>`;
  return `<m:sSubSup>${e}${part("sub", b)}${part("sup", c)}</m:sSubSup>`;
}

const isFence = (node: Element | undefined) =>
  node?.localName === "mo" && node.getAttribute("fence") === "true";
const ACCENTS: Record<string, string> = {
  "^": "\u0302",
  ˆ: "\u0302",
  "~": "\u0303",
  "˜": "\u0303",
  "→": "\u20d7",
  "⃗": "\u20d7",
  "˙": "\u0307",
  "¨": "\u0308",
};
const BARS = /^[ˉ¯‾_―–-]$/;

function row(nodes: Element[]): string {
  // \left( ... \right): ngoặc phải cao theo phần bên trong.
  const [first] = nodes;
  const last = nodes.at(-1);
  if (first && last && nodes.length > 1 && isFence(first) && isFence(last)) {
    const open = escapeXml(first.textContent ?? "");
    const close = escapeXml(last.textContent ?? "");
    return `<m:d><m:dPr><m:begChr m:val="${open}"/><m:endChr m:val="${close}"/></m:dPr><m:e>${all(nodes.slice(1, -1))}</m:e></m:d>`;
  }
  // Hệ phương trình chỉ có ngoặc nhọn bên trái.
  if (first && last && nodes.length === 2 && isFence(first) && last.localName === "mtable") {
    return `<m:d><m:dPr><m:begChr m:val="${escapeXml(first.textContent ?? "")}"/><m:endChr m:val=""/></m:dPr><m:e>${convert(last)}</m:e></m:d>`;
  }
  return all(nodes);
}

function convert(node: Element): string {
  const [a, b, c] = kids(node);
  const text = node.textContent ?? "";
  switch (node.localName) {
    case "semantics":
      return a ? convert(a) : "";
    case "annotation":
    case "mphantom":
      return "";
    case "mi":
      return isUpright(node) ? upright(text) : run(text);
    case "mn":
      return run(text, true);
    case "mtext":
      return run(text.replace(/\u00a0/g, " "), true);
    case "mo":
      // U+2061 là dấu "áp dụng hàm", không có hình.
      return run(text.replace(/[\u2061-\u2064]/g, ""), true);
    case "mspace":
      return parseFloat(node.getAttribute("width") ?? "0") > 0.1 ? run(" ", true) : "";
    case "mfrac": {
      const bare = /^0/.test(node.getAttribute("linethickness") ?? "");
      return `<m:f>${bare ? '<m:fPr><m:type m:val="noBar"/></m:fPr>' : ""}${part("num", a)}${part("den", b)}</m:f>`;
    }
    case "msqrt":
      return `<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/><m:e>${row(kids(node))}</m:e></m:rad>`;
    case "mroot":
      return `<m:rad>${part("deg", b)}${part("e", a)}</m:rad>`;
    case "msup":
    case "msub":
    case "msubsup":
      return scripts(node, a ? convert(a) : "");
    case "mover": {
      // Mũi tên phản ứng không ghi điều kiện.
      if (a && b && !convert(b)) return convert(a);
      const mark = (b?.textContent ?? "").trim();
      if (BARS.test(mark)) {
        return `<m:bar><m:barPr><m:pos m:val="top"/></m:barPr>${part("e", a)}</m:bar>`;
      }
      const accent = ACCENTS[mark];
      return accent
        ? `<m:acc><m:accPr><m:chr m:val="${accent}"/></m:accPr>${part("e", a)}</m:acc>`
        : `<m:limUpp>${part("e", a)}${part("lim", b)}</m:limUpp>`;
    }
    case "munder":
      return `<m:limLow>${part("e", a)}${part("lim", b)}</m:limLow>`;
    case "munderover":
      return `<m:limUpp><m:e><m:limLow>${part("e", a)}${part("lim", b)}</m:limLow></m:e>${part("lim", c)}</m:limUpp>`;
    case "mtable": {
      const rows = kids(node).map((line) => kids(line));
      const wide = Math.max(1, ...rows.map((cells) => cells.length));
      return `<m:m><m:mPr><m:mcs><m:mc><m:mcPr><m:count m:val="${wide}"/><m:mcJc m:val="left"/></m:mcPr></m:mc></m:mcs></m:mPr>${rows
        .map(
          (cells) =>
            `<m:mr>${Array.from({ length: wide }, (_, i) => part("e", cells[i])).join("")}</m:mr>`,
        )
        .join("")}</m:m>`;
    }
    default:
      return node.children.length > 0 ? row(kids(node)) : run(text);
  }
}

/** null khi công thức viết sai, để chỗ gọi in nguyên văn. */
export function wordFormula(tex: string): string | null {
  try {
    const html = katex.renderToString(tex, { output: "mathml", throwOnError: true, strict: false });
    const from = html.indexOf("<math");
    const to = html.lastIndexOf("</math>") + "</math>".length;
    const doc = new DOMParser().parseFromString(html.slice(from, to), "application/xml");
    if (doc.getElementsByTagName("parsererror").length > 0) return null;
    return `<m:oMath>${convert(doc.documentElement)}</m:oMath>`;
  } catch {
    return null;
  }
}
