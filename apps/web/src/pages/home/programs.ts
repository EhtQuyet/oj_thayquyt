/** Bốn bản code của bài "đếm số chữ số", kèm bản mô phỏng JavaScript chạy đúng từng dòng của nó. */

export interface Step {
  /** Dòng đang chạy, tính từ 1. */
  line: number;
  n: bigint | null;
  dem: number | null;
  output: string;
}

export interface Program {
  file: string;
  code: string;
  /** Dòng không dịch được. */
  errorLine?: number;
  run?: (input: bigint) => Generator<Step>;
  hint: string;
}

const code = (lines: string[]) => lines.join("\n");

function* whileLoop(input: bigint, shrinks: boolean): Generator<Step> {
  let n = input;
  let dem = 0;
  yield { line: 1, n: null, dem: null, output: "" };
  yield { line: 2, n: null, dem, output: "" };
  yield { line: 3, n, dem, output: "" };
  for (;;) {
    yield { line: 4, n, dem, output: "" };
    if (n <= 0n) break;
    dem++;
    yield { line: 5, n, dem, output: "" };
    if (shrinks) {
      n /= 10n;
      yield { line: 6, n, dem, output: "" };
    }
  }
  yield { line: shrinks ? 8 : 7, n, dem, output: String(dem) };
}

function* doWhileLoop(input: bigint): Generator<Step> {
  let n = input;
  let dem = 0;
  yield { line: 1, n: null, dem: null, output: "" };
  yield { line: 2, n: null, dem, output: "" };
  yield { line: 3, n, dem, output: "" };
  do {
    dem++;
    yield { line: 5, n, dem, output: "" };
    n /= 10n;
    yield { line: 6, n, dem, output: "" };
    yield { line: 7, n, dem, output: "" };
  } while (n > 0n);
  yield { line: 8, n, dem, output: String(dem) };
}

const HEAD = ["long long n;", "int dem = 0;", "cin >> n;"];

export const PROGRAMS: Program[] = [
  {
    file: "ban1.cpp",
    code: code([
      ...HEAD.slice(0, 2),
      "cin >> n",
      "while (n > 0) {",
      "  dem++;",
      "  n /= 10;",
      "}",
      "cout << dem;",
    ]),
    errorLine: 3,
    hint: "Dòng 3 thiếu dấu ; ở cuối. Con bọ này chuyên gặm dấu chấm phẩy.",
  },
  {
    file: "ban2.cpp",
    code: code([...HEAD, "while (n > 0) {", "  dem++;", "}", "cout << dem;"]),
    run: (input) => whileLoop(input, false),
    hint: "Trong vòng lặp, n có nhỏ đi lần nào không? Chạy từng dòng để xem.",
  },
  {
    file: "ban3.cpp",
    code: code([...HEAD, "while (n > 0) {", "  dem++;", "  n /= 10;", "}", "cout << dem;"]),
    run: (input) => whileLoop(input, true),
    hint: "Gần xong rồi. Đổi n thành 0, chạy từng dòng xem màn hình in ra mấy.",
  },
  {
    file: "ban4.cpp",
    code: code([...HEAD, "do {", "  dem++;", "  n /= 10;", "} while (n > 0);", "cout << dem;"]),
    run: doWhileLoop,
    hint: "Số 0 cũng có một chữ số. Bắt gọn.",
  },
];

export const TESTS = [
  7n,
  42n,
  2026n,
  10n,
  999n,
  100_000n,
  123_456_789n,
  1n,
  10n ** 18n,
  0n,
] as const;

/** Số lớn nhất có 19 chữ số nên chương trình đúng luôn dừng sớm hơn mức này rất nhiều. */
const MAX_STEPS = 500;

export type TestResult = "ACCEPTED" | "WRONG_ANSWER" | "TIME_LIMIT";

function runTest(run: (input: bigint) => Generator<Step>, input: bigint): TestResult {
  let steps = 0;
  let output = "";
  for (const step of run(input)) {
    if (++steps > MAX_STEPS) return "TIME_LIMIT";
    output = step.output;
  }
  return output === String(input).length.toString() ? "ACCEPTED" : "WRONG_ANSWER";
}

export interface Judgement {
  tests: TestResult[];
  verdict: TestResult | "COMPILATION_ERROR";
}

/** Kết luận theo test hỏng đầu tiên, giống máy chấm thật. */
export function judge({ run }: Program): Judgement {
  if (!run) return { tests: [], verdict: "COMPILATION_ERROR" };
  const tests = TESTS.map((input) => runTest(run, input));
  return { tests, verdict: tests.find((t) => t !== "ACCEPTED") ?? "ACCEPTED" };
}
