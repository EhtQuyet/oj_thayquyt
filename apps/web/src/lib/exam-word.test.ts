import type { Question } from "@thayquyt/contracts";
import { expect, test } from "vitest";
import { answerOf, examVersions, printed } from "./exam-codes.ts";
import { answerFile, paperFile } from "./exam-word.ts";
import { questionsInText } from "./question-file.ts";
import { wordFormula } from "./word-math.ts";
import { readWord } from "./word-file.ts";
import { readZip } from "./zip.ts";

const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const base = { code: "", points: 1, explanation: "", accepted: [] };
const single = (n: number): Question => ({
  ...base,
  id: uid(n),
  type: "single",
  prompt: `Bài toán ${n} có $x^2 = ${n}$ & <b>`,
  options: ["đúng", "sai một", "sai hai", "sai ba"].map((text, i) => ({
    id: `${n}-${i}`,
    text: `${text} ${n}`,
    correct: i === 0,
  })),
});
const questions: Question[] = [
  ...Array.from({ length: 6 }, (_, i) => single(i + 1)),
  {
    ...base,
    id: uid(7),
    type: "statements",
    prompt: "Xét từng ý",
    options: [true, false, true, false].map((correct, i) => ({
      id: String(i),
      text: `Ý ${i}`,
      correct,
    })),
  },
  { ...base, id: uid(8), type: "short", prompt: "Mấy?", options: [], accepted: ["12,5", "12.5"] },
];
const info = { title: "Kiểm tra", school: "Trường A", subject: "Toán lớp 9", minutes: 15 };
const bytes = (file: Blob) => new Response(file).arrayBuffer();

test("nhiều mã đề: khác nhau, lặp lại được, đáp án đi đúng theo câu", () => {
  const ask = { count: 4, first: 101, seed: "de" };
  const versions = examVersions(questions, ask);
  expect(versions.map((v) => v.code)).toEqual(["101", "102", "103", "104"]);
  expect(examVersions(questions, ask)).toEqual(versions);
  const shapes = versions.map((v) => JSON.stringify(v.questions));
  expect(new Set(shapes).size).toBe(4);
  for (const { questions: list } of versions) {
    expect(new Set(list.map((q) => q.id)).size).toBe(questions.length);
    for (const q of list.filter((o) => o.type === "single")) {
      const at = "ABCD".indexOf(answerOf(q));
      expect(q.options[at]?.text).toMatch(/^đúng/);
    }
  }
  expect(examVersions(questions, { ...ask, count: 1 })[0]?.questions).toEqual(questions);
});

test("đề gọi câu khác theo số thì không chia phần, giữ thứ tự", () => {
  const [first, ...rest] = questions;
  const fixed = [...rest, { ...(first as Question), prompt: "Dùng kết quả câu 1" }];
  expect(printed(fixed)).toEqual(fixed);
});

test("tệp đề mở lại được, mỗi mã một phần, không lộ đáp án", async () => {
  const versions = examVersions(questions, { count: 3, first: 201, seed: "de" });
  const file = await bytes(paperFile(info, versions, new Map()));
  const entries = await readZip(file);
  const read = (path: string) =>
    new TextDecoder().decode(entries.find((e) => e.path === path)?.bytes);
  const xml = read("word/document.xml");
  expect(xml.match(/<w:sectPr>/g)).toHaveLength(3);
  for (const { path, bytes: body } of entries.filter((e) => /\.(xml|rels)$/.test(e.path))) {
    const doc = new DOMParser().parseFromString(new TextDecoder().decode(body), "application/xml");
    expect([path, doc.getElementsByTagName("parsererror").length]).toEqual([path, 0]);
  }
  const { text } = await readWord(file);
  for (const { code } of versions) expect(text).toContain(`Mã đề ${code}`);
  expect(text).toContain("PHẦN III. Câu trắc nghiệm trả lời ngắn. Thí sinh trả lời câu 8.");
  expect(text).not.toContain("12,5");
  // Chính phần nhập đề của mình đọc lại được, công thức còn nguyên.
  const one = await readWord(await bytes(paperFile(info, versions.slice(0, 1), new Map())));
  const again = questionsInText(one);
  expect(again).toHaveLength(questions.length);
  expect(again[0]?.question.prompt).toMatch(/^Bài toán \d có \$x\^\{?2\}?\s*=\s*\d\$ & <b>$/);
});

test("ảnh của câu nằm trong tệp", async () => {
  const image = { fileId: uid(50), alt: 'Hình "tam giác"' };
  const list = [{ ...single(1), image }];
  const picture = { bytes: new Uint8Array([1, 2, 3]), width: 800, height: 400 };
  const versions = examVersions(list, { count: 2, first: 1, seed: "x" });
  const file = await bytes(paperFile(info, versions, new Map([[image.fileId, picture]])));
  const entries = await readZip(file);
  expect(entries.find((e) => e.path === "word/media/hinh1.png")?.bytes).toEqual(picture.bytes);
  expect((await readWord(file)).images).toEqual(["word/media/hinh1.png", "word/media/hinh1.png"]);
});

test("tệp đáp án có một cột cho mỗi mã", async () => {
  const versions = examVersions(questions, { count: 2, first: 101, seed: "de" });
  const { text } = await readWord(await bytes(answerFile(info, versions)));
  const rows = text.split("\n");
  expect(rows).toContain("Câu\tMã 101\tMã 102");
  versions.forEach(({ questions: list }, v) =>
    printed(list).forEach((q, i) => {
      const row = rows.find((r) => r.startsWith(`${i + 1}\t`));
      expect(row?.split("\t")[v + 1]).toBe(answerOf(q));
    }),
  );
  expect(rows).toContain("7\tĐ S Đ S\tĐ S Đ S");
});

test("công thức thành Equation của Word", () => {
  expect(wordFormula("\\frac{a}{b}")).toContain("<m:num>");
  expect(wordFormula("\\left(\\frac12\\right)^2")).toContain('<m:begChr m:val="("/>');
  expect(wordFormula("\\begin{cases}x=1\\\\y=2\\end{cases}")).toContain('<m:endChr m:val=""/>');
  expect(wordFormula("\\widehat{ABC}")).toContain("<m:acc>");
  // Chỉ số của công thức hoá học gắn vào ký hiệu, không để ô trống.
  const water = wordFormula("\\ce{H2O}") ?? "";
  expect(water).toMatch(/<m:sSub><m:e><m:r>.*?>H<\/m:t><\/m:r><\/m:e><m:sub>.*?>2</);
  expect(water).not.toContain("<m:e></m:e>");
  expect(wordFormula("\\frac{a")).toBeNull();
});
