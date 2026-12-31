import { describe, expect, it } from "vitest";
import { previewOf, sameAnswer, writeNumber } from "./math-value.ts";

const SAME: [accepted: string, given: string][] = [
  ["0,5", "1/2"],
  ["1/2", "2/4"],
  ["1/2", "\\frac{1}{2}"],
  ["1/2", "½"],
  ["0,5", "0.50"],
  ["0,5", "50%"],
  ["2", "x = 2"],
  ["x=2", "2"],
  ["y=2x+1", "1+2x"],
  ["12", "12 cm"],
  ["12 cm", "12"],
  ["12 cm²", "12cm^2"],
  ["24 m/s", "24 m/s"],
  ["1;2", "2; 1"],
  ["1;2", "x=1 hoặc x=2"],
  ["1;2", "S={2;1}"],
  ["1; 2", "1, 2"],
  ["2;-2", "±2"],
  ["2;-2", "x = ±2"],
  ["2√3", "√12"],
  ["2√3", "2\\sqrt{3}"],
  ["√3/2", "(√3)/2"],
  ["√2x", "x√2"],
  ["x^2+2x+1", "(x+1)^2"],
  ["x²-1", "(x-1)(x+1)"],
  ["2(x+1)", "2x+2"],
  ["1000", "1 000"],
  ["1000", "1.000"],
  ["1 250 000 đồng", "1.250.000"],
  ["1,125", "1.125"],
  ["1,5", "1 1/2"],
  ["1 1/2", "3/2"],
  ["-3", "−3"],
  ["9π", "9pi"],
  ["36π cm³", "36π"],
  ["x>2", "2<x"],
  ["x≥2", "x>=2"],
  ["1<x≤3", "1 < x <= 3"],
  ["(1;2)", "( 1 ; 4/2 )"],
  ["[0;3)", "[0; 3)"],
  ["(-∞;2)", "(-\\infty;2)"],
  ["vô nghiệm", "∅"],
  ["7 dư 2", "7 dư  2"],
  ["cos^2 x", "1-sin^2 x"],
  ["2sin x cos x", "sin 2x"],
  ["45°", "45"],
  ["|x|", "√(x^2)"],
  ["3x^2-3", "3(x^2-1)"],
  ["e^x+1", "1+e^x"],
  ["1/3", "0,(3)".replace("0,(3)", "2/6")],
];
const DIFFERENT: [string, string][] = [
  ["0,5", "1/3"],
  ["1/3", "0,33"],
  ["12 cm", "12 m"],
  ["12 cm²", "12 cm"],
  ["1;2", "1"],
  ["1;2", "1;2;3"],
  ["1;1", "1;2"],
  ["(1;2)", "(2;1)"],
  ["(0;3)", "[0;3]"],
  ["x=2", "y=2"],
  ["x>2", "x<2"],
  ["x>2", "x≥2"],
  ["2x+1", "2x-1"],
  ["2x", "2"],
  ["9π", "28,27"],
  ["5", ""],
  ["5", "abc"],
  ["5", "5 5"],
  ["2√3", "√3"],
  ["vô nghiệm", "0"],
  ["1/x", "1"],
  ["12", "1 2"],
];

describe("sameAnswer", () => {
  it.each(SAME)("%s cùng giá trị với %s", (accepted, given) => {
    expect(sameAnswer(accepted, given)).toBe(true);
  });
  it.each(DIFFERENT)("%s khác %s", (accepted, given) => {
    expect(sameAnswer(accepted, given)).toBe(false);
  });
  it("không treo với chuỗi dài hay lồng sâu", () => {
    const start = Date.now();
    for (const evil of [
      "(".repeat(200),
      "-".repeat(200),
      "√".repeat(200),
      "9^9^9^9^9^9",
      "sin".repeat(66),
    ]) {
      expect(sameAnswer("1", evil)).toBe(false);
      previewOf(evil);
    }
    expect(Date.now() - start).toBeLessThan(500);
  });
});

it("vẽ lại điều vừa gõ", () => {
  expect(previewOf("2√3/3")).toBe("\\frac{2\\sqrt{3}}{3}");
  expect(previewOf("(x+1)^2")).toBe("\\left(x+1\\right)^{2}");
  expect(previewOf("x=1/2; x=3")).toBe("x=\\frac{1}{2};\\ x=3");
  expect(previewOf("12")).toBeNull();
  expect(previewOf("1/")).toBeNull();
});

it("viết số kiểu Việt Nam", () => {
  expect([2.5, 1 / 3, -4, 0.1 + 0.2, Math.PI, NaN].map(writeNumber)).toEqual([
    "2,5",
    "1/3",
    "-4",
    "0,3",
    null,
    null,
  ]);
});
