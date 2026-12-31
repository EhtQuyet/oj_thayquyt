import { CATCH_CHOICES, showNumber } from "@thayquyt/contracts";
import { between, mix, pick, type Random } from "./random.ts";

export interface Sum {
  text: string;
  answer: string;
  /** Các kết quả sai hay gặp, nhiều hơn số cần dùng. */
  near: string[];
  hint: string;
}
type Maker = (random: Random) => Sum;

/** Số phần mười viết thành số thập phân: 15 thành "1,5". */
const tenths = (n: number) =>
  n % 10 === 0 ? String(n / 10) : `${Math.floor(n / 10)},${String(n % 10)}`;

const whole = (text: string, answer: number, near: number[], hint: string): Sum => ({
  text,
  answer: showNumber(answer),
  near: [...near, answer + 1, answer - 1, answer + 2, answer - 2, answer + 3]
    .filter((n) => n >= 0)
    .map(showNumber),
  hint,
});

const units = (n: number) => n % 10;

function plus(a: number, b: number): Sum {
  const [big, small] = a >= b ? [a, b] : [b, a];
  const up = 10 - units(big);
  const hint =
    big + small <= 10
      ? `Bắt đầu từ ${big}, đếm thêm ${small} nữa.`
      : units(big) + units(small) < 10
        ? "Cộng hàng đơn vị trước, rồi cộng hàng chục."
        : small > up
          ? `Tách ${small} thành ${up} và ${small - up}. Lấy ${big} + ${up} = ${big + up}, rồi cộng ${small - up}.`
          : `${big} thêm ${up} là tròn ${big + up}.`;
  return whole(`${a} + ${b}`, a + b, [a + b + 10, a + b - 10], hint);
}

function minus(a: number, b: number): Sum {
  const down = units(a);
  const hint =
    a <= 10
      ? `Có ${a}, bớt đi ${b}. Em thử đếm lùi từ ${a}.`
      : units(a) >= units(b)
        ? "Trừ hàng đơn vị trước, rồi trừ hàng chục."
        : down === 0
          ? `Lấy ${a} − 10 = ${a - 10}, rồi tính tiếp phần còn lại.`
          : `Bớt ${down} để còn ${a - down}, rồi bớt ${b - down} nữa.`;
  return whole(`${a} − ${b}`, a - b, [a - b + 10, a - b - 10], hint);
}

const times = (a: number, b: number): Sum =>
  whole(
    `${a} × ${b}`,
    a * b,
    [a * (b + 1), a * (b - 1), (a + 1) * b, a * b + 10],
    b === 1
      ? "Số nào nhân với 1 cũng bằng chính nó."
      : `${a} × ${b - 1} = ${a * (b - 1)}, thêm ${a} nữa.`,
  );
const over = (a: number, b: number): Sum =>
  whole(`${a} : ${b}`, a / b, [a / b + 10, a - b], `${b} nhân mấy thì bằng ${a}?`);

const table = (random: Random, bases: number[]): Sum => {
  const a = pick(random, bases);
  const b = between(random, 2, 10);
  return random() < 0.5 ? times(a, b) : over(a * b, a);
};

