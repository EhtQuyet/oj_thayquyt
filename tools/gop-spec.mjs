// Gộp README và docs/NN_*.md thành một file Spec. Thêm --check để chỉ kiểm tra (dùng trong CI).
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const DICH = "ThayQuyt_Online_Learning_Platform_Spec_v1.1.md";
const doc = (p) => readFileSync(p, "utf8").replaceAll("\r\n", "\n");
const nguon = [
  "README.md",
  ...readdirSync("docs")
    .filter((f) => /^\d\d_.*\.md$/.test(f))
    .sort()
    .map((f) => `docs/${f}`),
];
const phan = nguon.map((p) => `<!-- SOURCE: ${p} -->\n\n\n${doc(p).trimEnd()}`);
const moi =
  ["# ThayQuyt Online Learning Platform – Bộ tài liệu tổng hợp", ...phan].join("\n\n\n---\n\n\n") +
  "\n";

if (!process.argv.includes("--check")) {
  writeFileSync(DICH, moi);
  console.log(`Đã gộp ${nguon.length} tài liệu vào ${DICH}`);
} else if (doc(DICH) !== moi) {
  console.error(`${DICH} đã cũ. Chạy: pnpm docs:gop`);
  process.exit(1);
}
