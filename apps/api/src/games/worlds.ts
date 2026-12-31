import {
  type FrogItem,
  FROG_PADS,
  type Good,
  type GoodKind,
  showNumber,
  type ShopItem,
  type TilePiece,
  type TilesItem,
} from "@thayquyt/contracts";
import { between, mix, pick, type Random } from "./random.ts";

type Made<T> = Omit<T, "id" | "topic">;
type Makers<T> = Record<number, Record<string, (random: Random) => Made<T>>>;

// ---- Ếch qua cầu: sáu tấm ván trên một đoạn tia số ----

/** Đưa ếch tới một số khi chỉ vài tấm ván có ghi số: em phải đếm khoảng cách. */
function reach(random: Random, pads: string[], step: string, target?: { at: number; as: string }) {
  const at = target?.at ?? between(random, 1, FROG_PADS - 2);
  const name = target?.as ?? pads[at];
  const answer = pads[at] ?? "";
  return {
    text: `Đưa ếch tới ${name}`,
    answer,
    pads,
    shown: [0, FROG_PADS - 1],
    start: 0,
    hint: `Mỗi bước nhảy là ${step}. Em đếm từ ${pads[0]}.`,
    recap:
      name === answer
        ? `${answer} cách ${pads[0]} đúng ${at} bước, mỗi bước ${step}`
        : `${name} = ${answer}`,
  };
}
const ALL = Array.from({ length: FROG_PADS }, (_, i) => i);
/** Mọi tấm ván đều có số, câu hỏi nằm ở quan hệ giữa các số. */
function beside(random: Random, pads: string[]) {
  const at = between(random, 1, FROG_PADS - 2);
  const kind = pick(random, ["after", "before", "middle"] as const);
  const [low = "", mid = "", high = ""] = pads.slice(at - 1, at + 2);
  const text = {
    after: `Ếch tìm số liền sau của ${low}`,
    before: `Ếch tìm số liền trước của ${high}`,
    middle: `Ếch tìm số lớn hơn ${low} và bé hơn ${high}`,
  }[kind];
  const hint = {
    after: `Từ ${low}, nhảy sang phải một bước.`,
    before: `Từ ${high}, nhảy sang trái một bước.`,
    middle: `Số đó đứng giữa ${low} và ${high}.`,
  }[kind];
  return {
    text,
    answer: mid,
    pads,
    shown: ALL,
    start: 0,
    hint,
    recap: `${text.replace("Ếch tìm số", "Số")} là ${mid}`,
  };
}
const row = (from: number, step: number) => ALL.map((i) => showNumber(from + i * step));
const comma = (tenths: number) => `${Math.floor(tenths / 10)},${tenths % 10}`;

