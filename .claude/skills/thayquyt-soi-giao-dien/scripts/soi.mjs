#!/usr/bin/env node
// Soi mã giao diện ThayQuyt. Dùng: node soi.mjs <thư mục|file> [...]
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, extname, relative, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const DUOI = new Set([".tsx", ".jsx", ".css", ".html", ".vue", ".svelte"]);
const BO = new Set(["node_modules", "dist", "build", ".git", ".next", "coverage"]);

const LUAT = [
  ["LỖI", /\bbg-(?:gradient|linear|radial|conic)-|\bfrom-(?:indigo|violet|purple|blue|pink|fuchsia)-\d/, "Gradient mặc định, dùng màu phẳng trong token"],
  ["LỖI", /backdrop-blur|backdrop-filter\s*:/, "Kính mờ"],
  ["LỖI", /\b(?:bg|text|border|ring|fill|stroke)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/, "Màu mặc định của Tailwind, dùng token"],
  ["LỖI", /[\u{1F300}-\u{1FAFF}\u{2728}\u{2B50}\u{26A1}]/u, "Emoji, dùng hình trong assets/bo hoặc bộ icon chung"],
  ["LỖI", /outline(?:-none\b|\s*:\s*(?:none|0)\b)/, "Bỏ viền focus"],
  ["LỖI", /dangerouslySetInnerHTML/, "docs/10 cấm hiển thị HTML không tin cậy"],
  ["LỖI", /\bautoplay\b(?!\s*=\s*["{]?(?:false|0))/i, "Tự phát media"],
  ["LỖI", /\bwindow\.(?:confirm|alert|prompt)\(/, "Hộp thoại của trình duyệt, dùng useConfirm trong packages/ui"],
  ["LỖI", /\brounded-(?:full|none|xs|xl|[2-4]xl|\[)|border-radius\s*:(?!\s*(?:0|50%|var\(--bo-))/, "Góc bo ngoài thang, chỉ dùng rounded-sm, md, lg hoặc --bo-*"],
  ["LỖI", /box-shadow[^;]*(?:\d+px\s+){2}[1-9]\d*px|\bshadow-(?:sm|md|lg|xl|2xl)\b/, "Bóng mờ, dùng khung hoặc bóng cứng"],
  ["LỖI", /lorem ipsum/i, "Chữ giả, dùng nội dung thật"],
  ["NÊN XEM", /#[0-9a-f]{6}\b|#[0-9a-f]{3}\b(?=\s*[;"',)])/i, "Mã màu viết thẳng, nên gọi token", (f) => !/tokens?\.css$/.test(f)],
  ["NÊN XEM", /\buppercase\b|text-transform\s*:\s*uppercase/, "Viết hoa toàn bộ, dấu tiếng Việt khó đọc"],
  ["NÊN XEM", /\btracking-(?:wide|wider|widest)\b/, "Giãn chữ, dấu tiếng Việt khó đọc"],
  ["NÊN XEM", /\bleading-(?:none|tight)\b|line-height\s*:\s*(?:0?\.\d+|1(?:\.[01]\d*)?)\s*[;}]/, "Dòng quá sát, dấu tiếng Việt chạm nhau"],
  ["NÊN XEM", /\bborder-(?:[trblxy]-)?[3-9]\b|border(?:-\w+)?\s*:\s*[3-9]px/, "Viền dày, khung và nút chỉ có viền 1px"],
  ["NÊN XEM", /\b(?:Sparkles|Rocket|Wand2?)\b/, "Icon sáo"],
  ["NÊN XEM", /\banimate-(?:pulse|bounce|ping|spin)\b|animation[^;]*\binfinite\b/, "Chuyển động lặp, chỉ dùng cho trạng thái đang tải"],
  ["NÊN XEM", /whileInView|data-aos/, "Hiện dần khi cuộn"],
  ["NÊN XEM", /font-family[^;]*\b(?:Poppins|Roboto|Comic Sans)\b/i, "Font ngoài bộ đã chọn"],
  ["NÊN XEM", /fonts\.(?:googleapis|gstatic)\.com/, "Tải font từ bên thứ ba, nên tự lưu"],
  ["NÊN XEM", /khơi dậy|chinh phục|bứt phá|đột phá|hành trình|không chỉ .{1,60} mà còn|khám phá ngay|chào mừng (?:bạn )?(?:đến|trở lại)/iu, "Câu chữ sáo"],
  ["NÊN XEM", /!{2,}(?=\s*[<"'`])/, "Nhiều dấu chấm than"],
];

function* duyet(p) {
  if (statSync(p).isFile()) { if (DUOI.has(extname(p))) yield p; return; }
  for (const t of readdirSync(p)) if (!BO.has(t)) yield* duyet(join(p, t));
}

const dich = process.argv.slice(2);
if (!dich.length) { console.error("Dùng: node soi.mjs <thư mục|file> [...]"); process.exit(2); }
for (const d of dich) if (!existsSync(d)) { console.error(`Không thấy: ${d}`); process.exit(2); }

let loi = 0, xem = 0, soFile = 0, fileToken = null;
for (const d of dich) for (const f of duyet(resolve(d))) {
  soFile++;
  const ma = readFileSync(f, "utf8");
  if (/tokens\.css$/.test(f) && ma.includes("--quyt")) fileToken = f;
  // Trang nào cũng dùng đầu trang chung, kể cả trang của giáo viên, để cả sản phẩm là một phong cách.
  if (/[\\/]pages[\\/]/.test(f) && ma.includes("<h1") && !/<(?:Band|PageHead|DeskHead|NotHere)\b|tq-dem|tq-dau-bai/.test(ma) && !ma.includes("soi-bo-qua: h1")) {
    loi++;
    console.log(`LỖI  ${relative(process.cwd(), f)}  Trang có tiêu đề nhưng không dùng đầu trang chung (PageHead, DeskHead)`);
  }
  // Đầu trang phải có hình, không thì chỉ còn ba dòng chữ thả trên nền trang.
  for (const m of ma.matchAll(/<PageHead\b/g)) {
    const doan = ma.slice(m.index, m.index + 400);
    if (!/^<PageHead\s+(?:\w+=(?:"[^"]*"|\{[^\n]*\})\s+)*(?:icon|mark|framed)\b/.test(doan)) {
      loi++;
      console.log(`LỖI  ${relative(process.cwd(), f)}  PageHead thiếu hình: khai icon, mark, hoặc framed khi đã nằm trong khung`);
    }
  }
  ma.normalize("NFC").split(/\r?\n/).forEach((dong, i) => {
    if (dong.includes("soi-bo-qua")) return;
    for (const [muc, mau, vi, dk] of LUAT) if (mau.test(dong) && (!dk || dk(f))) {
      muc === "LỖI" ? loi++ : xem++;
      console.log(`${muc}  ${relative(process.cwd(), f)}:${i + 1}  ${vi}`);
    }
  });
}

// Tương phản của token (ưu tiên file token của dự án vừa soi)
fileToken ??= join(dirname(fileURLToPath(import.meta.url)), "../../thayquyt-giao-dien/assets/tokens.css");
const css = readFileSync(fileToken, "utf8");
const doc = (s) => Object.fromEntries([...s.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const khoiDem = /\.tq-dem\s*\{([^}]*)\}/.exec(css);
const sangMau = doc(khoiDem ? css.replace(khoiDem[0], "") : css);
const sang = (h) => { const [r, g, b] = [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
let soCap = 0;
function kiemTuongPhan(bien, cap, vung) {
  soCap += cap.length;
  const mau = (t) => { let v = bien[t]; for (let n = 0; n < 5 && v?.startsWith("var("); n++) v = bien[v.slice(6, -1)]; return v; };
  for (const [a, b, can] of cap) {
    const [x, y] = [mau(a), mau(b)];
    if (![x, y].every((v) => /^#[0-9a-f]{6}$/i.test(v ?? ""))) { xem++; console.log(`NÊN XEM  token (${vung}): không tính được --${a} trên --${b}`); continue; }
    const [s, t] = [sang(x), sang(y)].sort((m, n) => n - m);
    const r = (s + 0.05) / (t + 0.05);
    if (r < can) { loi++; console.log(`LỖI  token (${vung}): --${a} trên --${b} chỉ đạt ${r.toFixed(2)}:1, cần ${can}:1`); }
  }
}
const trenNen = (ten) => ten.flatMap((t) => [[t, "giay", 4.5], [t, "nen", 4.5]]);
const CHU = ["muc", "muc-nhat", "la", "but-do"];
const chuQuyt = sangMau["tren-quyt"] ? "tren-quyt" : "muc";
kiemTuongPhan(sangMau, [[chuQuyt, "quyt", 4.5], ["vien", "giay", 3], ["vien", "nen", 3], ["giay", "la", 4.5], ["giay", "but-do", 4.5], ["tren-quyt", "nang", 4.5], ...Object.keys(sangMau).filter((k) => k.startsWith("manh-")).map((n) => ["tren-quyt", n, 4.5]), ...trenNen([...CHU, ...Object.keys(sangMau).filter((k) => k.startsWith("kq-"))])], "nền sáng");
if (khoiDem) kiemTuongPhan({ ...sangMau, ...doc(khoiDem[1]) }, [["vien", "giay", 3], ["vien", "nen", 3], ["giay", "la", 4.5], ["giay", "but-do", 4.5], ["tren-quyt", "nang", 4.5], ...trenNen([...CHU, "nang", ...Object.keys(sangMau).filter((k) => k.startsWith("ma-"))])], "nền tối");
console.log(`\nĐã soi ${soFile} file, ${soCap} cặp màu: ${loi} lỗi, ${xem} chỗ nên xem.`);
if (!soFile) console.log("Không có file giao diện nào trong đường dẫn đã cho.");
process.exit(loi ? 1 : 0);
