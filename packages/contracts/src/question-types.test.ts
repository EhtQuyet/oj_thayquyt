import { describe, expect, it, test } from "vitest";
import {
  type Answers,
  curriculumOf,
  earnedPoints,
  EXAM_FRAMES,
  framePoints,
  isComplete,
  isCorrect,
  isWaiting,
  outOfTen,
  publicQuestion,
  type Question,
  questionSchema,
  randomFrom,
  shareOf,
  totalPoints,
  tryVariant,
  variantOf,
} from "./index.ts";

const make = (change: Record<string, unknown>): Question =>
  questionSchema.parse({
    id: crypto.randomUUID(),
    prompt: "Hỏi gì?",
    code: "",
    options: [],
    accepted: [],
    points: 1,
    explanation: "",
    ...change,
  });
const why = (change: Record<string, unknown>) => {
  const parsed = questionSchema.safeParse({
    ...make({ type: "short", accepted: ["1"] }),
    ...change,
  });
  return parsed.success ? null : parsed.error.issues[0]?.message;
};

test("điểm lẻ 0,25 gõ kiểu Việt Nam, cộng lại không lệch", () => {
  const q = make({ type: "short", accepted: ["1"], points: "0,25" });
  expect(q.points).toBe(0.25);
  expect(why({ points: "0,33" })).toContain("0,05");
  expect(why({ points: "abc" })).not.toBeNull();
  const ten = Array.from({ length: 40 }, () => ({ ...q, id: crypto.randomUUID() }));
  expect(totalPoints(ten)).toBe(10);
  const answers: Answers = Object.fromEntries(ten.map((t) => [t.id, ["1"]]));
  expect(earnedPoints(ten, answers)).toBe(10);
  expect([outOfTen(7, 8, 9), outOfTen(7, 8, 3), outOfTen(0, 0, 9)]).toEqual([8.75, 9, null]);
});

test("so theo giá trị chỉ khi người soạn bật", () => {
  const q = make({ type: "short", accepted: ["1/2"] });
  expect(isCorrect(q, ["0,5"])).toBe(false);
  expect(isCorrect({ ...q, check: "value" }, ["0,5"])).toBe(true);
});

test("điền ô: mỗi ô một phần điểm, ô nhận vài cách viết", () => {
  const q = make({
    type: "fill",
    prompt: "3 + 4 = [?] và 10 là số [?]",
    accepted: ["7", "chẵn | số chẵn"],
  });
  expect(shareOf(q, ["7", "lẻ"])).toBe(0.5);
  expect(shareOf(q, ["7", "Số chẵn"])).toBe(1);
  expect(isComplete(publicQuestion(q), ["7", ""])).toBe(false);
  expect(why({ type: "fill", prompt: "a [?] b [?]", accepted: ["1"] })).toContain("2 dòng");
});

test("đặt tính rồi tính", () => {
  const q = make({ type: "column", column: { a: "305", op: "-", b: "47" } });
  expect([["258"], ["0258"], ["268"], [""]].map((a) => isCorrect(q, a))).toEqual([
    true,
    true,
    false,
    false,
  ]);
  expect(why({ type: "column", accepted: [], column: { a: "3", op: "-", b: "5" } })).toContain(
    "số trừ",
  );
});

test("nối: tính theo cặp, đề gửi đi không lộ cặp", () => {
  const pair = (id: string, text: string, right: string) => ({
    id,
    text,
    correct: true,
    pair: { id: `p-${right}`, text: right },
  });
  const q = make({ type: "match", options: [pair("a", "2+3", "5"), pair("b", "4+4", "8")] });
  expect(shareOf(q, ["a=p-5", "b=p-5"])).toBe(0.5);
  expect(isCorrect(q, ["b=p-8", "a=p-5"])).toBe(true);
  const sent = JSON.stringify(publicQuestion(q).options);
  expect(sent).not.toContain("p-");
  expect(
    publicQuestion(q)
      .rights?.map((r) => r.text)
      .sort(),
  ).toEqual(["5", "8"]);
});

test("xếp thứ tự: đề gửi đi không bao giờ đã đúng sẵn", () => {
  const options = ["a", "b", "c"].map((id, i) => ({ id, text: String(i), correct: true }));
  const q = make({ type: "order", options });
  expect(publicQuestion(q).options.map((o) => o.text)).not.toEqual(["0", "1", "2"]);
  expect(isCorrect(q, ["a", "b", "c"])).toBe(true);
  expect(isCorrect(q, ["b", "a", "c"])).toBe(false);
});

