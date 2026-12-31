import {
  CATCH_CHOICES,
  CATCH_ITEMS,
  type CatchItem,
  curriculumOf,
  FROG_ITEMS,
  GAME_GRADES,
  gameRoundResponseSchema,
  gamesResponseSchema,
  GAMES_WATER_PER_DAY,
  gardenOf,
  masteryResponseSchema,
  PAIR_ITEMS,
  type RoleCode,
  SHOP_ITEMS,
  TILES_ITEMS,
} from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { ENGLISH_PAIRS, MATH_PAIRS } from "./games/pairs.ts";
import { BANK_TOPIC } from "./games/rounds.ts";
import { choicesOf, makeItems, makeSums, SUMS } from "./games/sums.ts";
import { WORLDS } from "./games/worlds.ts";
import { startTestApi, type TestApi } from "./testing.ts";

/** Bộ sinh số có hạt giống, để test chạy lần nào cũng như nhau. */
function seeded(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
const number = (v: string) => Number(v.replace(/\s/g, "").replace(",", "."));
/** Tính lại từ chữ trên quả, không dùng gì của bộ sinh. */
function solve(text: string): number {
  const beside = /^Số liền (sau|trước) của (\d+)$/.exec(text);
  if (beside) return Number(beside[2]) + (beside[1] === "sau" ? 1 : -1);
  const part = /^(\d+)% của (\d+)$/.exec(text);
  if (part) return (Number(part[1]) * Number(part[2])) / 100;
  const cut = /^Rút gọn (\d+)\/(\d+)$/.exec(text);
  if (cut) return Number(cut[1]) / Number(cut[2]);
  const missing = /^\? ([+−]) (\d+) = (\d+)$/.exec(text);
  if (missing) return Number(missing[3]) + (missing[1] === "+" ? -1 : 1) * Number(missing[2]);
  const [, a = "", op, b = ""] = /^([\d\s,]+) ([+−×:]) ([\d\s,]+)$/.exec(text) ?? [];
  const [x, y] = [number(a), number(b)];
  return op === "+" ? x + y : op === "−" ? x - y : op === "×" ? x * y : x / y;
}
const valueOf = (text: string) => {
  const [top = "", bottom] = text.split("/");
  return bottom ? Number(top) / Number(bottom) : number(top);
};

test("phép tính sinh ra: đáp án đúng, ba mồi đều sai, đủ câu và không trùng", () => {
  for (const grade of GAME_GRADES) {
    for (const [topic, make] of Object.entries(SUMS[grade] ?? {})) {
      for (let seed = 0; seed < 60; seed++) {
        const random = seeded(seed);
        const sums = makeSums(random, [[topic, make]], CATCH_ITEMS);
        expect([topic, new Set(sums.map((s) => s.text)).size]).toEqual([topic, CATCH_ITEMS]);
        for (const sum of sums) {
          expect([sum.text, valueOf(sum.answer)]).toEqual([
            sum.text,
            expect.closeTo(solve(sum.text), 6),
          ]);
          const choices = choicesOf(random, sum);
          expect([sum.text, new Set(choices).size]).toEqual([sum.text, CATCH_CHOICES]);
          const right = choices.filter((c) => Math.abs(valueOf(c) - solve(sum.text)) < 1e-9);
          expect([sum.text, right]).toEqual([sum.text, [sum.answer]]);
        }
        const pairs = makeSums(random, [[topic, make]], PAIR_ITEMS, true);
        expect([topic, new Set(pairs.map((p) => p.answer)).size]).toEqual([topic, PAIR_ITEMS]);
      }
    }
  }
});

/** Chạy mọi chủ đề của một trò với nhiều hạt giống, và xem ván nào cũng đủ câu. */
function every<T extends { recap: string }>(
  makers: Record<number, Record<string, (random: () => number) => T>>,
  count: number,
  look: (item: T) => void,
) {
  for (const sets of Object.values(makers)) {
    for (const [topic, make] of Object.entries(sets)) {
      for (let seed = 0; seed < 40; seed++) {
        const items = makeItems(seeded(seed), [[topic, make]], count, (item) => [item.recap]);
        expect([topic, items.length]).toEqual([topic, count]);
        items.forEach(look);
      }
    }
  }
}

test("ếch qua cầu: sáu số khác nhau, tăng đều, đáp số đứng đúng chỗ đề hỏi", () => {
  every(WORLDS.frog, FROG_ITEMS, ({ text, pads, answer, shown, start }) => {
    const values = pads.map(valueOf);
    const step = (values[1] ?? 0) - (values[0] ?? 0);
    expect(step).toBeGreaterThan(0);
    values.forEach((v, i) => expect(v).toBeCloseTo((values[0] ?? 0) + i * step, 6));
    const asked = /^Đưa ếch tới (?:(\d+) và )?(.+)$/.exec(text);
    const jump = /^Ếch đứng ở (\d+), nhảy thêm (\d+) bước$/.exec(text);
    const near = /liền (sau|trước) của ([\d\s]+)$/.exec(text);
    const middle = /lớn hơn ([\d\s]+) và bé hơn ([\d\s]+)$/.exec(text);
    const want = asked
      ? Number(asked[1] ?? 0) + valueOf(asked[2] ?? "")
      : jump
        ? Number(jump[1]) + Number(jump[2])
        : near
          ? number(near[2] ?? "") + (near[1] === "sau" ? 1 : -1)
          : (number(middle?.[1] ?? "") + number(middle?.[2] ?? "")) / 2;
    expect([text, valueOf(answer)]).toEqual([text, expect.closeTo(want, 6)]);
    if (jump) expect(pads[start]).toBe(jump[1]);
    // Tấm ván cần tìm mà ẩn số thì vẫn phải có mốc để đếm.
    expect(shown.length).toBeGreaterThanOrEqual(2);
  });
});

test("cửa hàng: số tiền tính lại từ hàng khớp đáp số và gom được bằng các tờ có sẵn", () => {
  every(WORLDS.shop, SHOP_ITEMS, ({ text, goods, paid, answer, notes }) => {
    const off = Number(/giảm giá (\d+)%/.exec(text)?.[1] ?? 0);
    const cost = (goods.reduce((sum, g) => sum + g.price * g.count, 0) * (100 - off)) / 100;
    const target = paid === null ? cost : paid - cost;
    expect([text, Number(answer)]).toEqual([text, target]);
    expect(target).toBeGreaterThan(0);
    let left = target;
    let used = 0;
    for (const note of notes.toSorted((a, b) => b - a)) {
      used += Math.floor(left / note);
      left %= note;
    }
    expect(left).toBe(0);
    expect(used).toBeLessThanOrEqual(8);
  });
});

test("xếp hình: các mảnh vừa khít khung, một đáp án đúng trong bốn", () => {
  every(WORLDS.tiles, TILES_ITEMS, ({ width, height, pieces, text, answer, choices }) => {
    const cells = pieces.flatMap((p) => p.cells.map(([x, y]) => `${p.x + x},${p.y + y}`));
    expect(cells).toHaveLength(width * height);
    expect(new Set(cells).size).toBe(width * height);
    for (const [x = 0, y = 0] of cells.map((c) => c.split(",").map(Number))) {
      expect(x < width && y < height && x >= 0 && y >= 0).toBe(true);
    }
    expect([text, new Set(choices).size, choices.includes(answer)]).toEqual([text, 4, true]);
    const name = /^Mảnh (\w) /.exec(text)?.[1];
    const piece = pieces.find((p) => p.name === name);
    if (piece) {
      const part = piece.cells.length / (width * height);
      const said = answer.endsWith("%") ? Number(answer.slice(0, -1)) / 100 : valueOf(answer);
      expect(said).toBeCloseTo(part, 6);
    } else if (/mấy ô/.test(text)) {
      expect(Number(answer)).toBe(width * height);
    } else {
      const square = pieces.find((p) => `Mảnh ${p.name}` === answer);
      const [x, y] = square?.cells.at(-1) ?? [0, 1];
      expect(x).toBe(y);
    }
  });
});

test("tên chủ đề khớp chương trình, bộ cặp nào cũng đủ một ván và không có thẻ trùng", () => {
  for (const grade of GAME_GRADES) {
    const known = curriculumOf("math", grade).map((t) => t.name);
    const used = [SUMS, MATH_PAIRS, WORLDS.frog, WORLDS.shop, WORLDS.tiles].flatMap((sets) =>
      Object.keys(sets[grade] ?? {}),
    );
    expect(used.filter((name) => !known.includes(name))).toEqual([]);
    for (const [name, pairs] of [
      ...Object.entries(MATH_PAIRS[grade] ?? {}),
      ...Object.entries(ENGLISH_PAIRS[grade] ?? {}),
    ]) {
      const texts = pairs.flatMap((p) => [p.left, p.right]);
      expect([name, pairs.length >= PAIR_ITEMS, new Set(texts).size]).toEqual([
        name,
        true,
        texts.length,
      ]);
    }
  }
});

test("vườn: mười lần tưới được một cây", () => {
  expect(gardenOf(0, 0, 0)).toEqual({ trees: 0, step: 0, today: 0, gamesLeft: 3 });
  expect(gardenOf(27, 5, 4)).toEqual({ trees: 2, step: 7, today: 5, gamesLeft: 0 });
});

type Who = { token: string; id: string };
let api: TestApi;
let pupil: Who;
let other: Who;
let teacher: Who;
let n = 0;
async function signUp(role?: RoleCode): Promise<Who> {
  const reply = await api.call("POST /auth/register", {
    body: {
      email: `choi${++n}@example.test`,
      password: "mat-khau-thu-1",
      displayName: `Bé ${n}`,
      educationLevel: "tieu-hoc",
    },
  });
  const { accessToken: token, user } = reply.body.data;
  if (role) {
    const [row] = await api.db.select().from(schema.roles).where(eq(schema.roles.code, role));
    await api.db.insert(schema.userRoles).values({ userId: user.id, roleId: row?.id ?? "" });
  }
  return { token, id: user.id };
}
beforeAll(async () => {
  api = await startTestApi();
  pupil = await signUp();
  other = await signUp();
  teacher = await signUp("teacher");
});
afterAll(() => api.stop());
beforeEach(() => api.counts.clear());

const send = (who: Who | undefined, route: string, body?: unknown) =>
  api.call(route, { token: who?.token, body });
async function done(who: Who, route: string, body?: unknown) {
  const reply = await send(who, route, body);
  expect([route, reply.status < 300, reply.status < 300 ? null : reply.body]).toEqual([
    route,
    true,
    null,
  ]);
  return reply.body;
}
const TOPIC = "Cộng, trừ trong phạm vi 10";
const start = async (who: Who, body: Record<string, unknown> = {}) =>
  gameRoundResponseSchema.parse(
    await done(who, "POST /me/games", {
      game: "catch",
      subject: "math",
      grade: 1,
      topic: TOPIC,
      ...body,
    }),
  ).data;
const picks = (items: CatchItem[], wrong: number) =>
  Object.fromEntries(
    items.map((item, i) => [
      item.id,
      i < wrong ? (item.choices.find((c) => c !== item.answer) ?? "") : item.answer,
    ]),
  );

test("hái quýt: máy chủ chấm lần chọn đầu, tưới tối đa ba ván một ngày, lên bản đồ kiến thức", async () => {
  expect((await send(undefined, "GET /me/games?subject=math")).status).toBe(401);
  const round = await start(pupil);
  if (round.game !== "catch") throw new Error("Sai trò");
  expect(round.items).toHaveLength(CATCH_ITEMS);
  const finish = `POST /me/games/${round.id}/finish`;
  expect((await send(pupil, finish, { answers: {} })).body.error.code).toBe("GAME_UNFINISHED");
  expect((await send(other, finish, { answers: picks(round.items, 0) })).status).toBe(404);

  const first = (await done(pupil, finish, { answers: picks(round.items, 3) })).data;
  expect(first).toMatchObject({ right: 7, watered: true, garden: { step: 1, today: 1 } });
  // Gửi lại không đổi được kết quả và không tưới thêm.
  const again = (await done(pupil, finish, { answers: picks(round.items, 0) })).data;
  expect(again).toMatchObject({ right: 7, watered: false, garden: { step: 1 } });

  const map = masteryResponseSchema.parse(await done(pupil, "GET /me/mastery?subject=math")).data;
  expect(map.grade).toBe(1);
  expect(map.topics.find((t) => t.name === TOPIC)).toMatchObject({ count: 10, percent: 70 });

  for (let i = 1; i <= GAMES_WATER_PER_DAY; i++) {
    const next = await start(pupil, { grade: 2, topic: null });
    if (next.game !== "catch") throw new Error("Sai trò");
    const reply = await done(pupil, `POST /me/games/${next.id}/finish`, {
      answers: picks(next.items, 0),
    });
    expect(reply.data.watered).toBe(i < GAMES_WATER_PER_DAY);
  }
  const games = gamesResponseSchema.parse(await done(pupil, "GET /me/games?subject=math")).data;
  expect(games).toMatchObject({ grade: 2, garden: { trees: 0, step: 3, today: 3, gamesLeft: 0 } });
});

test("ba trò mới: phát câu, chấm lại và chỉ có ở môn và lớp có câu", async () => {
  for (const [game, grade, count] of [
    ["frog", 1, FROG_ITEMS],
    ["shop", 3, SHOP_ITEMS],
    ["tiles", 5, TILES_ITEMS],
  ] as const) {
    const round = await start(teacher, { game, grade, topic: null });
    expect(round.items).toHaveLength(count);
    const answers = Object.fromEntries(
      round.items.map((item, i) => [
        "answer" in item ? item.id : "",
        i === 0 || !("answer" in item) ? "sai" : item.answer,
      ]),
    );
    const reply = await done(teacher, `POST /me/games/${round.id}/finish`, { answers });
    expect(reply.data.right).toBe(count - 1);
  }
  const none = { game: "shop", subject: "math", grade: 1, topic: null };
  expect((await send(teacher, "POST /me/games", none)).body.error.code).toBe("GAME_EMPTY");
});

test("lật thẻ: tiếng Anh có sẵn từ, câu ngắn của thầy cô thành bộ riêng, môn trống thì báo", async () => {
  const english = await start(other, { game: "pairs", subject: "english", topic: "Màu sắc" });
  expect(english.items).toHaveLength(PAIR_ITEMS);
  const reply = await done(other, `POST /me/games/${english.id}/finish`, { answers: {} });
  expect(reply.data).toMatchObject({ right: null, watered: true });
  const empty = { game: "catch", subject: "english", grade: 1, topic: null };
  expect((await send(other, "POST /me/games", empty)).body.error.code).toBe("GAME_EMPTY");

  const questions = Array.from({ length: PAIR_ITEMS }, (_, i) => ({
    id: crypto.randomUUID(),
    type: "single",
    prompt: `Từ số ${i}`,
    code: "",
    options: [
      { id: "a", text: `word ${i}`, correct: true },
      { id: "b", text: "khác", correct: false },
    ],
    accepted: [],
    explanation: "",
    points: 1,
  }));
  const quiz = (
    await done(teacher, "POST /teacher/quizzes", { title: "Từ mới", subject: "english", grade: 4 })
  ).data;
  await done(teacher, `PUT /teacher/quizzes/${quiz.id}`, {
    title: "Từ mới",
    subject: "english",
    grade: 4,
    durationMinutes: null,
    reveal: "submit",
    questions,
  });
  const topics = async () =>
    gamesResponseSchema
      .parse(await done(other, "GET /me/games?subject=english"))
      .data.grades.find((g) => g.grade === 4)?.topics.pairs;
  // Bộ chưa mở cho mọi người thì không được lộ qua trò chơi.
  expect(await topics()).not.toContain(BANK_TOPIC);
  await api.db.update(schema.quizzes).set({ share: "open" }).where(eq(schema.quizzes.id, quiz.id));
  expect(await topics()).toContain(BANK_TOPIC);
  const own = await start(other, {
    game: "pairs",
    subject: "english",
    grade: 4,
    topic: BANK_TOPIC,
  });
  expect(own.items.map((i) => ("left" in i ? i.right : "")).sort()).toEqual(
    questions.map((_, i) => `word ${i}`),
  );
});
