import { expect, test } from "vitest";
import type { Question } from "./quizzes.ts";
import { arrange, canShuffleOptions, canShuffleQuestions, shuffleOrder } from "./shuffle.ts";

const q = (id: string, change: Partial<Question> = {}): Question => ({
  id,
  type: "single",
  prompt: `Hỏi ${id}?`,
  code: "",
  options: ["a", "b", "c", "d"].map((o) => ({ id: o, text: `Số ${o}1`, correct: o === "a" })),
  accepted: [],
  points: 1,
  explanation: "",
  ...change,
});
const texts = (...list: string[]) =>
  list.map((text, i) => ({ id: String(i), text, correct: i === 0 }));
/** Dãy số giả ngẫu nhiên lặp lại được. */
const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test("đáp án nhắc tới đáp án khác, hoặc lời giải gọi tên chữ cái, thì giữ nguyên thứ tự", () => {
  expect(canShuffleOptions(q("1"))).toBe(true);
  const kept: Partial<Question>[] = [
    { options: texts("5", "6", "Cả hai đều đúng") },
    { options: texts("5", "6", "Tất cả các đáp án trên") },
    { options: texts("5", "6", "Không có đáp án nào đúng") },
    { options: texts("x", "y", "A và B đều đúng") },
    { options: texts("x", "y", "All of the above") },
    { explanation: "Chọn B vì 2 + 3 = 5." },
    { explanation: "Đáp án: C" },
    { prompt: "Vì sao đáp án A sai?" },
    { type: "true_false", options: texts("Đúng", "Sai") },
    { type: "statements" },
    { type: "short", options: [], accepted: ["5"] },
  ];
  for (const change of kept)
    expect([change, canShuffleOptions(q("1", change))]).toEqual([change, false]);
  // "Chọn" và "câu" trong câu văn bình thường thì không sao.
  for (const explanation of ["Chọn áo nào cũng được.", "Câu ấy là câu cảm thán.", "Số chẵn."]) {
    expect(canShuffleOptions(q("1", { explanation }))).toBe(true);
  }
});

test("đảo trong từng phần, câu dựa vào câu trước đi liền, đủ câu và đủ đáp án", () => {
  const list = [
    q("1"),
    q("2"),
    q("3", { prompt: "Với đoạn code ở trên, x bằng mấy?" }),
    q("4"),
    q("5", { type: "statements" }),
    q("6", { type: "statements" }),
    q("7", { type: "short", options: [], accepted: ["1"] }),
  ];
  const seen = new Set<string>();
  for (let seed = 1; seed <= 40; seed++) {
    const order = shuffleOrder(list, seeded(seed * 7919));
    const ids = order.questions;
    seen.add(ids.join(""));
    expect([...ids].sort()).toEqual(list.map((x) => x.id));
    expect(ids.indexOf("3")).toBe(ids.indexOf("2") + 1);
    expect(ids.slice(0, 4).sort()).toEqual(["1", "2", "3", "4"]);
    expect(ids.slice(4, 6).sort()).toEqual(["5", "6"]);
    expect(Object.keys(order.options).sort()).toEqual(["1", "2", "3", "4"]);
    const shown = arrange(list, order);
    expect(shown.map((x) => x.id)).toEqual(ids);
    for (const x of shown) {
      const old = list.find((y) => y.id === x.id);
      expect([...x.options].sort((a, b) => (a.id < b.id ? -1 : 1))).toEqual(old?.options);
    }
  }
  expect(seen.size).toBeGreaterThan(5);
  expect(arrange(list, null)).toBe(list);
});

test("đề gọi câu theo số thì chỉ đảo đáp án", () => {
  const list = [q("1", { prompt: "Đọc đoạn văn rồi trả lời câu 1 đến câu 3." }), q("2"), q("3")];
  expect(canShuffleQuestions(list)).toBe(false);
  const order = shuffleOrder(list, seeded(5));
  expect(order.questions).toEqual(["1", "2", "3"]);
  expect(Object.keys(order.options)).toHaveLength(3);
});