const FROG: Makers<FrogItem> = {
  1: {
    "Các số đến 10": (random) => {
      const from = between(random, 0, 5);
      const pads = row(from, 1);
      if (random() < 0.5) return beside(random, pads);
      const start = between(random, 0, 2);
      const jump = between(random, 2, FROG_PADS - 1 - start);
      const [a, r] = [from + start, from + start + jump];
      return {
        text: `Ếch đứng ở ${a}, nhảy thêm ${jump} bước`,
        answer: String(r),
        pads,
        shown: ALL,
        start,
        hint: `Đếm thêm ${jump} từ ${a}.`,
        recap: `${a} + ${jump} = ${r}`,
      };
    },
    "Các số đến 100": (random) => {
      const pads = row(between(random, 11, 94), 1);
      return random() < 0.5 ? beside(random, pads) : reach(random, pads, "1 đơn vị");
    },
  },
  2: {
    "Các số đến 1000": (random) => {
      const [step, name] = pick(random, [
        [1, "1 đơn vị"],
        [10, "10 đơn vị"],
        [100, "100 đơn vị"],
      ] as const);
      const from = step === 100 ? between(random, 0, 5) * 100 : between(random, 11, 90) * 10;
      const pads = row(from, step);
      return step === 1 && random() < 0.5 ? beside(random, pads) : reach(random, pads, name);
    },
  },
  3: {
    "Các số đến 100 000": (random) => {
      const step = pick(random, [100, 1000, 10_000]);
      const from =
        step === 10_000 ? between(random, 0, 5) * step : between(random, 1, 9) * step * 10;
      return reach(random, row(from, step), `${showNumber(step)} đơn vị`);
    },
    "Làm quen với phân số": (random) => {
      const parts = pick(random, [6, 8, 9]);
      return reach(
        random,
        ALL.map((i) => `${i + 1}/${parts}`),
        `1/${parts}`,
      );
    },
  },
  4: {
    "Số tự nhiên, dãy số tự nhiên": (random) => {
      const step = pick(random, [100_000, 1_000_000, 5000, 25_000]);
      return reach(
        random,
        row(between(random, 1, 8) * step * 10, step),
        `${showNumber(step)} đơn vị`,
      );
    },
    "Phân số, rút gọn, quy đồng": (random) => {
      // Tấm ván ghi phân số chưa rút gọn, đề hỏi bằng phân số đã rút gọn.
      const [parts, at, as] = pick(random, [
        [6, 1, "1/3"],
        [6, 2, "1/2"],
        [6, 3, "2/3"],
        [8, 1, "1/4"],
        [8, 3, "1/2"],
        [10, 1, "1/5"],
        [10, 3, "2/5"],
        [10, 4, "1/2"],
        [12, 2, "1/4"],
        [12, 3, "1/3"],
        [9, 2, "1/3"],
      ] as const);
      const made = reach(
        random,
        ALL.map((i) => `${i + 1}/${parts}`),
        `1/${parts}`,
        { at, as },
      );
      return { ...made, shown: ALL, hint: `Quy đồng ${as} về mẫu số ${parts}.` };
    },
  },
  5: {
    "Số thập phân": (random) => {
      const from = between(random, 1, 90);
      return reach(
        random,
        ALL.map((i) => comma(from + i)),
        "0,1",
      );
    },
    "Hỗn số, phân số thập phân": (random) => {
      const whole = between(random, 0, 9);
      const from = between(random, 1, 4);
      const at = between(random, 1, FROG_PADS - 2);
      const tenth = `${from + at}/10`;
      const made = reach(
        random,
        ALL.map((i) => comma(whole * 10 + from + i)),
        "0,1",
        { at, as: whole === 0 ? tenth : `${whole} và ${tenth}` },
      );
      return { ...made, shown: ALL, hint: `${tenth} viết thành 0,${from + at}.` };
    },
  },
};

// ---- Cửa hàng của Quýt: chọn đủ tiền để trả hoặc trả lại tiền thừa ----

/** Tên và khoảng giá hợp lí của từng món. */
const GOODS: Record<GoodKind, [name: string, from: number, to: number]> = {
  notebook: ["quyển vở", 0, 30_000],
  pencil: ["bút chì", 0, 10_000],
  candy: ["gói kẹo", 0, 30_000],
  milk: ["hộp sữa", 0, 40_000],
  ruler: ["cái thước", 0, 15_000],
  ball: ["quả bóng", 20_000, 200_000],
  book: ["quyển sách", 15_000, 200_000],
  bag: ["cái cặp", 60_000, 500_000],
};
const good = (random: Random, price: number, count = 1, not?: GoodKind): Good => {
  const fits = (Object.keys(GOODS) as GoodKind[]).filter((kind) => {
    const [, from, to] = GOODS[kind];
    return kind !== not && price >= from && price <= to;
  });
  const kind = pick(random, fits);
  return { kind, name: GOODS[kind][0], price, count };
};
const money = (n: number) => `${showNumber(n)} đồng`;
const costOf = (goods: Good[]) => goods.reduce((sum, g) => sum + g.price * g.count, 0);
const sumText = (goods: Good[]) =>
  goods
    .map((g) => (g.count > 1 ? `${g.count} × ${showNumber(g.price)}` : showNumber(g.price)))
    .join(" + ");

