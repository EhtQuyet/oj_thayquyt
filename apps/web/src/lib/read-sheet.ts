import { readZip } from "./zip.ts";

export class SheetError extends Error {}

/** So tên không kể tiền tố, vì có phần mềm ghi `x:row` thay cho `row`. */
export const elements = (node: Document | Element, name: string) =>
  [...node.getElementsByTagName("*")].filter((e) => e.localName === name);
/** Thuộc tính, cũng không kể tiền tố. */
export const attribute = (node: Element | undefined, name: string) =>
  [...(node?.attributes ?? [])].find((a) => a.name.replace(/^.*:/, "") === name)?.value;
/** Chữ của một ô, bỏ phần phiên âm mà Excel đôi khi gắn kèm. */
const textOf = (node: Element) =>
  elements(node, "t")
    .filter((t) => t.parentElement?.localName !== "rPh")
    .map((t) => t.textContent)
    .join("");
const columnOf = (ref: string) =>
  [...ref.replace(/\d+/g, "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

async function readXlsx(file: File): Promise<string[][]> {
  const wanted =
    /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/;
  const entries = await readZip(await file.arrayBuffer(), (path) => wanted.test(path));
  const open = (path: string) => {
    const found = entries.find((e) => e.path === path);
    return (
      found &&
      new DOMParser().parseFromString(new TextDecoder().decode(found.bytes), "application/xml")
    );
  };
  // Trang tính đầu tiên theo thứ tự trong Excel, không phải theo số trong tên tệp.
  const book = open("xl/workbook.xml");
  const first = book && elements(book, "sheet")[0];
  const link = attribute(first, "id");
  const rels = open("xl/_rels/workbook.xml.rels");
  const target = rels
    ? elements(rels, "Relationship")
        .find((r) => r.getAttribute("Id") === link)
        ?.getAttribute("Target")
    : null;
  const path = target ? `xl/${target.replace(/^\/?xl\//, "")}` : "xl/worksheets/sheet1.xml";
  const sheet = open(path);
  if (!sheet) throw new SheetError("Không đọc được bảng trong tệp này. Mở Excel rồi chép và dán.");
  const strings = open("xl/sharedStrings.xml");
  const shared = strings ? elements(strings, "si").map(textOf) : [];
  return elements(sheet, "row").map((row) => {
    const cells: string[] = [];
    for (const [i, cell] of elements(row, "c").entries()) {
      const ref = cell.getAttribute("r");
      const value = elements(cell, "v")[0]?.textContent ?? "";
      const kind = cell.getAttribute("t");
      cells[ref ? columnOf(ref) : i] =
        kind === "s" ? (shared[Number(value)] ?? "") : kind === "inlineStr" ? textOf(cell) : value;
    }
    return Array.from(cells, (c) => c ?? "");
  });
}

/** Tách dòng theo tab, chấm phẩy hoặc phẩy, tuỳ dấu nào có trong bảng. */
export function tableOf(text: string): string[][] {
  const mark = ["\t", ";", ","].find((m) => text.includes(m)) ?? "\t";
  return text
    .split(/\r?\n/)
    .map((line) => line.split(mark).map((c) => c.trim().replace(/^"(.*)"$/, "$1")));
}

const MAX_BYTES = 5 * 1024 * 1024;

/** `instead`: cách làm khác khi tệp không đọc được, viết tiếp sau dấu phẩy. */
export async function readTable(file: File, instead: string): Promise<string[][]> {
  if (file.size > MAX_BYTES)
    throw new SheetError(`Tệp nặng quá 5 MB. Chia nhỏ ra, hoặc ${instead}.`);
  if (/\.xls$/i.test(file.name)) {
    throw new SheetError(`Đây là tệp Excel đời cũ. Lưu lại thành .xlsx, hoặc ${instead}.`);
  }
  if (/\.xlsx$/i.test(file.name)) return readXlsx(file);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const wide = bytes[0] === 0xff && bytes[1] === 0xfe;
  return tableOf(new TextDecoder(wide ? "utf-16le" : "utf-8").decode(bytes));
}
