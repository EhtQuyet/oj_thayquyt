import { toLatex } from "./omml.ts";
import { attribute as attr, elements } from "./read-sheet.ts";
import { readZip, ZipError } from "./zip.ts";

/** Kiểu chữ có thể dùng để đánh dấu đáp án đúng. */
export interface Style {
  underline: boolean;
  highlight: boolean;
  bold: boolean;
  color: string;
}
export const PLAIN: Style = { underline: false, highlight: false, bold: false, color: "" };

/** Chữ kèm kiểu của từng ký tự. Hình nằm giữa chữ dưới dạng một ký tự riêng, xem `imageMark`. */
export interface Rich {
  text: string;
  /** Dài bằng `text`. */
  style: Style[];
}
/** Ảnh thứ `index` trong đề. Vùng ký tự này không có chữ thật nào dùng. */
export const imageMark = (index: number) => String.fromCharCode(0xe000 + index);
export const IMAGE_MARKS = /[\ue000-\uefff]/g;
/** Chỗ có công thức hay hình mà trình duyệt không đọc được. */
export const LOST = "\uf8ff";

export interface WordText extends Rich {
  /** Đường dẫn trong tệp, theo thứ tự của `imageMark`. */
  images: string[];
}

const child = (node: Element | undefined, name: string) =>
  [...(node?.children ?? [])].find((c) => c.localName === name);
const isOn = (node: Element | undefined) =>
  node !== undefined && !/^(0|false|none)$/.test(attr(node, "val") ?? "");

const RAISED: Record<string, string> = {
  ...Object.fromEntries(
    [..."0123456789+-=()n"].map((c, i) => [c, [..."⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿ"][i] ?? c]),
  ),
  "−": "⁻",
  o: "°",
};
const LOWERED: Record<string, string> = {
  ...Object.fromEntries([..."0123456789+-=()"].map((c, i) => [c, [..."₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎"][i] ?? c])),
  "−": "₋",
};
/** Chỉ số trên, dưới: x² và H₂O viết được bằng chữ thường, còn lại thành công thức. */
function shifted(text: string, where: string | undefined): string {
  if (!text.trim() || (where !== "superscript" && where !== "subscript")) return text;
  const map = where === "superscript" ? RAISED : LOWERED;
  if ([...text.trim()].every((c) => map[c])) return [...text].map((c) => map[c] ?? c).join("");
  return `$${where === "superscript" ? "^" : "_"}{${text.trim()}}$`;
}

const PICTURE = /\.(png|jpe?g|gif|webp)$/i;
const FORMATS: Record<string, (n: number) => string> = {
  decimal: String,
  upperLetter: (n) => String.fromCharCode(64 + n),
  lowerLetter: (n) => String.fromCharCode(96 + n),
  upperRoman: (n) => ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"][n] ?? `${n}`,
};

/** Số thứ tự do Word tự đánh ("Câu 1.", "A.") không nằm trong chữ, phải tự đếm lại. */
function numbering(doc: Document | null, styles: Document | null) {
  type Level = { start: number; format: string; text: string };
  const kinds = new Map<string, Map<number, Level>>();
  const lists = new Map<string, { kind: string; starts: Map<number, number> }>();
  for (const kind of doc ? elements(doc, "abstractNum") : []) {
    const levels = new Map<number, Level>();
    for (const level of elements(kind, "lvl")) {
      levels.set(Number(attr(level, "ilvl")), {
        start: Number(attr(child(level, "start"), "val") ?? 1),
        format: attr(child(level, "numFmt"), "val") ?? "decimal",
        text: attr(child(level, "lvlText"), "val") ?? "",
      });
    }
    kinds.set(attr(kind, "abstractNumId") ?? "", levels);
  }
  for (const list of doc ? elements(doc, "num") : []) {
    const starts = new Map<number, number>();
    for (const change of elements(list, "lvlOverride")) {
      const start = attr(child(change, "startOverride"), "val");
      if (start) starts.set(Number(attr(change, "ilvl")), Number(start));
    }
    lists.set(attr(list, "numId") ?? "", {
      kind: attr(child(list, "abstractNumId"), "val") ?? "",
      starts,
    });
  }
  const ofStyle = new Map<string, Element>();
  for (const style of styles ? elements(styles, "style") : []) {
    const found = child(child(style, "pPr"), "numPr");
    if (found) ofStyle.set(attr(style, "styleId") ?? "", found);
  }
  const counts = new Map<string, number[]>();
  const begun = new Set<string>();
  return (settings: Element | undefined): string => {
    const own =
      child(settings, "numPr") ?? ofStyle.get(attr(child(settings, "pStyle"), "val") ?? "");
    const numId = attr(child(own, "numId"), "val") ?? "";
    const list = lists.get(numId);
    const levels = list && kinds.get(list.kind);
    if (!list || !levels) return "";
    const at = Number(attr(child(own, "ilvl"), "val") ?? 0);
    const count = counts.get(list.kind) ?? [];
    counts.set(list.kind, count);
    // Danh sách mới có số bắt đầu riêng thì đếm lại từ đó.
    const fresh = list.starts.get(at);
    const restart = fresh !== undefined && !begun.has(`${numId}:${at}`);
    begun.add(`${numId}:${at}`);
    const start = levels.get(at)?.start ?? 1;
    count[at] = restart ? fresh : (count[at] ?? start - 1) + 1;
    count.length = at + 1;
    const level = levels.get(at);
    if (!level || level.format === "bullet") return "";
    const label = level.text.replace(/%(\d)/g, (_, n: string) => {
      const index = Number(n) - 1;
      const format = FORMATS[levels.get(index)?.format ?? "decimal"] ?? String;
      return format(count[index] ?? levels.get(index)?.start ?? 1);
    });
    return label && `${label} `;
  };
}