/** `paid`: số tiền khách đưa; bỏ trống thì em gom đủ tiền hàng. */
function sale(goods: Good[], notes: number[], paid: number | null): Made<ShopItem> {
  const cost = costOf(goods);
  const target = paid === null ? cost : paid - cost;
  const simple = goods.length === 1 && goods[0]?.count === 1;
  return {
    text:
      paid === null
        ? "Khách mua hàng, em gom đủ tiền phải trả"
        : `Khách đưa ${money(paid)}, em trả lại tiền thừa`,
    goods,
    paid,
    notes,
    answer: String(target),
    hint:
      paid === null
        ? simple
          ? "Chọn tờ to trước, rồi thêm tờ nhỏ."
          : `Tính ${sumText(goods)} trước.`
        : simple
          ? `Tính ${showNumber(paid)} − ${showNumber(cost)}.`
          : `Tiền hàng là ${sumText(goods)}. Lấy ${showNumber(paid)} trừ đi.`,
    recap:
      paid === null
        ? `${sumText(goods)} = ${money(target)}`.replace(/^(.+) = \1 đồng$/, "$1 đồng")
        : `${showNumber(paid)} − ${showNumber(cost)} = ${money(target)}`,
  };
}
const SHOP: Makers<ShopItem> = {
  2: {
    "Cộng, trừ trong phạm vi 1000": (random) => {
      const notes = [100, 200, 500];
      const price = between(random, 2, 9) * 100;
      if (random() < 0.5) return sale([good(random, price)], notes, 1000);
      const first = good(random, between(random, 1, 5) * 100);
      const more = good(random, between(random, 1, 4) * 100, 1, first.kind);
      return sale(random() < 0.5 ? [good(random, price)] : [first, more], notes, null);
    },
  },
  3: {
    "Cộng, trừ trong phạm vi 100 000": (random) => {
      const notes = [1000, 2000, 5000, 10_000, 20_000];
      const first = good(random, between(random, 3, 28) * 1000);
      const more = good(random, between(random, 2, 15) * 1000, 1, first.kind);
      const goods = random() < 0.5 ? [first] : [first, more];
      const cost = costOf(goods);
      const paid = pick(
        random,
        [10_000, 20_000, 50_000].filter((n) => n > cost),
      );
      return sale(goods, notes, random() < 0.6 ? paid : null);
    },
  },
  4: {
    "Bốn phép tính với số tự nhiên": (random) => {
      const notes = [1000, 2000, 5000, 10_000, 20_000, 50_000];
      const first = good(random, between(random, 4, 15) * 1000, between(random, 2, 4));
      const more = good(random, between(random, 5, 25) * 1000, 1, first.kind);
      const goods = random() < 0.4 ? [first] : [first, more];
      return sale(goods, notes, random() < 0.6 ? 100_000 : null);
    },
  },
  5: {
    "Tỉ số, tỉ số phần trăm": (random) => {
      const notes = [1000, 2000, 5000, 10_000, 20_000, 50_000];
      const off = pick(random, [10, 20, 25, 50]);
      const bought = good(random, between(random, 2, 9) * 20_000);
      const less = (bought.price * off) / 100;
      const target = bought.price - less;
      return {
        text: `Hôm nay giảm giá ${off}%, em gom đủ tiền phải trả`,
        goods: [bought],
        paid: null,
        notes,
        answer: String(target),
        hint: `${off}% của ${showNumber(bought.price)} là ${showNumber(less)}. Lấy giá cũ trừ đi.`,
        recap: `${showNumber(bought.price)} giảm ${off}% còn ${money(target)}`,
      };
    },
  },
};

// ---- Xếp hình: ghép kín khung rồi trả lời một câu về khung đó ----

type Cell = [x: number, y: number];
const NAMES = ["A", "B", "C", "D", "E", "F", "G"];

/** Cắt khung thành các mảnh chữ nhật, có khi bớt một góc thành chữ L. Bí thì cắt lại. */
function cut(random: Random, width: number, height: number, bent: boolean): TilePiece[] {
  for (;;) {
    const free = new Set(Array.from({ length: width * height }, (_, i) => i));
    const pieces: Cell[][] = [];
    while (free.size > 0 && pieces.length <= NAMES.length) {
      const first = Math.min(...free);
      const [x, y] = [first % width, Math.floor(first / width)];
      const [w, h] = [between(random, 1, 3), between(random, 1, 3)];
      const cells: Cell[] = [];
      for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) cells.push([x + dx, y + dy]);
      if (bent && w > 1 && h > 1 && random() < 0.5) cells.pop();
      const fits = cells.every(([cx, cy]) => cx < width && free.has(cy * width + cx));
      if (!fits || cells.length > 6) continue;
      for (const [cx, cy] of cells) free.delete(cy * width + cx);
      pieces.push(cells);
    }
    const single = pieces.filter((cells) => cells.length === 1).length;
    if (free.size > 0 || single > 1 || pieces.length < 4 || pieces.length > 6) continue;
    return mix(random, pieces).map((cells, i) => {
      const [[x, y] = [0, 0]] = cells;
      return {
        name: NAMES[i] ?? "",
        x,
        y,
        cells: cells.map(([cx, cy]): Cell => [cx - x, cy - y]),
      };
    });
  }
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
const others = (random: Random, answer: string, near: string[]) =>
  mix(random, [answer, ...[...new Set(near)].filter((v) => v !== answer).slice(0, 3)]);

