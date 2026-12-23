// Vẽ bộ hình ma trận điểm từ lưới ký tự 16x16. Chạy: pnpm ui:ve
// Thêm hình: thêm một lưới bên dưới. Mỗi ký tự là một điểm ảnh, dấu chấm là trong suốt.
import { writeFileSync } from "node:fs";

const COLORS = {
  k: "#17191C",
  r: "#D9534F",
  w: "#FFFFFF",
  y: "#FFC24D",
  g: "#58B368",
  b: "#7FA8D9",
  s: "#81868F",
  p: "#9C6B3F",
};

const BUG = `
....k......k....
.....k....k.....
......kkkk......
.....kwkkwk.....
....kkkkkkkk....
...krrrkkrrrk...
..krrrrkkrrrrk..
.kkrkkrkkrkkrkk.
..krkkrkkrkkrk..
.kkrrrrkkrrrrkk.
..krrrrkkrrrrk..
.kkrrkrkkrkrrkk.
..krrrrkkrrrrk..
...krrrkkrrrk...
....kkkkkkkk....
................`;

const SPRITES = {
  "bat-duoc": `
...pppppppppp...
...pppppppppp...
..bbbbbbbbbbbb..
.bw............b
.bw..k....k....b
.b....kkkk.....b
.b...kwkkwk....b
.b..krrkkrrk...b
.b.krkrkkrkrk..b
.b.krrrkkrrrk..b
.b.krkrkkrkrk..b
.b..krrkkrrk...b
.b...kkkkkk....b
.b.............b
.bbbbbbbbbbbbbbb
................`,
  "bo-lac": `
...........kkk..
..........k...k.
..............k.
...k...k.....k..
....k.k.....k...
....kkk.........
...kwkwk....k...
..krrkrrk.......
.krkrkrkrk......
.krrrkrrrk......
kkrkrkrkrkk.....
.krrrkrrrk......
kkrrrkrrrkk.....
..krrkrrk.......
...kkkkk........
................`,
  "oc-sen": `
................
................
................
...kkkkkk...k.k.
..kyyyyyyk..k.k.
.kyyppppyyk.ggg.
.kyppyyppyk.gkg.
.kypyyyypyk.ggg.
.kypyppypykggg..
.kypyypyyykggg..
.kyyppppyykggg..
..kyyyyyykgggg..
.gkkkkkkkgggg...
gggggggggggg....
................
................`,
  "bo-beo": `
...k........k...
....k......k....
.....kkkkkk.....
....kwwkkwwk....
..kkkkkkkkkkkk..
.krrrrrkkrrrrrk.
krrkkrrkkrrkkrrk
krrkkrrkkrrkkrrk
krrrrrrkkrrrrrrk
krkkrrrkkrrrkkrk
krkkrrrkkrrrkkrk
krrrrrrkkrrrrrrk
.krrkkrkkrkkrrk.
..kkkkkkkkkkkk..
...kk......kk...
................`,
  "bo-te": `
................
..k..k....k..k..
...k..k..k..k...
...k..k..k..k...
....kkkkkkkk....
..kksssssssskk..
.kssssssssssssk.
.ksskssssssksss.
.kssssssssssssk.
krrrrrrrrrrrrrrk
krrkkrrrrrrkkrrk
.krkkrrkkrrkkrk.
..krrrrkkrrrrk..
...kkkkkkkkkk...
................
..ssssssssssss..`,
  "bo-gam": `
kkkkkkkkkkk.....
kwwwwwwwwwk.....
kwbbbbwwwwk.....
kwwwwwwww.......
kwwbbbww..k...k.
kwwwwww....k.k..
kwwbbbww...kkk..
kwwwwww...kwkwk.
kwbbww...krrkrrk
kwwwwww..krkrkrk
kwwbbbwwkkrrkrrk
kwwwwwwwwkrkrkrk
kwbbbbwww.krkrk.
kwwwwwwwwwkkkk..
kkkkkkkkkkk.....
................`,
  "bo-cho": `
................
................
................
...k...k...kkkkk
....k.k....kyyyk
....kkk....kyyyk
...kwkwk....kyk.
..krrkrrk....k..
.krkrkrkrk..k.k.
.krrrkrrrk.k.y.k
kkrkrkrkrkkkyyyk
.krrrkrrrk.kkkkk
kkrrrkrrrkk.....
..krrkrrk.......
...kkkkk........
................`,
  "rut-dien": `
................
..........kkkkk.
.........kwwwwwk
.........kwkwkwk
.........kwwwwwk
.........kwwwwwk
..........kkkkk.
.....s.s........
.....s.s........
....kkkkk.......
....kyyyk.......
....kyyyk.......
.....kkk........
......k.........
.kkkkk..........
k...............`,
  // Huy hiệu. Huy hiệu bài đầu tiên giải được dùng lại hình "bat-duoc".
  "mo-sach": `
................
................
.kkkkkk..kkkkkk.
kwwwwwwkkwwwwwwk
kwbbbbwkkwbbbbwk
kwwwwwwkkwwwwwwk
kwbbbbwkkwbbbbwk
kwwwwwwkkwwwwwwk
kwbbbwwkkwbbbwwk
kwwwwwwkkwwwwwwk
kwbbbbwkkwbbbbwk
kwwwwwwkkwwwwwwk
kppppppkkppppppk
.kkkkkkkkkkkkkk.
................
................`,
  "chong-sach": `
................
...kkkkkkkkkk...
..kggggggggwwk..
..kggggggggwwk..
...kkkkkkkkkk...
..kkkkkkkkkkkk..
.kwwbbbbbbbbbbk.
.kwwbbbbbbbbbbk.
..kkkkkkkkkkkk..
...kkkkkkkkkkk..
..krrrrrrrrrwwk.
..krrrrrrrrrwwk.
...kkkkkkkkkkk..
.kkkkkkkkkkkkkk.
kwwyyyyyyyyyyyyk
.kkkkkkkkkkkkkk.`,
  "gap-sach": `
..kkkkkkkkkkk...
.kgggggggggggk..
.kggkkkkkkkggk..
.kggkwwwwwkggk..
.kggkwwwgwkggk..
.kggkgwgwwkggk..
.kggkwgwwwkggk..
.kggkkkkkkkggk..
.kgggggggggggk..
.kgggggggggggk..
.kgggggrrrgggk..
.kkkkkkrrrkkkk..
.kwwwwwrrrwwwk..
..kkkkkrrrkkk...
.......r.r......
................`,
  "cai-vot": `
....kkkkk.......
..kkwwwwwkk.....
.kwwkwkwkwwk....
.kwkwkwkwkwk....
kwwwkwkwkwwwk...
kwkwwkkkwwkwk...
kwwwkrkrkwwwk...
.kwkkrkrkkwk....
.kwwkrkrkwwk....
..kkwwwwwkkpk...
....kkkkk.kppk..
...........kppk.
............kppk
.............kpk
..............k.
................`,
  "bo-khung": `
.k............k.
.kk....kk....kk.
..kk..kyyk..kk..
...kkkyyyykkk...
....kkkkkkkk....
...kkwwkkwwkk...
k..kkkkkkkkkk..k
kkkrrrrkkrrrrkkk
..krryrkkryrrk..
k.krrrrkkrrrrk.k
kkkrrrrkkrrrrkkk
..krryrkkryrrk..
kkkrrrrkkrrrrkkk
k..krrrkkrrrk..k
....kkkkkkkk....
................`,
  "khoi-ghep": `
................
.kkkkkkkkkkkkk..
kyyyyyyyyyyyyyk.
kyywwwwyyyyyyyk.
kyyyyyyyyyyyyyk.
kkkkyykkkkkkkkk.
kbbkkkkbbbbbbbbk
kbbbbbbbbwwwbbbk
kbbbbbbbbwwwbbbk
kkkkbbkkkkkkkkkk
kggkkkkggggggk..
kggggggggwwggk..
kggggggggggggk..
kkkkggkkkkkkkk..
...kkkk.........
................`,
};

