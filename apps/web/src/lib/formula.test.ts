import { expect, test } from "vitest";
import { hasFormula, splitFormulas } from "./formula.ts";

const tex = (source: string) => splitFormulas(source).flatMap((p) => p.formula?.tex ?? []);

test("tách công thức trong dòng, công thức riêng dòng và công thức hoá học viết trần", () => {
  expect(splitFormulas("Cho $x^2$ và $$y = 1$$ nhé")).toEqual([
    { text: "Cho " },
    { text: "$x^2$", formula: { tex: "x^2", block: false } },
    { text: " và " },
    { text: "$$y = 1$$", formula: { tex: "y = 1", block: true } },
    { text: " nhé" },
  ]);
  expect(tex("Đốt \\ce{H2SO4} và \\ce{SO4^{2-}}.")).toEqual(["\\ce{H2SO4}", "\\ce{SO4^{2-}}"]);
  expect(tex("$\\ce{2H2 + O2 -> 2H2O}$")).toEqual(["\\ce{2H2 + O2 -> 2H2O}"]);
});

test("dấu $ của tiền và của code không bị coi là công thức", () => {
  for (const text of ["Giá 5$ hay 10$ thì sao?", "Từ $5 tới $10", "a $ b $ c", "Còn mỗi $", ""]) {
    expect(hasFormula(text)).toBe(false);
  }
  expect(splitFormulas("Giá 5\\$")).toEqual([{ text: "Giá 5$" }]);
  // Không nối qua dòng: thiếu một dấu $ chỉ hỏng dòng đó.
  expect(tex("thiếu $x\ncòn $y$")).toEqual(["y"]);
});