/** Cộng trừ các số tròn trăm hay tròn nghìn: tính như số nhỏ rồi thêm các số 0. */
const rounded = (random: Random, unit: number, most: number, name: string): Sum => {
  const total = between(random, 3, most);
  const part = between(random, 1, total - 1);
  const add = random() < 0.5;
  const [a, b, r] = add ? [part, total - part, total] : [total, part, total - part];
  return {
    text: `${showNumber(a * unit)} ${add ? "+" : "−"} ${showNumber(b * unit)}`,
    answer: showNumber(r * unit),
    near: [r + 1, r - 1, r + 2, r + 10, r + 3]
      .filter((n) => n > 0)
      .map((n) => showNumber(n * unit)),
    hint: `Tính ${a} ${add ? "+" : "−"} ${b} trước, rồi thêm chữ "${name}".`,
  };
};

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** Tên khoá trùng từng chữ với chủ đề trong chương trình, để kết quả lên đúng bản đồ kiến thức. */
export const SUMS: Record<number, Record<string, Maker>> = {
  1: {
    "Cộng, trừ trong phạm vi 10": (random) => {
      const total = between(random, 2, 10);
      const part = between(random, 1, total - 1);
      return random() < 0.5 ? plus(part, total - part) : minus(total, part);
    },
    "Các số đến 100": (random) => {
      const n = between(random, 11, 98);
      const after = random() < 0.5;
      return whole(
        `Số liền ${after ? "sau" : "trước"} của ${n}`,
        after ? n + 1 : n - 1,
        [after ? n - 1 : n + 1, n + 10, units(n) * 10 + Math.floor(n / 10)],
        after ? `Đếm thêm 1 từ ${n}.` : `Đếm lùi 1 từ ${n}.`,
      );
    },
    "Cộng, trừ không nhớ trong phạm vi 100": (random) => {
      const [tens, ones] = [between(random, 2, 9), between(random, 1, 9)];
      const [t, o] = [between(random, 1, tens - 1), between(random, 0, ones)];
      const [total, part] = [tens * 10 + ones, t * 10 + o];
      return random() < 0.5 ? plus(total - part, part) : minus(total, part);
    },
  },
  2: {
    "Cộng, trừ có nhớ trong phạm vi 100": (random) => {
      const a = between(random, 2, 9);
      const b = between(random, 11 - a, 9);
      const tens = between(random, 0, 7) * 10;
      return random() < 0.5 ? plus(tens + a, b) : minus(tens + a + b, b);
    },
    "Cộng, trừ trong phạm vi 1000": (random) => rounded(random, 100, 10, "trăm"),
    "Bảng nhân, bảng chia 2 và 5": (random) => table(random, [2, 5]),
  },
  3: {
    "Bảng nhân, bảng chia 3 đến 9": (random) => table(random, [3, 4, 6, 7, 8, 9]),
    "Cộng, trừ trong phạm vi 100 000": (random) => rounded(random, 1000, 90, "nghìn"),
    "Nhân, chia với số có một chữ số": (random) => {
      const b = between(random, 2, 4);
      const most = Math.floor(9 / b);
      const [tens, ones] = [between(random, 1, most), between(random, 1, most)];
      const a = tens * 10 + ones;
      const split = random() < 0.5;
      return split
        ? whole(
            `${a} × ${b}`,
            a * b,
            [a * b + 10, a * b - 10, a + b],
            `Tính ${tens * 10} × ${b} và ${ones} × ${b}, rồi cộng lại.`,
          )
        : whole(
            `${a * b} : ${b}`,
            a,
            [a + 10, a - 10, a * b - b],
            `Chia ${tens * b} chục cho ${b}, rồi chia ${ones * b} cho ${b}.`,
          );
    },
    "Biểu thức số, tìm thành phần chưa biết": (random) => {
      const [a, b] = [between(random, 11, 60), between(random, 5, 35)];
      return random() < 0.5
        ? whole(`? + ${b} = ${a + b}`, a, [a + 2 * b, a + 10, a - 10], `Lấy ${a + b} trừ đi ${b}.`)
        : whole(
            `? − ${b} = ${a}`,
            a + b,
            [Math.abs(a - b), a + b + 10, a + b - 10],
            `Lấy ${a} cộng với ${b}.`,
          );
    },
  },
  4: {
    "Bốn phép tính với số tự nhiên": (random) => {
      const [a, b] = [between(random, 2, 9), between(random, 2, 9)];
      const zeros = pick(random, [10, 100]);
      const near = [
        a * b * 10 * zeros,
        a * b * (zeros / 10),
        a * (b + 1) * zeros,
        a * (b - 1) * zeros,
      ];
      return random() < 0.5
        ? whole(
            `${a} × ${b * zeros}`,
            a * b * zeros,
            near,
            `Tính ${a} × ${b} = ${a * b}, rồi thêm ${zeros === 10 ? "một" : "hai"} số 0.`,
          )
        : whole(
            `${showNumber(a * b * zeros)} : ${a}`,
            b * zeros,
            [b * zeros * 10, (b * zeros) / 10, (b + 1) * zeros, (b - 1) * zeros],
            `Tính ${a * b} : ${a} = ${b}, rồi thêm ${zeros === 10 ? "một" : "hai"} số 0.`,
          );
    },
    "Phân số, rút gọn, quy đồng": (random) => {
      const bottom = between(random, 3, 9);
      const tops = Array.from({ length: bottom - 1 }, (_, i) => i + 1).filter(
        (n) => gcd(n, bottom) === 1,
      );
      const top = pick(random, tops);
      const k = between(random, 2, 5);
      return {
        text: `Rút gọn ${top * k}/${bottom * k}`,
        answer: `${top}/${bottom}`,
        near: [
          `${top + 1}/${bottom}`,
          `${top}/${bottom + 1}`,
          `${bottom}/${top}`,
          `${top}/${bottom - 1}`,
          `${top + 1}/${bottom + 1}`,
          `${top}/${bottom + 2}`,
          // Bằng nhau thì cũng là đáp án đúng, không được làm mồi.
        ].filter((v) => {
          const [t = 0, b = 1] = v.split("/").map(Number);
          return t * bottom !== top * b;
        }),
        hint: `Chia cả tử và mẫu cho ${k}.`,
      };
    },
  },
  5: {
    "Bốn phép tính với số thập phân": (random) => {
      const [a, b] = [between(random, 11, 69), between(random, 11, 29)];
      if (random() < 0.4) {
        const up = pick(random, [10, 100]);
        const r = (a * up) / 10;
        return whole(
          `${tenths(a)} × ${up}`,
          r,
          [r * 10, a * up, r + 10],
          `Dời dấu phẩy sang phải ${up === 10 ? "một" : "hai"} chữ số.`,
        );
      }
      const add = random() < 0.5 || a <= b;
      const r = add ? a + b : a - b;
      return {
        text: `${tenths(a)} ${add ? "+" : "−"} ${tenths(b)}`,
        answer: tenths(r),
        near: [r + 10, r + 1, r - 1, r + 9, r + 11].filter((n) => n > 0).map(tenths),
        hint: "Đặt thẳng dấu phẩy, tính như số tự nhiên rồi viết lại dấu phẩy.",
      };
    },
    "Tỉ số, tỉ số phần trăm": (random) => {
      const [percent, share] = pick(random, [
        [10, 10],
        [20, 5],
        [25, 4],
        [50, 2],
      ] as const);
      const n = between(random, 2, 12) * 20;
      const r = n / share;
      return whole(
        `${percent}% của ${n}`,
        r,
        [r * 2, r / 2, r + 10, n - r, percent].filter(Number.isInteger),
        `${percent}% là 1/${share}. Lấy ${n} chia cho ${share}.`,
      );
    },
  },
};

