import type { Difficulty, Topic } from "@thayquyt/contracts";
import { expect, test } from "vitest";
import { type Candidate, pickNext } from "./path.ts";

const p = (slug: string, difficulty: Difficulty, ...topics: Topic[]): Candidate => ({
  slug,
  title: slug,
  difficulty,
  languages: ["cpp17"],
  topics,
});
const OPEN = [
  p("chua-gan", "basic"),
  p("quy-hoach", "advanced", "array", "dp"),
  p("re-1", "basic", "branch"),
  p("lap-kho", "intermediate", "loop"),
  p("lap-1", "basic", "loop"),
  p("lap-2", "basic", "loop"),
  p("mang-kho", "intermediate", "loop", "array"),
];
const did = (...slugs: string[]) => slugs.map((slug) => ({ slug, solved: true }));
const next = (tried: { slug: string; solved: boolean }[], after?: string) => {
  const found = pickNext(OPEN, tried, after);
  return found && [found.slug, found.why];
};

test("chưa làm gì thì bắt đầu từ bài dễ ở đầu lộ trình", () => {
  expect(next([])).toEqual(["re-1", "start"]);
});

test("bài vừa nộp chưa xong thì làm nốt; mở từ trang bài thì tính theo bài đó", () => {
  const tried = [{ slug: "lap-kho", solved: false }, ...did("re-1")];
  expect(next(tried)).toEqual(["lap-kho", "unfinished"]);
  expect(next(tried, "re-1")).toEqual(["lap-1", "next"]);
});

test("cùng chủ đề và không dễ hơn trước, rồi mới sang chủ đề sau", () => {
  expect(next(did("lap-1"))).toEqual(["lap-2", "same"]);
  expect(next(did("lap-2", "lap-1"))).toEqual(["lap-kho", "same"]);
  // Bài có nhiều chủ đề đứng ở chủ đề khó nhất, nên "mang-kho" không chen vào phần vòng lặp.
  expect(next(did("lap-kho", "re-1"))).toEqual(["mang-kho", "next"]);
});

test("hết phần phía sau thì quay lại bài còn sót, bài chưa gắn chủ đề để cuối", () => {
  expect(next(did("quy-hoach"))).toEqual(["mang-kho", "next"]);
  const all = OPEN.map((o) => o.slug).reverse();
  expect(next(did(...all.filter((s) => s !== "chua-gan")))).toEqual(["chua-gan", "next"]);
  expect(next(did(...all))).toBeNull();
});
