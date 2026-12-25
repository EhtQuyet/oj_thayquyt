import { expect, test } from "vitest";
import { linesOf, namesFrom, namesInFile, tableOf } from "./names.ts";
import { writeZip } from "./zip.ts";

const table = (text: string) => namesFrom(tableOf(text));

test("chỉ lấy cột họ tên, bỏ dòng tiêu đề và dòng tổng", () => {
  expect(
    table(
      "TRƯỜNG TIỂU HỌC A\t\t\nSTT\tHọ và tên\tNgày sinh\n1\tNguyễn Văn An\t01/02/2016\n2\t Trần  Thị Bình \t03/04/2016\n\tTổng số: 2\t",
    ),
  ).toEqual(["Nguyễn Văn An", "Trần Thị Bình"]);
});

test("họ đệm và tên ở hai cột, có hay không có tiêu đề riêng", () => {
  expect(table("STT\tHọ và tên đệm\tTên\n1\tLê Minh\tKhôi")).toEqual(["Lê Minh Khôi"]);
  expect(table("STT\tHọ và tên\t\n1\tLê Minh\tKhôi\n2\tĐỗ\tHà")).toEqual(["Lê Minh Khôi", "Đỗ Hà"]);
});

test("không có tiêu đề thì tìm cột giống họ tên nhất", () => {
  expect(table("1\tHS001\tNguyễn Văn An\tNam\n2\tHS002\tTrần Bình\tNữ")).toEqual([
    "Nguyễn Văn An",
    "Trần Bình",
  ]);
});

test("gõ tay: bỏ số thứ tự và dòng trống", () => {
  expect(linesOf("1. Nguyễn Văn An\n\n2) Trần Bình\nLê Hà")).toEqual([
    "Nguyễn Văn An",
    "Trần Bình",
    "Lê Hà",
  ]);
});

test("tệp .xlsx: đọc trang tính đầu, ô trống ở giữa không làm lệch cột", async () => {
  const x = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  const r = 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const files = {
    "xl/workbook.xml": `<workbook ${x} ${r}><sheets><sheet name="4A" sheetId="2" r:id="rId7"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId7" Target="worksheets/sheet2.xml"/></Relationships>`,
    "xl/sharedStrings.xml": `<sst ${x}><si><t>Họ và tên</t></si><si><r><t>Nguyễn </t></r><r><t>Văn An</t></r></si></sst>`,
    "xl/worksheets/sheet1.xml": `<worksheet ${x}><sheetData/></worksheet>`,
    "xl/worksheets/sheet2.xml": `<worksheet ${x}><sheetData><row r="1"><c r="C1" t="s"><v>0</v></c></row><row r="2"><c r="A2"><v>1</v></c><c r="C2" t="s"><v>1</v></c></row><row r="3"><c r="C3" t="inlineStr"><is><t>Trần Bình</t></is></c></row></sheetData></worksheet>`,
  };
  const zip = writeZip(Object.entries(files).map(([path, text]) => ({ path, text })));
  expect(await namesInFile(new File([zip], "lop.xlsx"))).toEqual(["Nguyễn Văn An", "Trần Bình"]);
  await expect(namesInFile(new File(["x"], "lop.xls"))).rejects.toThrow("đời cũ");
});