const TRIES = 40;
/**
 * Các câu khác nhau, chia đều theo chủ đề. Chủ đề ít câu thì chủ đề khác bù vào.
 * `keys`: những thứ không được lặp lại trong một ván.
 */
export function makeItems<T>(
  random: Random,
  makers: [topic: string, make: (random: Random) => T][],
  count: number,
  keys: (item: T) => string[],
) {
  const out: (T & { topic: string })[] = [];
  const used = new Set<string>();
  for (let i = 0; out.length < count && i < count * TRIES; i++) {
    const [topic, make] = makers[i % makers.length] as (typeof makers)[number];
    const item = make(random);
    const own = keys(item);
    if (own.some((key) => used.has(key))) continue;
    for (const key of own) used.add(key);
    out.push({ topic, ...item });
  }
  return mix(random, out);
}
/** `apart`: lật thẻ cần cả đáp số khác nhau, không thì một thẻ ghép được với hai thẻ. */
export const makeSums = (
  random: Random,
  makers: [topic: string, make: Maker][],
  count: number,
  apart = false,
) => makeItems(random, makers, count, (s) => (apart ? [s.text, s.answer] : [s.text]));

/** Câu trọn vẹn để đọc lại sau ván. */
export const recapOf = ({ text, answer }: Sum) =>
  text.includes("?")
    ? text.replace("?", answer)
    : `${text} ${/[+−×:]/.test(text) ? "=" : "là"} ${answer}`;

export const choicesOf = (random: Random, { answer, near }: Sum) =>
  mix(random, [
    answer,
    ...mix(random, [...new Set(near)].filter((n) => n !== answer).slice(0, 5)).slice(
      0,
      CATCH_CHOICES - 1,
    ),
  ]);
