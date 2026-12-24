// Vẽ bộ nhận diện quả quýt và các hình minh hoạ. Chạy: pnpm ui:ve
// Mọi hình nằm trong khung 64x64, màu phẳng, không viền đen. Quả quýt giống logo kênh YouTube:
// quả cam tròn, lá xanh, cuống xanh đậm, bên trong là { _ }. Nét mặt nằm giữa cặp ngoặc.
import { mkdirSync, writeFileSync } from "node:fs";

const C = {
  cam: "#F7931E",
  camDam: "#D9730A",
  muc: "#1D2440",
  la: "#3F9B57",
  trang: "#FFFFFF",
  kem: "#FFF3DC",
  do: "#E5533D",
  vang: "#FFC83D",
  vangDam: "#E0A100",
  troi: "#4E95E0",
  troiNhat: "#BFE0FF",
  tim: "#8E6FD1",
  xam: "#A3ACBD",
  xamNhat: "#DCE3EE",
  go: "#A8693A",
};

const line = (d, color, width) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const fill = (d, color) => `<path d="${d}" fill="${color}"/>`;
const rect = (x, y, w, h, color, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}"${r ? ` rx="${r}"` : ""} fill="${color}"/>`;
const dot = (x, y, r, color) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const group = (inner, transform) => `<g transform="${transform}">${inner}</g>`;

// ---- Quả quýt ----

const LEFT = "M27 25h-1.5q-4 0-4 4v3.5q0 3.500-3.500 3.500q3.500 0 3.500 3.500v3.500q0 4 4 4h1.500";
const brace = (side, shift = 0, color = C.trang) =>
  side === "left"
    ? group(line(LEFT, color, 3.6), `translate(${-shift} 0)`)
    : group(line(LEFT, color, 3.6), `translate(${64 + shift} 0) scale(-1 1)`);
const braces = (shift, color) => brace("left", shift, color) + brace("right", shift, color);
const stem = (color = C.muc) => line("M31 12.500L29.500 6.500", color, 2.8);
const leaf = (color = C.la) =>
  fill("M32.500 12.500C34 4 43 .500 54 3C52 12.500 43 17 32.500 12.500Z", color);
const shine = `<ellipse cx="18.500" cy="26" rx="4.500" ry="2.600" transform="rotate(-42 18.500 26)" fill="${C.trang}" opacity=".45"/>`;
const body = (skin) => dot(32, 36.5, 25, skin);
const mouth = rect(27.5, 38.5, 9, 3.6, C.muc, 0.8);

const fruit = ({ skin = C.cam, green = C.la, face = braces(0) + mouth, stalk = C.muc } = {}) =>
  stem(stalk) + body(skin) + leaf(green) + shine + face;

const eyes = (y = 33) => dot(26.5, y, 2.3, C.muc) + dot(37.5, y, 2.3, C.muc);
const wide = braces(5.5);
/** Dấu nhỏ ở góc dưới phải, nói rõ chuyện gì vừa xảy ra. */
const badge = (color, inner) => dot(51, 52, 11.5, C.trang) + dot(51, 52, 9.5, color) + inner;

