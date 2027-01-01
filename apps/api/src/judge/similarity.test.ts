import { expect, test } from "vitest";
import { findSimilar, tokenize } from "./similarity.ts";

const DIGITS = `#include <bits/stdc++.h>
using namespace std;
int main() {
  long long n, tong = 0;
  cin >> n;
  // cộng từng chữ số
  while (n > 0) {
    tong += n % 10;
    n /= 10;
  }
  if (tong % 2 == 0) cout << "CHAN " << tong << endl;
  else cout << "LE " << tong << endl;
  return 0;
}
`;
/** Cùng bài đó, đổi tên biến, kiểu, chữ in ra, thêm ghi chú và xuống dòng khác. */
const RENAMED = `#include <iostream>
using namespace std;
int main()
{
  int so, s = 0; /* tự làm
  thật đó */
  cin >> so;
  while (so > 0) { s += so % 10; so /= 10; }
  if (s % 2 == 0) cout << "CHAN" << s << endl;
  else cout << "LE" << s << endl;
  return 0;
}
`;
const OTHER = `#include <iostream>
#include <string>
using namespace std;
int giaiThua(int k) { return k <= 1 ? 1 : k * giaiThua(k - 1); }
int main() {
  string s;
  getline(cin, s);
  int dem[256] = {};
  for (char c : s) dem[c]++;
  int lonNhat = 0;
  for (int i = 'a'; i <= 'z'; i++) lonNhat = max(lonNhat, dem[i]);
  for (int i = 'a'; i <= 'z'; i++) if (dem[i] == lonNhat) cout << char(i);
  cout << giaiThua(lonNhat);
}
`;
const by = (userId: string, sourceCode: string, languageCode = "cpp17") => ({
  userId,
  sourceCode,
  languageCode,
});

test("đổi tên biến, ghi chú và cách xuống dòng thì vẫn nhận ra, bài khác thì không", () => {
  const { pairs, skipped } = findSimilar([by("a", DIGITS), by("b", RENAMED), by("c", OTHER)]);
  expect(skipped).toBe(0);
  expect(pairs).toHaveLength(1);
  expect(pairs[0]).toMatchObject({ percent: 100, identical: false });
  expect(pairs[0]?.sides.map((s) => s.entry.userId)).toEqual(["a", "b"]);
  // Tô đúng dòng code thật, không tô dòng ghi chú và dòng #include.
  expect(pairs[0]?.sides[0].lines).toEqual([3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14]);
  expect(pairs[0]?.sides[1].lines).toEqual([3, 4, 5, 7, 8, 9, 10, 11, 12]);
});

test("chỉ khác khoảng trắng và ghi chú thì là giống hệt", () => {
  const spaced = DIGITS.replaceAll("  ", "\t").replace("cộng từng chữ số", "bài của em");
  expect(findSimilar([by("a", DIGITS), by("b", spaced)]).pairs[0]).toMatchObject({
    percent: 100,
    identical: true,
  });
});

test("bài quá ngắn, khác ngôn ngữ, hoặc đoạn quá nửa lớp cùng viết thì không tính", () => {
  const short = "int main(){ int a,b; cin>>a>>b; cout<<a+b; }";
  expect(findSimilar([by("a", short), by("b", short)])).toEqual({ pairs: [], skipped: 2 });
  expect(findSimilar([by("a", DIGITS), by("b", DIGITS, "python3")]).pairs).toEqual([]);

  const crowd = ["a", "b", "c", "d", "e"].map((id) => by(id, DIGITS));
  expect(findSimilar(crowd)).toEqual({ pairs: [], skipped: 5 });
});

test("Python: bỏ ghi chú, giữ đúng số dòng qua chuỗi nhiều dòng", () => {
  const tokens = tokenize('"""mở\nđầu"""\n# ghi chú\nfor i in range(3):\n  print(i)', "python3");
  expect(tokens.map((t) => `${t.line}${t.shape}`)).toEqual(
    ['1"', "4for", "4ten", "4in", "4range", "4(", "40", "4)", "4:"].concat([
      "5print",
      "5(",
      "5ten",
      "5)",
    ]),
  );
});

test("lớp 100 em nộp bài dài gần mức tối đa vẫn so xong nhanh", () => {
  const long = (seed: number) =>
    Array.from({ length: 700 }, (_, i) =>
      (i * seed) % 7 < 3 ? `x${i} = y[${i}] + z;` : `if (a > ${i}) b--; else c(${i});`,
    ).join("\n");
  const started = performance.now();
  findSimilar(Array.from({ length: 100 }, (_, i) => by(String(i), long(i + 1))));
  expect(performance.now() - started).toBeLessThan(8000);
});

test("hai dòng tăng tốc nhập xuất của code mẫu không tính vào độ giống", () => {
  const speedUp = "ios_base::sync_with_stdio(false);\n  cin.tie(NULL); cout.tie(0);";
  const withStarter = DIGITS.replace("int main() {", `int main() {\n  ${speedUp}`);
  const shapes = (code: string) => tokenize(code, "cpp17").map((t) => t.shape);
  expect(shapes(withStarter)).toEqual(shapes(DIGITS));
});
