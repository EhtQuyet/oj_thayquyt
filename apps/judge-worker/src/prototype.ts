/**
 * Prototype Phase 0: chạy các mẫu C++/Python trên Judge0 thật và đo cách nó báo vượt bộ nhớ.
 * Dùng: pnpm judge:prototype (cần máy Judge0 riêng, xem infra/judge0/README.md).
 */
import { loadConfig } from "./config.ts";
import { type ExecutionRequest, Judge0Client } from "./judge0.ts";
import { classify, type Execution } from "./normalize.ts";

type Sample = [
  name: string,
  expected: Execution,
  request: Pick<ExecutionRequest, "languageCode" | "sourceCode">,
];
const cpp = (body: string) => ({
  languageCode: "cpp17" as const,
  sourceCode: `#include <bits/stdc++.h>\nusing namespace std;\n${body}`,
});
const py = (sourceCode: string) => ({ languageCode: "python3" as const, sourceCode });

const samples: Sample[] = [
  ["C++ tổng hai số", "OK", cpp("int main(){long long a,b;cin>>a>>b;cout<<a+b;}")],
  ["Python tổng hai số", "OK", py("a, b = map(int, input().split())\nprint(a + b)")],
  ["C++ thiếu ;", "COMPILATION_ERROR", cpp("int main(){int a return 0;}")],
  ["Python sai cú pháp", "RUNTIME_ERROR", py("print('a'")],
  ["C++ lặp vô hạn", "TIME_LIMIT", cpp("int main(){volatile int x=0;while(true)x=x+1;}")],
  ["Python lặp vô hạn", "TIME_LIMIT", py("while True:\n    pass")],
  ["C++ abort", "RUNTIME_ERROR", cpp("int main(){abort();}")],
  ["Python chia cho 0", "RUNTIME_ERROR", py("print(1 // 0)")],
  [
    "C++ cấp phát dần",
    "MEMORY_LIMIT",
    cpp(
      "int main(){vector<char*> v;while(true){char*p=new char[1<<20];memset(p,1,1<<20);v.push_back(p);}}",
    ),
  ],
  ["C++ mảng quá lớn", "MEMORY_LIMIT", cpp("int main(){vector<int> v(400000000,1);cout<<v[1];}")],
  [
    "C++ đệ quy sâu",
    "MEMORY_LIMIT",
    cpp("int f(int n){volatile char a[1024];a[0]=n;return f(n+1)+a[0];}int main(){cout<<f(0);}"),
  ],
  [
    "Python cấp phát dần",
    "MEMORY_LIMIT",
    py("a = []\nwhile True:\n    a.append(bytearray(1 << 20))"),
  ],
];

const { judge0 } = loadConfig(process.env);
const client = new Judge0Client(judge0);
const limits = { stdin: "3 5\n", timeLimitMs: 2000, memoryLimitMb: 128 };

const rows = [];
let mismatches = 0;
for (const [name, expected, request] of samples) {
  const r = await client.execute({ ...request, ...limits });
  const actual = classify(r, limits.memoryLimitMb, judge0.memoryLimitRatio);
  if (actual !== expected) mismatches++;
  rows.push({
    mẫu: name,
    "status gốc": `${r.statusId} ${r.statusName}`,
    "bộ nhớ KB": r.memoryKb,
    ms: r.timeMs,
    "phân loại": actual,
    "mong đợi": expected,
    khớp: actual === expected,
  });
}
console.table(rows);
console.log(`${samples.length - mismatches}/${samples.length} mẫu khớp.`);
process.exitCode = mismatches ? 1 : 0;
