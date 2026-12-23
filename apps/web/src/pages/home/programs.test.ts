import { expect, test } from "vitest";
import { judge, PROGRAMS } from "./programs.ts";

test("máy chấm mô phỏng tính ra đúng kết quả của từng bản", () => {
  expect(PROGRAMS.map((p) => judge(p).verdict)).toEqual([
    "COMPILATION_ERROR",
    "TIME_LIMIT",
    "WRONG_ANSWER",
    "ACCEPTED",
  ]);
  const almost = PROGRAMS[2];
  expect(almost && judge(almost).tests.filter((t) => t === "ACCEPTED")).toHaveLength(9);
});

test("mỗi bước mô phỏng trỏ vào một dòng có thật", () => {
  for (const { code, run } of PROGRAMS) {
    if (!run) continue;
    const lines = code.split("\n");
    let steps = 0;
    for (const step of run(42n)) {
      expect(lines[step.line - 1]?.trim()).toBeTruthy();
      if (step.output) expect(lines[step.line - 1]).toBe("cout << dem;");
      if (++steps > 40) break;
    }
  }
});
