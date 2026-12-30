import { expect, test } from "vitest";
import { gradeFits, isCorrect, type Question } from "./index.ts";

const short = (...accepted: string[]): Question => ({
  id: crypto.randomUUID(),
  type: "short",
  prompt: "Kết quả?",
  code: "",
  options: [],
  accepted,
  points: 1,
  explanation: "",
});

test("câu trả lời ngắn: số viết phẩy hay chấm, thừa số 0 đều như nhau", () => {
  const ok = (accepted: string, ...answers: string[]) =>
    answers.map((a) => isCorrect(short(accepted), [a]));
  expect(ok("2,48", "2.48", "2,4800", " 2,48 ", "+2,48")).not.toContain(false);
  expect(ok("-0,5", "-0.5", "−0,5", "-0,50")).not.toContain(false);
  expect(ok("2,48", "2,49", "248", "2,4", "")).not.toContain(true);
  // Ba chữ số sau dấu có thể là hàng nghìn, nên không đoán.
  expect(ok("1.000", "1")).toEqual([false]);
  // Chữ vẫn so như cũ.
  expect(ok("while", "WHILE")).toEqual([true]);
});

test("lớp phải thuộc cấp học", () => {
  expect(gradeFits("thcs", 9)).toBe(true);
  expect(gradeFits("thcs", null)).toBe(true);
  expect(gradeFits("thcs", 10)).toBe(false);
});
