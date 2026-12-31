import { questionSchema } from "@thayquyt/contracts";
import { expect, test } from "vitest";
import {
  type FoundQuestion,
  questionsInFile,
  questionsInPaste,
  questionsInTable,
  SAMPLE_ROWS,
} from "./question-file.ts";
import { sheetFile } from "./sheet.ts";
import { wordImages } from "./word-file.ts";
import { writeZip } from "./zip.ts";

/** Câu rút gọn cho dễ so: đáp án đúng có dấu + ở đầu. */
const brief = ({ question: q }: FoundQuestion) => ({
  type: q.type,
  prompt: q.prompt,
  options: q.options.map((o) => (o.correct ? "+" : "") + o.text),
  ...(q.accepted.length > 0 && { accepted: q.accepted }),
});
const right = (found: FoundQuestion[]) =>
  found.map(({ question: q }) => q.options.map((o) => (o.correct ? "+" : "-")).join(""));

test("đề gõ thường: đáp án cùng dòng, khác dòng, dòng đáp án và lời giải", () => {
  const found = questionsInPaste(`ĐỀ KIỂM TRA 15 PHÚT
Câu 1: Số nguyên tố nhỏ nhất là
A. 0    B. 1    C. 2    D. 3
Đáp án: C
Lời giải: Số 2 chỉ chia hết cho 1 và 2.
Chọn C
Câu 2. Chọn các số chia hết cho 3.
A. 6
B. 7
C. 9
Đáp án: A, C
Câu 3 (2 điểm). Cho hai điểm A. Khi đó A. trùng B. khác
Chọn B
----- HẾT -----
Giám thị không giải thích gì thêm.`);
  expect(found.map(brief)).toEqual([
    { type: "single", prompt: "Số nguyên tố nhỏ nhất là", options: ["0", "1", "+2", "3"] },
    { type: "multiple", prompt: "Chọn các số chia hết cho 3.", options: ["+6", "7", "+9"] },
    expect.objectContaining({ type: "short" }),
  ]);
  expect(found[0]?.question.explanation).toBe("Số 2 chỉ chia hết cho 1 và 2.");
  expect(found[2]?.question.points).toBe(2);
  expect(found[0]?.notes).toEqual([]);
});

test("bảng đáp án ở cuối đề, đủ các cách ghi", () => {
  const four = [1, 2, 3, 4].map((n) => `Câu ${n}. Hỏi ${n}?\nA. a\nB. b\nC. c\nD. d`).join("\n");
  const keys = [
    "ĐÁP ÁN\n1.A 2.B 3.C 4.D",
    "ĐÁP ÁN\n1A, 2B, 3C, 4D",
    "BẢNG ĐÁP ÁN\nCâu\t1\t2\t3\t4\nĐáp án\tA\tB\tC\tD",
    "1\t2\t3\t4\nA\tB\tC\tD",
    "ĐÁP ÁN\n1\tA\n2\tB\n3\tC\n4\tD",
    "HƯỚNG DẪN GIẢI\nCâu 1: Chọn A\nvì thế\nCâu 2: Chọn B\nCâu 3: Chọn C\nCâu 4: Chọn D",
    "1-A; 2-B; 3-C; 4-D",
  ];
  for (const key of keys) {
    const found = questionsInPaste(`${four}\n${key}`);
    expect([key, right(found)]).toEqual([key, ["+---", "-+--", "--+-", "---+"]]);
    expect(found[3]?.question.options[3]?.text).toBe("d");
  }
});

test("đề ba phần kiểu tốt nghiệp, số câu đếm lại ở mỗi phần", () => {
  const found = questionsInPaste(`PHẦN I. Thí sinh trả lời từ câu 1 đến câu 2.
Câu 1. Một?
A. x B. y C. z D. t
Câu 2. Hai?
A. x B. y C. z D. t
PHẦN II. Trong mỗi ý a), b), c), d), thí sinh chọn đúng hoặc sai.
Câu 1. Cho hàm số.
a) Ý một.
b) Ý hai.
c) Ý ba.
d) Ý bốn.
PHẦN III. Trả lời ngắn.
Câu 1. Tính 1 + 1/2.
ĐÁP ÁN
PHẦN I
1.B 2.D
PHẦN II
Câu 1: ĐSĐS
PHẦN III
Câu 1: 1,5 hoặc 3/2`);
  expect(found.map((f) => f.notes)).toEqual([[], [], [], []]);
  expect(right(found)).toEqual(["-+--", "---+", "+-+-", ""]);
  expect(found.map((f) => f.question.type)).toEqual(["single", "single", "statements", "short"]);
  expect(found[3]?.question.accepted).toEqual(["1,5", "3/2"]);
});

