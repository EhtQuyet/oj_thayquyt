import { CodeLines } from "@thayquyt/ui";
import { render } from "@testing-library/react";
import { expect, test } from "vitest";

const marked = (code: string) => {
  const { container } = render(<CodeLines code={code} />);
  return (kind: string) => [...container.querySelectorAll(`.tq-${kind}`)].map((e) => e.textContent);
};

test("đoạn HTML, CSS tô thẻ và thuộc tính", () => {
  const html = marked('<a href="a.html">for</a>');
  expect(html("khoa")).toEqual(["<a", ">", "</a", ">"]);
  expect(html("ham")).toEqual(["href"]);
  expect(html("chuoi")).toEqual(['"a.html"']);
  const css = marked("h1 {\n  color: red;\n  width: 20px;\n}");
  expect(css("ham")).toEqual(["color", "width"]);
  expect(css("so")).toEqual(["20px"]);
});

test("câu SQL tô từ khoá, không tô chữ trong nháy", () => {
  const sql = marked("SELECT Ten FROM LOP WHERE Ten = 'AND 12'");
  expect(sql("khoa")).toEqual(["SELECT", "FROM", "WHERE"]);
  expect(sql("chuoi")).toEqual(["'AND 12'"]);
});

test("C++ và Python vẫn như cũ, kể cả struct và từ điển", () => {
  expect(marked("struct P { int a; };")("khoa")).toEqual(["struct", "int"]);
  expect(marked("d = {1: 2}\nfor x in d:\n    print(x)")("ham")).toEqual(["print"]);
});