/** Bọ đại diện của học sinh, tên màu khớp với bugColorSchema trong packages/contracts. */
const SHELLS = {
  do: COLORS.r,
  vang: COLORS.y,
  la: COLORS.g,
  troi: COLORS.b,
  tim: "#9B7FD1",
  hong: "#E58BB5",
};

function toSvg(name, grid, colors = COLORS) {
  const rows = grid.trim().split("\n");
  if (rows.length !== 16 || rows.some((r) => r.length !== 16)) {
    throw new Error(`${name}: lưới phải đúng 16x16 (${rows.map((r) => r.length).join(",")})`);
  }
  const rects = rows.flatMap((row, y) =>
    [...row.matchAll(/([a-z])\1*/g)].map(
      (m) =>
        `<rect x="${m.index}" y="${y}" width="${m[0].length}" height="1" fill="${colors[m[1]]}"/>`,
    ),
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${rects.join("")}</svg>\n`;
}

const images = Object.entries(SPRITES).map(([name, grid]) => [name, toSvg(name, grid)]);
for (const [name, color] of Object.entries(SHELLS)) {
  images.push([`ban-${name}`, toSvg(name, BUG, { ...COLORS, r: color })]);
}
writeFileSync("apps/web/public/favicon.svg", toSvg("favicon", BUG));
for (const [name, svg] of images) {
  for (const dir of ["packages/ui/src/bo", ".claude/skills/thayquyt-giao-dien/assets/bo"]) {
    writeFileSync(`${dir}/${name}.svg`, svg);
  }
}
console.log(`Đã vẽ ${images.length + 1} hình.`);