test("ý đúng sai ghi ngay cuối ý", () => {
  const [found] = questionsInPaste(
    "Câu 1. Xét các ý sau.\na) Nước sôi ở 100 độ. (Đúng)\nb) Băng nặng hơn nước. (Sai)\nc) Hai (S)\nd) Ba - Đ",
  );
  expect(found && brief(found)).toEqual({
    type: "statements",
    prompt: "Xét các ý sau.",
    options: ["+Nước sôi ở 100 độ.", "Băng nặng hơn nước.", "Hai", "+Ba"],
  });
});

test("chỗ không chắc thì ghi lại cho thầy cô xem, không đoán", () => {
  const found = questionsInPaste(`Câu 1. Chưa có đáp án?
A. x
B. y
Dựa vào đoạn sau để trả lời câu 2.
Câu 2. Thiếu hết
Câu 3 và câu 4 dùng chung một hình.
Câu 5. Chọn sai chữ?
A. x
B. y
Đáp án: D`);
  expect(found.map((f) => f.question.prompt)).toEqual([
    "Chưa có đáp án?",
    "Thiếu hết\nCâu 3 và câu 4 dùng chung một hình.",
    "Chọn sai chữ?",
  ]);
  expect(found[0]?.notes).toEqual([
    'Bỏ đoạn sau đáp án cuối: "Dựa vào đoạn sau để trả lời câu 2."',
    "Chưa có đáp án đúng",
  ]);
  expect(found[1]?.notes).toEqual(["Ghi ít nhất một đáp án đúng"]);
  expect(found[2]?.notes).toContain("Chưa có đáp án đúng");
});

test("đoạn code giữ thụt dòng và nằm ở ô riêng, công thức không bị cắt nhầm", () => {
  const [code, tex] = questionsInPaste(`1. Đoạn sau in ra gì?
  for (int i = 0; i < 3; i++) {
    cout << i;
  }
A. 012
*B. 123
2. Tính $\\frac{A. B}{2}$ biết
A. $x^2$
B. $\\sqrt{2}$`);
  expect(code?.question).toMatchObject({
    prompt: "Đoạn sau in ra gì?",
    code: "for (int i = 0; i < 3; i++) {\n  cout << i;\n}",
  });
  expect(code && right([code])).toEqual(["-+"]);
  expect(tex && brief(tex)).toMatchObject({
    prompt: "Tính $\\frac{A. B}{2}$ biết",
    options: ["$x^2$", "$\\sqrt{2}$"],
  });
});

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const M = 'xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"';
const A = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"';
const R = 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const run = (text: string, style = "") =>
  `<w:r><w:rPr>${style}</w:rPr><w:t xml:space="preserve">${text}</w:t></w:r>`;
const p = (...parts: string[]) => `<w:p>${parts.join("")}</w:p>`;
const auto = (level: number, ...parts: string[]) =>
  `<w:p><w:pPr><w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="1"/></w:numPr></w:pPr>${parts.join("")}</w:p>`;
function docx(body: string) {
  const level = (n: number, format: string, text: string) =>
    `<w:lvl w:ilvl="${n}"><w:start w:val="1"/><w:numFmt w:val="${format}"/><w:lvlText w:val="${text}"/></w:lvl>`;
  const files = {
    "word/document.xml": `<w:document ${W} ${M} ${A} ${R}><w:body>${body}</w:body></w:document>`,
    "word/numbering.xml": `<w:numbering ${W}><w:abstractNum w:abstractNumId="0">${level(0, "decimal", "Câu %1.")}${level(1, "upperLetter", "%2.")}</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`,
    "word/_rels/document.xml.rels": `<Relationships><Relationship Id="rId5" Target="media/image1.png"/><Relationship Id="rId6" Target="media/image2.wmf"/></Relationships>`,
    "word/media/image1.png": "PNG",
  };
  const zip = writeZip(Object.entries(files).map(([path, text]) => ({ path, text })));
  return new File([zip], "De kiem tra.docx");
}
const picture = (id: string) => `<w:r><w:drawing><a:blip r:embed="${id}"/></w:drawing></w:r>`;
const math = (inner: string) => `<m:oMath>${inner}</m:oMath>`;
const mr = (text: string) => `<m:r><m:t>${text}</m:t></m:r>`;

