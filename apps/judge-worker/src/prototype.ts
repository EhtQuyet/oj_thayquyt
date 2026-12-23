/**
 * Chạy các mẫu C++/Python trên máy chấm thật đang chọn trong .env và so cách phân loại.
 * Dùng: pnpm judge:prototype
 */
import { loadConfig } from "./config.ts";
import { createEngine } from "./create-engine.ts";
import type { Execution, ExecutionRequest } from "./engine.ts";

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

const engine = createEngine(loadConfig(process.env));
const limits = { stdin: "3 5\n", timeLimitMs: 2000, memoryLimitMb: 128 };

const rows = [];
let mismatches = 0;
for (const [name, expected, request] of samples) {
  const r = await engine.execute({ ...request, ...limits });
  const actual = r.execution;
  if (actual !== expected) mismatches++;
  rows.push({
    mẫu: name,
    "status gốc": `${r.judge0StatusId ?? ""} ${r.statusName}`.trim(),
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
