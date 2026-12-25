import { readZip } from "./zip.ts";

const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").replace(/[đĐ]/g, "d").toLowerCase().trim();
const tidy = (text: string) => text.normalize("NFC").replace(/\s+/g, " ").trim();
/** Tên không có chữ số, để "Tổng số: 40" ở cuối bảng không thành một bạn. */
const isName = (text: string) => /^[\p{L}][\p{L}\p{M}\s.'’-]+$/u.test(text);

const FULL = /^(ho( va|,)? ten|ho ten|ten hoc sinh|ho va ten hoc sinh|hoc sinh)$/;
const FAMILY = /^ho\b/;
const GIVEN = /^ten$/;

/** Cột nào chứa họ tên. Sổ điểm hay tách họ đệm và tên thành hai cột liền nhau. */
function nameColumns(rows: string[][]): { from: number; columns: number[] } {
  for (const [i, row] of rows.slice(0, 20).entries()) {
    const heads = Array.from(row, (c) => plain(c ?? "").replace(/\s+/g, " "));
    const full = heads.findIndex((h) => FULL.test(h));
    const given = heads.findIndex((h) => GIVEN.test(h));
    const family = heads.findIndex((h) => FAMILY.test(h));
    if (given > 0 && family >= 0 && family !== given)
      return { from: i + 1, columns: [family, given] };
    if (full >= 0) {
      // Ô tiêu đề gộp hai cột: cột bên phải không có tiêu đề mà vẫn có chữ.
      const next = rows.slice(i + 1).filter((r) => isName(tidy(r[full + 1] ?? ""))).length;
      const merged = !heads[full + 1] && next > (rows.length - i - 1) / 2;
      return { from: i + 1, columns: merged ? [full, full + 1] : [full] };
    }
  }
  // Không có tiêu đề: lấy cột nhiều ô trông giống họ tên nhất.
  const width = Math.max(0, ...rows.map((r) => r.length));
  const score = (c: number) =>
    rows.filter((r) => {
      const text = tidy(r[c] ?? "");
      return isName(text) && text.includes(" ");
    }).length;
  const best = Array.from({ length: width }, (_, c) => c).reduce(
    (a, b) => (score(b) > score(a) ? b : a),
    0,
  );
  return { from: 0, columns: [best] };
}

/** Lấy họ tên từ một bảng; chỉ đọc cột tên, ngày sinh và các cột khác bị bỏ qua. */
export function namesFrom(rows: string[][]): string[] {
  const { from, columns } = nameColumns(rows);
  return rows
    .slice(from)
    .map((r) => tidy(columns.map((c) => r[c] ?? "").join(" ")))
    .filter(isName);
}

/** Mỗi dòng một tên; gỡ số thứ tự nếu người dán chép cả "1. Nguyễn Văn An". */
export const linesOf = (text: string) =>
  text
    .split(/\r?\n/)
    .map((line) => tidy(line.replace(/^\s*\d+\s*[.)-]?\s+/, "")))
    .filter(Boolean);

export class SheetError extends Error {}

/** So tên không kể tiền tố, vì có phần mềm ghi `x:row` thay cho `row`. */
const elements = (node: Document | Element, name: string) =>
  [...node.getElementsByTagName("*")].filter((e) => e.localName === name);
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
  const link = [...(first?.attributes ?? [])].find((a) => /(^|:)id$/.test(a.name))?.value;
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

/** Đọc ngay trên máy của giáo viên. Tệp không được gửi đi đâu. */
export async function namesInFile(file: File): Promise<string[]> {
  if (file.size > MAX_BYTES) throw new SheetError("Tệp nặng quá 5 MB. Chép cột họ tên rồi dán.");
  if (/\.xls$/i.test(file.name)) {
    throw new SheetError(
      "Đây là tệp Excel đời cũ. Lưu lại thành .xlsx, hoặc chép cột tên rồi dán.",
    );
  }
  let rows: string[][];
  if (/\.xlsx$/i.test(file.name)) {
    rows = await readXlsx(file);
  } else {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const wide = bytes[0] === 0xff && bytes[1] === 0xfe;
    rows = tableOf(new TextDecoder(wide ? "utf-16le" : "utf-8").decode(bytes));
  }
  const names = namesFrom(rows);
  if (names.length === 0) {
    throw new SheetError("Không thấy cột họ tên trong tệp. Chép cột đó rồi dán vào ô bên dưới.");
  }
  return names;
}