test("tệp Word: số tự đánh, gạch chân đáp án, công thức, chỉ số và hình", async () => {
  const underline = '<w:u w:val="single"/>';
  const file = docx(
    [
      auto(
        0,
        run("Nghiệm của "),
        math(`<m:sSup><m:e>${mr("𝑥")}</m:e><m:sup>${mr("2")}</m:sup></m:sSup>${mr("=4")}`),
        run(" là"),
      ),
      auto(1, run("2")),
      auto(1, run("±2", underline)),
      auto(0, run("Công thức của nước?"), picture("rId5")),
      p(
        run("A. H"),
        run("2", '<w:vertAlign w:val="subscript"/>'),
        run("O"),
        "<w:r><w:tab/></w:r>",
        run("B", '<w:color w:val="FF0000"/>'),
        run(". CO"),
        "<w:r><w:tab/></w:r>",
        run("C. O"),
      ),
      auto(0, run("Hình cũ "), picture("rId6")),
      p(run("A. 1")),
      p(run("B. 2", "<w:b/>")),
      p("<w:del>", run("A. đã xoá"), "</w:del>"),
    ].join(""),
  );
  const { questions, source } = await questionsInFile(file);
  expect(questions.map(brief)).toEqual([
    { type: "single", prompt: "Nghiệm của $x^{2}=4$ là", options: ["2", "+±2"] },
    { type: "single", prompt: "Công thức của nước?", options: ["H₂O", "+CO", "O"] },
    { type: "single", prompt: "Hình cũ", options: ["1", "+2"] },
  ]);
  expect(questions[1]?.image).toBe("word/media/image1.png");
  expect(questions[2]?.notes[0]).toMatch("MathType");
  const pictures = await wordImages(source ?? new ArrayBuffer(0), ["word/media/image1.png"]);
  expect(pictures.get("word/media/image1.png")?.name).toBe("image1.png");
});

test("công thức Word: phân số, căn, tích phân, vectơ, hệ", async () => {
  const box = (name: string, inner: string) => `<m:${name}>${inner}</m:${name}>`;
  const pieces = [
    box("f", box("num", mr("a+b")) + box("den", mr("2"))),
    box("rad", box("deg", mr("3")) + box("e", mr("x"))),
    box(
      "nary",
      `<m:naryPr><m:chr m:val="∫"/></m:naryPr>${box("sub", mr("0"))}${box("sup", mr("1"))}${box("e", mr("x"))}`,
    ),
    box("acc", `<m:accPr><m:chr m:val="⃗"/></m:accPr>${box("e", mr("AB"))}`),
    box(
      "d",
      `<m:dPr><m:begChr m:val="{"/><m:endChr m:val=""/></m:dPr>${box("e", box("eqArr", box("e", mr("x≤1")) + box("e", mr("y=2"))))}`,
    ),
  ];
  const { questions } = await questionsInFile(
    docx(p(run("Câu 1. ")) + pieces.map((x) => p(math(x))).join("") + p(run("Đáp án: 5"))),
  );
  expect(questions[0]?.question.prompt.split("\n")).toEqual([
    "$\\frac{a+b}{2}$",
    "$\\sqrt[3]{x}$",
    "$\\int_{0}^{1} x$",
    "$\\overrightarrow{AB}$",
    "$\\left\\{\\begin{aligned}x\\le 1\\\\y=2\\end{aligned}\\right.$",
  ]);
  expect(questions[0]?.question.accepted).toEqual(["5"]);
});

test("tệp Excel mẫu đọc lại đủ kiểu câu, lưu được ngay", async () => {
  const file = new File([sheetFile(SAMPLE_ROWS)], "mau.xlsx");
  const { questions } = await questionsInFile(file);
  expect(questions.map((f) => [f.question.type, f.notes])).toEqual([
    ["single", []],
    ["multiple", []],
    ["true_false", []],
    ["statements", []],
    ["short", []],
  ]);
  expect(right(questions)).toEqual(["--+-", "+-+-", "+-", "+-+-", ""]);
  expect(questions[4]?.question.accepted).toEqual(["0,75", "3/4"]);
  for (const { question } of questions)
    expect(questionSchema.safeParse(question).success).toBe(true);
});

test("Excel: đáp án ghi số, ghi nguyên chữ, ô trống ở giữa và điểm lẻ", () => {
  const found = questionsInTable([
    ["STT", "Nội dung", "Đáp án 1", "Đáp án 2", "Đáp án 3", "Đáp án đúng", "Điểm"],
    ["1", "Một?", "x", "y", "z", "2", "0.25"],
    ["2", "Hai?", "x", "", "z", "C", "2"],
    ["3", "Ba?", "7", "3", "9", "3", ""],
    ["4", "Bốn?", "x", "y", "z", "không rõ", ""],
    ["", "", "", "", "", "", ""],
  ]);
  expect(right(found)).toEqual(["-+-", "-+", "-+-", "---"]);
  expect(found.map((f) => f.question.points)).toEqual([1, 2, 1, 1]);
  expect(found[0]?.notes).toEqual(['Điểm "0.25" không dùng được, đang để 1']);
  expect(found[3]?.notes).toEqual(['Không hiểu đáp án "không rõ"', "Chưa có đáp án đúng"]);
});

test("tệp không dùng được thì nói rõ cách làm", async () => {
  const read = (name: string, body: BlobPart = "x") => questionsInFile(new File([body], name));
  await expect(read("de.doc")).rejects.toThrow("lưu lại thành .docx");
  await expect(read("de.pdf")).rejects.toThrow(".docx và .xlsx");
  await expect(read("de.docx")).rejects.toThrow("không mở được");
  await expect(questionsInFile(docx(p(run("Kính gửi phụ huynh"))))).rejects.toThrow("Câu 1.");
});