const MOODS = {
  // Đúng hết: mắt cười, dấu tích.
  "quyt-vui":
    fruit({
      face:
        wide +
        line("M23.500 34q3-4 6 0M34.500 34q3-4 6 0", C.muc, 2.6) +
        fill("M26 39h12q-1 7-6 7t-6-7Z", C.muc),
    }) + badge(C.la, line("M46.500 52.500l3 3 6-6.500", C.trang, 3)),
  // Sai đáp án: ngơ ngác, dấu khác.
  "quyt-ngo":
    fruit({ face: wide + eyes() + line("M27 42.500q2.500-3 5 0t5 0", C.muc, 2.6) }) +
    badge(C.do, line("M46.500 49.800h9M46.500 54.200h9M53 46.800l-4 10.400", C.trang, 2.4)),
  // Quá giờ: buồn ngủ, đồng hồ.
  "quyt-ngu":
    fruit({
      face: wide + line("M24 33.500h5M35 33.500h5", C.muc, 2.6) + dot(32, 41.5, 2.8, C.muc),
    }) + badge(C.vangDam, line("M51 46.500v5.500l3.500 2.500", C.trang, 2.8)),
  // Tốn bộ nhớ: phình ra, má căng.
  "quyt-phinh":
    stem() +
    `<ellipse cx="32" cy="38" rx="31" ry="23.500" fill="${C.cam}"/>` +
    leaf() +
    group(shine, "translate(-6 2)") +
    group(braces(9), "translate(0 1.500)") +
    line("M23.500 32l4 2.500-4 2.500M40.500 32l-4 2.500 4 2.500", C.muc, 2.6) +
    dot(21.5, 42, 3, C.camDam) +
    dot(42.5, 42, 3, C.camDam) +
    line("M29.500 43.500h5", C.muc, 2.8),
  // Ngã giữa chừng: lăn ra, mắt chữ x.
  "quyt-te":
    rect(4, 60, 56, 3, C.xam, 1.5) +
    group(
      fruit({
        face:
          wide +
          line("M24 31l5 5M29 31l-5 5M35 31l5 5M40 31l-5 5", C.muc, 2.6) +
          line("M28 43.500q4-4 8 0", C.muc, 2.6),
      }),
      "translate(-1.5 7) scale(.86) rotate(68 32 36.5)",
    ),
  // Không dịch được: rơi mất một ngoặc.
  "quyt-thieu":
    fruit({
      face: brace("left", 5.5) + eyes() + line("M27.500 43.500q4.500-4 9 0", C.muc, 2.6),
    }) + group(brace("right", 0, C.do), "rotate(24 44 52) translate(9 13) scale(.95)"),
  // Máy chấm hỏng: mất màu, rút phích.
  "quyt-tat":
    fruit({
      skin: C.xam,
      green: "#7F8AA0",
      face: wide + line("M24 33.500h5M35 33.500h5M29 42.500h6", C.muc, 2.6),
    }) +
    badge(C.muc, rect(47, 49.5, 8, 5, C.vang, 1.5) + line("M49 49v-3M53 49v-3M51 55v3", C.vang, 2)),
  // Đang chờ: ba chấm.
  "quyt-cho": fruit({
    face: braces(5.5) + dot(25, 37, 2.6, C.muc) + dot(32, 37, 2.6, C.muc) + dot(39, 37, 2.6, C.muc),
  }),
  // Bot: đeo màn hình, ngoặc sáng đèn, cuống thành râu có đèn.
  "quyt-bot":
    line("M31 12.500L29.500 6", C.muc, 2.8) +
    dot(29, 5, 3.2, C.vang) +
    body(C.cam) +
    leaf() +
    shine +
    rect(4.5, 32, 5, 10, C.muc, 2) +
    rect(54.5, 32, 5, 10, C.muc, 2) +
    rect(11, 24, 42, 25, C.muc, 8) +
    group(braces(3.5, C.vang), "translate(6.400 7.300) scale(.8)") +
    rect(28, 38.5, 8, 3.2, C.trang, 0.8),
  // Huy hiệu: quả đầu mùa còn trên cành, quả khủng đội vương miện.
  "quyt-dau-mua":
    line("M4 9q28-7 56 2", C.go, 4) +
    fill("M44 8q9-1 14 8q-10 3-14-8Z", C.la) +
    fill("M20 7q-9 1-13 10q10 1 13-10Z", C.la) +
    group(fruit(), "translate(6.400 11.500) scale(.8)"),
  "quyt-khung":
    dot(32, 39, 24.5, C.cam) +
    group(shine, "translate(0 3)") +
    group(braces(0) + mouth, "translate(0 3)") +
    fill("M16 18L14 3l9 6 9-8 9 8 9-6-2 15q-16-5-32 0Z", C.vang) +
    dot(32, 11, 2.2, C.do),
};

/** Màu quýt đại diện của học sinh, tên khớp với bugColorSchema trong packages/contracts. */
const SKINS = {
  do: C.do,
  vang: "#EDB01C",
  la: "#4FAE5F",
  troi: C.troi,
  tim: C.tim,
  hong: "#E573A8",
};
for (const [name, skin] of Object.entries(SKINS)) {
  MOODS[`quyt-${name}`] = fruit({ skin, green: name === "la" ? "#9BCF53" : C.la });
}

// ---- Đồ vật ----