describe("đồ thị", () => {
  const graph = (task: string, ...targets: [number, number][]) =>
    make({
      type: "graph",
      graph: {
        x: [-5, 5],
        y: [-5, 5],
        step: 1,
        task,
        curves: [],
        marks: [],
        targets: targets.map(([x, y]) => ({ x, y })),
      },
    });
  it("đường thẳng: hai điểm nào trên đường cũng được", () => {
    const q = graph("line", [0, 1], [1, 3]);
    expect(isCorrect(q, ["-1;-1", "2;5"])).toBe(true);
    expect(isCorrect(q, ["0;1", "0;1"])).toBe(false);
    expect(isCorrect(q, ["0;1", "1;2"])).toBe(false);
  });
  it("parabol: đúng đỉnh và đúng độ mở", () => {
    const q = graph("parabola", [0, 0], [1, 1]);
    expect(isCorrect(q, ["0;0", "-2;4"])).toBe(true);
    expect(isCorrect(q, ["0;0", "1;2"])).toBe(false);
  });
  it("đa giác: bắt đầu từ đỉnh nào, đi chiều nào cũng được", () => {
    const q = graph("polygon", [0, 0], [2, 0], [2, 2], [0, 2]);
    expect(isCorrect(q, ["2;2", "2;0", "0;0", "0;2"])).toBe(true);
    expect(isCorrect(q, ["0;0", "2;2", "2;0", "0;2"])).toBe(false);
  });
  it("đề gửi đi không có điểm đúng", () => {
    expect(JSON.stringify(publicQuestion(graph("points", [2, 3])))).not.toContain("targets");
  });
});

test("tự luận: chưa chấm thì chờ, chấm rồi thì cộng theo ý", () => {
  const rubric = [
    { id: "y1", text: "Đặt ẩn", points: 0.5 },
    { id: "y2", text: "Giải đúng", points: 1 },
  ];
  const q = make({ type: "essay", points: 1.5, rubric });
  const grade = { marks: { y1: 0.5, y2: 0.25 }, comment: "" };
  expect(isWaiting(q, ["x = 2"], undefined)).toBe(true);
  expect(isWaiting(q, undefined, undefined)).toBe(false);
  expect(earnedPoints([q], { [q.id]: ["x = 2"] })).toBe(0);
  expect(earnedPoints([q], { [q.id]: ["x = 2"] }, { [q.id]: grade })).toBe(0.75);
  expect(why({ type: "essay", accepted: [], points: 2, rubric })).toContain("Tổng điểm");
  expect(JSON.stringify(publicQuestion(q))).not.toContain("Đặt ẩn");
});

describe("câu đổi số", () => {
  const vars = [
    { name: "a", min: 2, max: 9, step: 1 },
    { name: "b", min: -9, max: 9, step: 1 },
  ];
  const q = make({
    type: "short",
    prompt: "Giải $[[a]]x + [[b]] = 0$",
    accepted: ["[[-b/a]]"],
    check: "value",
    vars,
    rule: "b != 0",
  });
  it("mỗi lần một bộ số, đáp án đi theo", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const made = variantOf(q, randomFrom(String(i)));
      seen.add(made.prompt);
      expect(made.prompt).not.toMatch(/\[\[|\+ -|\+ 0/);
      const [, a, sign, b] = /\$(\d+)x ([+-]) (\d+) = 0\$/.exec(made.prompt) ?? [];
      const root = (sign === "+" ? -1 : 1) * (Number(b) / Number(a));
      expect(isCorrect(made, [String(root)])).toBe(true);
    }
    expect(seen.size).toBeGreaterThan(20);
  });
  it("cùng chuỗi mồi thì cùng bộ số", () => {
    expect(variantOf(q, randomFrom("x")).prompt).toBe(variantOf(q, randomFrom("x")).prompt);
  });
  it("báo rõ khi viết sai", () => {
    expect(tryVariant({ ...q, rule: "a > 100" }).ok).toBe(false);
    expect(why({ vars, prompt: "[[c]]" })).toContain("[[ ]]");
    expect(why({ vars, prompt: "[[a]]", rule: "a lớn hơn b" })).toContain("Điều kiện");
  });
});

test("khuôn đề nào cũng đủ 10 điểm", () => {
  for (const frame of EXAM_FRAMES) expect([frame.id, framePoints(frame)]).toEqual([frame.id, 10]);
});
test("lớp nào cũng có chủ đề Toán, không trùng tên trong một lớp", () => {
  for (let grade = 1; grade <= 12; grade++) {
    const names = curriculumOf("math", grade).map((t) => t.name);
    expect(names.length).toBeGreaterThan(5);
    expect(new Set(names).size).toBe(names.length);
  }
});
