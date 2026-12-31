import { writeZip } from "./zip.ts";

type Cell = string | number | null;

export const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
export const RELS = "http://schemas.openxmlformats.org/package/2006/relationships";
export const OFFICE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml";

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
export const escapeXml = (text: string) =>
  text
    // Ký tự điều khiển không được phép có trong XML, Excel sẽ báo tệp hỏng.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replace(/[&<>"]/g, (c) => ENTITIES[c] ?? c);

/** 0 là A, 26 là AA. */
const column = (index: number): string =>
  (index >= 26 ? column(Math.floor(index / 26) - 1) : "") + String.fromCharCode(65 + (index % 26));

/** Số ghi là số để tính tiếp được. Chữ luôn ghi là chữ, nên tên bắt đầu bằng "=" không thành công thức. */
function cellXml(value: Cell, ref: string, style: number) {
  if (value === null || value === "") return "";
  return typeof value === "number"
    ? `<c r="${ref}" s="${style}"><v>${value}</v></c>`
    : `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
}

const MAX_WIDTH = 50;
const widthOf = (rows: Cell[][], index: number) =>
  Math.min(MAX_WIDTH, Math.max(...rows.map((r) => String(r[index] ?? "").length)) + 3);

/** Tệp .xlsx một trang tính. Dòng đầu là tên cột: in đậm và đứng yên khi cuộn. */
export function sheetFile(rows: Cell[][]): Blob {
  const cols = (rows[0] ?? []).map(
    (_, i) => `<col min="${i + 1}" max="${i + 1}" width="${widthOf(rows, i)}" customWidth="1"/>`,
  );
  const body = rows.map(
    (row, y) =>
      `<row r="${y + 1}">${row.map((v, x) => cellXml(v, `${column(x)}${y + 1}`, y === 0 ? 1 : 0)).join("")}</row>`,
  );
  const font = '<sz val="11"/><name val="Calibri"/>';
  const files = {
    "[Content_Types].xml": `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TYPE}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${TYPE}.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${TYPE}.worksheet+xml"/></Types>`,
    "_rels/.rels": `<Relationships xmlns="${RELS}"><Relationship Id="rId1" Type="${OFFICE}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<workbook xmlns="${MAIN}" xmlns:r="${OFFICE}"><sheets><sheet name="ThayQuyt" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<Relationships xmlns="${RELS}"><Relationship Id="rId1" Type="${OFFICE}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${OFFICE}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": `<styleSheet xmlns="${MAIN}"><fonts count="2"><font>${font}</font><font><b/>${font}</font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0"/><xf xfId="0" fontId="1" applyFont="1"/></cellXfs></styleSheet>`,
    "xl/worksheets/sheet1.xml": `<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols.join("")}</cols><sheetData>${body.join("")}</sheetData></worksheet>`,
  };
  const zip = writeZip(Object.entries(files).map(([path, text]) => ({ path, text: XML + text })));
  return new Blob([zip], { type: `${TYPE}.sheet` });
}

export const downloadSheet = (name: string, rows: Cell[][]) =>
  saveFile(`${name}.xlsx`, sheetFile(rows));

export function saveFile(name: string, content: Blob) {
  const url = URL.createObjectURL(content);
  const link = document.createElement("a");
  link.href = url;
  link.download = name.replace(/[\\/:*?"<>|]+/g, " ").trim();
  link.click();
  // Vài trình duyệt chưa kịp đọc nếu thu hồi ngay.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