const small = (x, y, scale) => group(fruit({ face: "" }), `translate(${x} ${y}) scale(${scale})`);
const THINGS = {
  "may-tinh":
    rect(9, 11, 46, 33, C.muc, 5) +
    rect(13, 15, 38, 25, "#33406B", 2) +
    group(braces(0, C.vang), "translate(8 1.500) scale(.72)") +
    rect(28, 28.5, 7, 2.8, C.trang, 0.7) +
    fill("M5 46h54l3 6q0 3-3 3H5q-3 0-3-3Z", C.xam) +
    rect(25, 48.5, 14, 3, C.xamNhat, 1.5),
  "bang-lop":
    line("M18 50l-5 10M46 50l5 10", C.go, 4) +
    rect(4, 9, 56, 41, C.go, 4) +
    rect(8, 13, 48, 33, "#2F7D53", 2) +
    line("M15 22h16M15 30h10", C.trang, 3) +
    line("M36 37l5-13 5 13M38 33h6", C.vang, 3) +
    rect(38, 45, 12, 4, C.trang, 1),
  chuong:
    line("M32 10V6", C.muc, 4) +
    dot(32, 53, 6, C.camDam) +
    fill("M32 9c12 0 17 9 17 20 0 9 3 12 7 16v4H8v-4c4-4 7-7 7-16 0-11 5-20 17-20Z", C.vang) +
    line("M22 28c0-6 2-10 6-12", C.kem, 3.5) +
    rect(7, 45, 50, 5, C.vangDam, 2.5),
  "chong-sach":
    rect(8, 45, 48, 13, C.troi, 3) +
    rect(16, 48.5, 40, 6, C.trang, 1) +
    rect(12, 31, 44, 13, C.do, 3) +
    rect(12, 34.5, 37, 6, C.trang, 1) +
    rect(9, 17, 42, 13, C.la, 3) +
    rect(17, 20.5, 34, 6, C.trang, 1) +
    small(20, -0.5, 0.29),
  cup:
    line("M17 16H8q0 15 13 17M47 16h9q0 15-13 17", C.vangDam, 4.5) +
    fill("M15 8h34v14q0 18-17 18T15 22Z", C.vang) +
    rect(28.5, 38, 7, 11, C.vangDam) +
    rect(18, 48, 28, 9, C.muc, 2.5) +
    group(braces(0) + mouth, "translate(12.200 1.100) scale(.62)"),
  "co-dich":
    line("M14 6v52", C.muc, 5) +
    fill("M17 9q10-5 20 0t20 0v26q-10 5-20 0t-20 0Z", C.trang) +
    fill(
      "M17 9q5-2.500 10-2v13q-5-.500-10 2ZM37 9q5 2.500 10 2v13q-5 .500-10-2ZM27 20q5 0 10 2v13q-5-2.500-10-2.200ZM47 24q5 0 10-2v13q-5 2.500-10 2.200Z",
      C.la,
    ) +
    line("M17 9q10-5 20 0t20 0v26q-10 5-20 0t-20 0Z", C.la, 2.5) +
    rect(6, 55, 16, 5, C.xam, 2.5),
  "khoi-ghep":
    fill("M6 10q0-3 3-3h8l3 4h8l3-4h20q3 0 3 3v10q0 3-3 3H31l-3 4h-8l-3-4H9q-3 0-3-3Z", C.vang) +
    fill("M6 26q0-3 3-3h8l3 4h8l3-4h26q3 0 3 3v10q0 3-3 3H31l-3 4h-8l-3-4H9q-3 0-3-3Z", C.troi) +
    fill("M6 42q0-3 3-3h8l3 4h8l3-4h13q3 0 3 3v10q0 3-3 3H31l-3 4h-8l-3-4H9q-3 0-3-3Z", C.la) +
    rect(35, 12.5, 13, 5, C.trang, 2.5) +
    rect(40, 28.5, 13, 5, C.trang, 2.5) +
    rect(33, 44.5, 8, 5, C.trang, 2.5),
  "gio-qua":
    line("M14 33Q14 5 32 5t18 28", C.go, 4) +
    small(6, 8, 0.42) +
    small(31, 8, 0.42) +
    small(18.5, 3, 0.42) +
    fill("M6 31h52l-5 25q-1 3-4 3H15q-3 0-4-3Z", "#C98A4B") +
    rect(4, 29, 56, 7, C.go, 3) +
    line("M12 44h40M14 51h36M23 38l2 19M41 38l-2 19", C.go, 2.5),
  "phieu-cham":
    fill("M13 5h38v53l-6.300-4-6.400 4-6.300-4-6.300 4-6.400-4-6.300 4Z", C.trang) +
    line("M13 5h38v53l-6.300-4-6.400 4-6.300-4-6.300 4-6.400-4-6.300 4Z", C.muc, 3) +
    dot(22, 18, 4, C.la) +
    dot(22, 30, 4, C.la) +
    dot(22, 42, 4, C.do) +
    line("M31 18h12M31 30h12M31 42h8", C.xam, 3.5),
  "hop-do":
    line("M23 21v-7q0-3 3-3h12q3 0 3 3v7", C.muc, 4.5) +
    rect(5, 20, 54, 36, C.do, 5) +
    rect(5, 32, 54, 6, "#B93A27") +
    rect(26, 29, 12, 12, C.vang, 2.5) +
    line("M13 26.500h9", "#F59A8B", 3),
  "gap-sach":
    rect(12, 5, 42, 54, C.tim, 5) +
    rect(12, 5, 8, 54, "#6D4FB3", 4) +
    rect(18, 50, 36, 6, C.trang, 1) +
    fill("M41 5h8v17l-4-4-4 4Z", C.vang) +
    group(fruit(), "translate(23.500 20) scale(.42)"),
  "mo-sach":
    fill("M4 15q0-3 3-3h22q3 0 3 3 0-3 3-3h22q3 0 3 3v37q0 3-3 3H7q-3 0-3-3Z", C.troi) +
    fill("M8 12q15-4 24 4v35q-9-7-24-4Z", C.trang) +
    fill("M56 12q-15-4-24 4v35q9-7 24-4Z", C.kem) +
    line(
      "M14 21q7-1 12 1.500M14 29q7-1 12 1.500M38 22.500q5-2.500 12-1.500M38 30.500q5-2.500 12-1.500",
      C.xam,
      2.8,
    ) +
    group(leaf(), "translate(-4 .500)"),
};

