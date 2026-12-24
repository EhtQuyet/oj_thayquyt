import type { Checker } from "@thayquyt/contracts";

/** Bỏ khoảng trắng cuối dòng và dòng trống ở cuối; mọi khác biệt còn lại đều tính. */
const lines = (text: string) =>
  text
    .trimEnd()
    .split("\n")
    .map((line) => line.trimEnd());
const words = (text: string) => text.split(/\s+/).filter(Boolean);

const same = (a: string[], b: string[], equal = (x: string, y: string) => x === y) =>
  a.length === b.length && a.every((x, i) => equal(x, b[i] as string));

// Mỗi đoạn chữ số chỉ khớp được một cách, nên chuỗi dài học sinh in ra không làm chậm máy chấm.
const NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
const INTEGER = /^[+-]?\d+$/;

/** Lệch tuyệt đối hoặc lệch theo tỉ lệ đều được, như các trang chấm bài khác. */
function near(expected: string, actual: string, tolerance: number): boolean {
  if (expected === actual) return true;
  if (!NUMBER.test(expected) || !NUMBER.test(actual)) return false;
  // Hai số nguyên thì không có chuyện làm tròn: 1000000007 và 1000000008 là hai đáp án khác nhau.
  if (INTEGER.test(expected) && INTEGER.test(actual)) return BigInt(expected) === BigInt(actual);
  const [a, b] = [Number(expected), Number(actual)];
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  // Chừa sai số của chính phép tính nhị phân, để lệch đúng bằng mức cho phép vẫn đạt.
  return Math.abs(a - b) <= tolerance * Math.max(1, Math.abs(a)) * (1 + 1e-9) + 1e-15;
}

/** So thứ chương trình in ra với đáp án, theo cách người ra đề chọn. */
export function sameOutput(
  expected: string,
  actual: string,
  { mode, digits }: Checker = { mode: "exact", digits: 6 },
): boolean {
  switch (mode) {
    case "exact":
      return same(lines(expected), lines(actual));
    case "nocase":
      return same(lines(expected.toLowerCase()), lines(actual.toLowerCase()));
    case "real":
      return same(words(expected), words(actual), (a, b) => near(a, b, 10 ** -digits));
    case "lines": {
      const sorted = (text: string) =>
        text
          .split("\n")
          .map((line) => words(line).join(" "))
          .filter(Boolean)
          .sort();
      return same(sorted(expected), sorted(actual));
    }
    case "words":
      return same(words(expected).sort(), words(actual).sort());
  }
}
