// Vẽ nhân vật quả quýt. Chạy: pnpm ui:ve
// Mọi hình nằm trong khung 64x64, màu phẳng, không viền đen. Logo là ảnh riêng ở apps/web/public. Quả quýt:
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

const svg = (inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${inner.replace(/(\.\d*?[1-9])0+(?=\D)/g, "$1")}</svg>\n`;
const images = { quyt: fruit(), "quyt-nho": fruit({ face: "" }), ...MOODS };

const DIRS = ["packages/ui/src/hinh", ".claude/skills/thayquyt-giao-dien/assets/hinh"];
for (const dir of DIRS) {
  mkdirSync(dir, { recursive: true });
  for (const [name, inner] of Object.entries(images)) {
    writeFileSync(`${dir}/${name}.svg`, svg(inner));
  }
}
console.log(`Đã vẽ ${Object.keys(images).length} hình.`);