const svg = (inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${inner.replace(/(\.\d*?[1-9])0+(?=\D)/g, "$1")}</svg>\n`;
const images = { quyt: fruit(), "quyt-nho": fruit({ face: "" }), ...MOODS, ...THINGS };

// ---- Hoạ tiết nền: chấm lưới, vài quả quýt và dấu ngoặc, một màu, rất nhạt ----

const FAINT = "#E5EBF5";
const dots = Array.from({ length: 400 }, (_, i) =>
  dot((i % 20) * 28 + 14, Math.floor(i / 20) * 28 + 14, 1.1, FAINT),
).join("");
const ghost = (full) =>
  line("M31 12.500L29.500 6.500", FAINT, 3) +
  leaf(FAINT) +
  (full
    ? body(FAINT) + braces(0, "#EFF3FA") + rect(27.5, 38.5, 9, 3.6, "#EFF3FA", 0.8)
    : `<circle cx="32" cy="37.500" r="23" fill="none" stroke="${FAINT}" stroke-width="3"/>` +
      braces(0, FAINT) +
      rect(27.5, 38.5, 9, 3.6, FAINT, 0.8));
const pattern = [
  group(ghost(false), "translate(56 62) rotate(-10 32 36)"),
  group(ghost(true), "translate(396 286) scale(.8) rotate(12 32 36)"),
  group(braces(3, FAINT), "translate(318 40) scale(1.250)"),
  group(line("M14 2L2 14l12 12M30 2l12 12-12 12", FAINT, 5), "translate(92 384)"),
  group(line("M2 2l12 12M14 2L2 14", FAINT, 5), "translate(292 470)"),
].join("");

const DIRS = ["packages/ui/src/hinh", ".claude/skills/thayquyt-giao-dien/assets/hinh"];
for (const dir of DIRS) {
  mkdirSync(dir, { recursive: true });
  for (const [name, inner] of Object.entries(images)) {
    writeFileSync(`${dir}/${name}.svg`, svg(inner));
  }
}
writeFileSync(
  `${DIRS[0]}/nen.svg`,
  `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="560">${dots}${pattern}</svg>\n`,
);
writeFileSync("apps/web/public/favicon.svg", svg(images.quyt));
console.log(`Đã vẽ ${Object.keys(images).length + 1} hình.`);