function area(random: Random, width: number, height: number, bent: boolean): Made<TilesItem> {
  const all = width * height;
  const answer = String(all);
  return {
    width,
    height,
    pieces: cut(random, width, height, bent),
    text: `Khung có ${height} hàng, mỗi hàng ${width} ô. Cả khung có mấy ô?`,
    answer,
    choices: others(
      random,
      answer,
      [all + width, all - height, width + height, all + 1].map(String),
    ),
    hint: `Lấy ${width} ô nhân với ${height} hàng.`,
    recap: `${width} × ${height} = ${all} ô`,
  };
}
/** Một mảnh chiếm mấy phần của khung. `say` viết phần đó thành phân số, phân số tối giản hay phần trăm. */
function share(
  random: Random,
  [width, height]: readonly [number, number],
  say: (count: number, all: number) => string,
  ask: string,
  hintOf: (count: number, all: number) => string,
): Made<TilesItem> {
  const all = width * height;
  const pieces = cut(random, width, height, true);
  const piece = pick(random, pieces);
  const count = piece.cells.length;
  const answer = say(count, all);
  const near = [count + 1, count - 1, count + 2, count + 3].filter((n) => n > 0);
  return {
    width,
    height,
    pieces,
    text: `Mảnh ${piece.name} chiếm ${ask} của khung?`,
    answer,
    choices: others(
      random,
      answer,
      near.map((n) => say(n, all)),
    ),
    hint: hintOf(count, all),
    recap: `Mảnh ${count} ô trong khung ${all} ô là ${answer}`,
  };
}

const TILES: Makers<TilesItem> = {
  1: {
    "Nhận biết hình phẳng và hình khối": (random) => {
      for (;;) {
        const pieces = cut(random, 4, 3, false);
        const isSquare = ({ cells }: TilePiece) => {
          const [x, y] = cells.at(-1) ?? [0, 0];
          return x === y;
        };
        const squares = pieces.filter(isSquare);
        const [square] = squares;
        if (squares.length !== 1 || !square) continue;
        const answer = `Mảnh ${square.name}`;
        return {
          width: 4,
          height: 3,
          pieces,
          text: "Mảnh nào là hình vuông?",
          answer,
          choices: others(
            random,
            answer,
            pieces.map((p) => `Mảnh ${p.name}`),
          ).sort(),
          hint: "Hình vuông có bốn cạnh dài bằng nhau.",
          recap: `Hình vuông có bốn cạnh bằng nhau, đó là mảnh ${square.name}`,
        };
      }
    },
  },
  2: {
    "Bảng nhân, bảng chia 2 và 5": (random) => area(random, 5, between(random, 2, 4), false),
  },
  3: {
    "Diện tích hình chữ nhật, hình vuông": (random) =>
      area(random, between(random, 4, 6), between(random, 3, 4), true),
    "Làm quen với phân số": (random) =>
      share(
        random,
        pick(random, [
          [4, 3],
          [5, 3],
          [4, 4],
        ] as const),
        (count, all) => `${count}/${all}`,
        "mấy phần",
        (_, all) => `Khung có ${all} ô, em đếm xem mảnh này mấy ô.`,
      ),
  },
  4: {
    "Phân số, rút gọn, quy đồng": (random) =>
      share(
        random,
        pick(random, [
          [4, 3],
          [4, 4],
          [6, 3],
        ] as const),
        (count, all) => `${count / gcd(count, all)}/${all / gcd(count, all)}`,
        "mấy phần (đã rút gọn)",
        (count, all) => `Mảnh này là ${count}/${all} khung, em rút gọn nhé.`,
      ),
  },
  5: {
    "Tỉ số, tỉ số phần trăm": (random) =>
      share(
        random,
        [5, 4],
        (count, all) => `${(count * 100) / all}%`,
        "bao nhiêu phần trăm",
        () => "Khung có 20 ô nên mỗi ô là 5%.",
      ),
  },
};

export const WORLDS = { frog: FROG, shop: SHOP, tiles: TILES };