/** Bung đề .docx thành chữ. Mỗi đoạn một dòng; các ô cùng hàng của bảng cách nhau bằng tab. */
export async function readWord(file: ArrayBuffer): Promise<WordText> {
  const wanted = /^word\/(document|numbering|styles|_rels\/document\.xml)\.(xml|rels)$/;
  const entries = await readZip(file, (path) => wanted.test(path));
  const open = (path: string) => {
    const found = entries.find((e) => e.path === path);
    return found
      ? new DOMParser().parseFromString(new TextDecoder().decode(found.bytes), "application/xml")
      : null;
  };
  const doc = open("word/document.xml");
  const body = doc && elements(doc, "body")[0];
  if (!body) throw new ZipError("Tệp này không phải tệp Word");
  const links = new Map(
    elements(open("word/_rels/document.xml.rels") ?? doc, "Relationship").map((r) => [
      r.getAttribute("Id") ?? "",
      `word/${(r.getAttribute("Target") ?? "").replace(/^\/?word\//, "")}`,
    ]),
  );
  const label = numbering(open("word/numbering.xml"), open("word/styles.xml"));

  const out: WordText = { text: "", style: [], images: [] };
  let afterFormula = false;
  const say = (raw: string, style: Style) => {
    const text = raw.normalize("NFC");
    if (!text) return;
    // Hai công thức sát nhau, hoặc công thức sát chữ số, thì dấu $ bị hiểu nhầm.
    const gap = afterFormula && /^[\d$]/.test(text) ? " " : "";
    afterFormula = false;
    out.text += gap + text;
    for (let i = 0; i < gap.length + text.length; i++) out.style.push(style);
  };
  const formula = (tex: string, style: Style) => {
    if (!tex) return;
    say(`$${tex}$`, style);
    afterFormula = true;
  };
  const styleOf = (settings: Element | undefined): Style => {
    const shade = attr(child(settings, "shd"), "fill") ?? "";
    return {
      underline: isOn(child(settings, "u")),
      highlight:
        isOn(child(settings, "highlight")) || (shade !== "" && !/^(auto|ffffff)$/i.test(shade)),
      bold: isOn(child(settings, "b")),
      color: (attr(child(settings, "color"), "val") ?? "")
        .toLowerCase()
        .replace(/^(auto|000000)$/, ""),
    };
  };
  const picture = (id: string | undefined, style: Style) => {
    const path = links.get(id ?? "");
    if (path && PICTURE.test(path)) say(imageMark(out.images.push(path) - 1), style);
    else say(LOST, style);
  };
  const walk = (node: Element, style: Style): void => {
    switch (node.localName) {
      case "p": {
        const settings = child(node, "pPr");
        say(label(settings), styleOf(child(settings, "rPr")));
        for (const part of node.children) walk(part, style);
        say("\n", PLAIN);
        return;
      }
      case "r": {
        const settings = child(node, "rPr");
        if (isOn(child(settings, "vanish"))) return;
        const own = styleOf(settings);
        const where = attr(child(settings, "vertAlign"), "val");
        for (const part of node.children) {
          if (part.localName !== "t") walk(part, own);
          else {
            const text = shifted((part.textContent ?? "").replace(/\s/g, " "), where);
            say(text, own);
            if (text.startsWith("$")) afterFormula = true;
          }
        }
        return;
      }
      case "tab":
        return say("\t", style);
      case "br":
      case "cr":
        return say("\n", style);
      case "noBreakHyphen":
        return say("-", style);
      case "oMath":
        return formula(toLatex(node), style);
      case "blip":
        return picture(attr(node, "embed"), style);
      case "imagedata":
        return picture(attr(node, "id"), style);
      // Công thức MathType là một đối tượng nhúng, chỉ có hình xem trước kiểu cũ.
      case "object":
        return say(LOST, style);
      case "tr": {
        [...node.children]
          .filter((c) => c.localName === "tc")
          .forEach((cell, i) => {
            if (i > 0) say("\t", PLAIN);
            for (const part of cell.children) walk(part, PLAIN);
            // Bỏ dấu xuống dòng cuối ô để cả hàng nằm trên một dòng.
            while (out.text.endsWith("\n")) {
              out.text = out.text.slice(0, -1);
              out.style.pop();
            }
          });
        return say("\n", PLAIN);
      }
      // Phần đã xoá khi bật theo dõi thay đổi, bản dự phòng của hình, và các thuộc tính.
      case "del":
      case "moveFrom":
      case "Fallback":
      case "pPr":
      case "tblPr":
      case "sectPr":
        return;
      default:
        for (const part of node.children) walk(part, style);
    }
  };
  for (const node of body.children) walk(node, PLAIN);
  return out;
}

/** Lấy các ảnh được dùng ra khỏi tệp, đọc riêng để đề nhiều ảnh nặng vẫn đọc được phần chữ. */
export async function wordImages(file: ArrayBuffer, paths: string[]): Promise<Map<string, File>> {
  const entries = await readZip(file, (path) => paths.includes(path));
  return new Map(
    entries.map(({ path, bytes }) => [
      path,
      new File([new Uint8Array(bytes)], path.split("/").at(-1) ?? "hinh.png"),
    ]),
  );
}
