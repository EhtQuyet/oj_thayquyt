import { readTable, SheetError } from "./read-sheet.ts";

export { SheetError, tableOf } from "./read-sheet.ts";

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

/** Đọc ngay trên máy của giáo viên. Tệp không được gửi đi đâu. */
export async function namesInFile(file: File): Promise<string[]> {
  const rows = await readTable(file, "chép cột họ tên rồi dán");
  const names = namesFrom(rows);
  if (names.length === 0) {
    throw new SheetError("Không thấy cột họ tên trong tệp. Chép cột đó rồi dán vào ô bên dưới.");
  }
  return names;
}
