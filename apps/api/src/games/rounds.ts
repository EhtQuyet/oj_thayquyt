import { randomUUID } from "node:crypto";
import {
  askedItemsSchema,
  CATCH_ITEMS,
  type CatchItem,
  type FinishedGame,
  FROG_ITEMS,
  GAME_GRADES,
  type GameKind,
  type GameRound,
  GAMES_WATER_PER_DAY,
  type Games,
  type Garden,
  gardenOf,
  PAIR_ITEMS,
  type Question,
  SHOP_ITEMS,
  type StartGameBody,
  type Subject,
  TILES_ITEMS,
  TIME_ZONE,
} from "@thayquyt/contracts";
import { type Database, dayOf, schema } from "@thayquyt/db";
import { and, desc, eq, isNotNull, isNull, lt, ne, sql } from "drizzle-orm";
import { readQuestions } from "../classes/attempts.ts";
import { notFound } from "../classes/shared.ts";
import { AppError } from "../errors.ts";
import { tasksByDay } from "../progress/progress.ts";
import { ENGLISH_PAIRS, MATH_PAIRS, type Pair } from "./pairs.ts";
import { mix, pick, type Random } from "./random.ts";
import { choicesOf, makeItems, makeSums, recapOf, SUMS } from "./sums.ts";
import { WORLDS } from "./worlds.ts";

const { gameRounds, quizzes, studentProfiles } = schema;

/** Chủ đề gom các cặp lấy từ bộ luyện tập thầy cô đang mở. */
export const BANK_TOPIC = "Câu của thầy cô";
const LONGEST = 30;
const fits = (text: string) => text.length <= LONGEST && !/[$`\n]/.test(text);

/** Câu nối cặp, và câu một đáp án đủ ngắn để viết lên thẻ. */
const pairsIn = (questions: Question[]): Pair[] =>
  questions
    .filter((q) => !q.image)
    .flatMap((q) => {
      if (q.type === "match")
        return q.options.flatMap((o) => (o.pair ? [{ left: o.text, right: o.pair.text }] : []));
      const right = q.type === "single" ? q.options.find((o) => o.correct) : undefined;
      return right ? [{ left: q.prompt, right: right.text }] : [];
    })
    .filter((p) => fits(p.left) && fits(p.right));

/** Bỏ các thẻ trùng chữ, để mỗi thẻ chỉ ghép được với đúng một thẻ. */
function apart(pairs: Pair[]): Pair[] {
  const used = new Set<string>();
  return pairs.filter(({ left, right }) => {
    const [l, r] = [left.toLocaleLowerCase("vi"), right.toLocaleLowerCase("vi")];
    if (l === r || used.has(l) || used.has(r)) return false;
    used.add(l).add(r);
    return true;
  });
}

async function bankPairs(db: Database, subject: Subject) {
  const rows = await db
    .select({ grade: quizzes.grade, questionsJson: quizzes.questionsJson })
    .from(quizzes)
    .where(and(eq(quizzes.share, "open"), eq(quizzes.subject, subject), isNotNull(quizzes.grade)));
  const found = new Map<number, Pair[]>();
  for (const { grade, questionsJson } of rows) {
    if (grade === null) continue;
    found.set(grade, [...(found.get(grade) ?? []), ...pairsIn(readQuestions(questionsJson))]);
  }
  return found;
}

/** Các bộ cặp soạn sẵn của một lớp, kèm bộ của thầy cô khi đủ một ván. */
function setsOf(subject: Subject, grade: number, bank: Map<number, Pair[]>) {
  const own = subject === "math" ? MATH_PAIRS : subject === "english" ? ENGLISH_PAIRS : {};
  const mine = apart(bank.get(grade) ?? []);
  return {
    ...own[grade],
    ...(mine.length >= PAIR_ITEMS && { [BANK_TOPIC]: mine }),
  } as Record<string, Pair[]>;
}
const sumsOf = (subject: Subject, grade: number) => (subject === "math" ? (SUMS[grade] ?? {}) : {});

const day = (column: typeof gameRounds.finishedAt) =>
  sql<string>`to_char(${column} at time zone ${sql.raw(`'${TIME_ZONE}'`)}, 'YYYY-MM-DD')`;

/** Mỗi việc học xong là một lần tưới. Nghỉ mấy ngày cây vẫn đứng đó, không héo. */
export async function loadGarden(db: Database, userId: string, now = new Date()): Promise<Garden> {
  const today = dayOf(now);
  const [tasks, games] = await Promise.all([
    tasksByDay(db, [userId]),
    db
      .select({ day: day(gameRounds.finishedAt), count: sql<number>`count(*)::int` })
      .from(gameRounds)
      .where(and(eq(gameRounds.userId, userId), isNotNull(gameRounds.finishedAt)))
      .groupBy(sql`1`),
  ]);
  const days = [
    ...(tasks.get(userId) ?? []),
    ...games.map((g) => ({ day: g.day, count: Math.min(g.count, GAMES_WATER_PER_DAY) })),
  ];
  const sum = (list: typeof days) => list.reduce((total, d) => total + d.count, 0);
  return gardenOf(
    sum(days),
    sum(days.filter((d) => d.day === today)),
    games.find((g) => g.day === today)?.count ?? 0,
  );
}

export async function listGames(db: Database, userId: string, subject: Subject): Promise<Games> {
  const [bank, garden, [last], [profile]] = await Promise.all([
    bankPairs(db, subject),
    loadGarden(db, userId),
    db
      .select({ grade: gameRounds.grade })
      .from(gameRounds)
      .where(and(eq(gameRounds.userId, userId), eq(gameRounds.subject, subject)))
      .orderBy(desc(gameRounds.startedAt))
      .limit(1),
    db
      .select({ grade: studentProfiles.grade })
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, userId)),
  ]);
  const own = profile?.grade ?? 0;
  return {
    grade: last?.grade ?? (own >= 1 && own <= 5 ? own : 1),
    grades: GAME_GRADES.map((grade) => {
      const sums = Object.keys(sumsOf(subject, grade));
      const world = (game: keyof typeof WORLDS) =>
        subject === "math" ? Object.keys(WORLDS[game][grade] ?? {}) : [];
      return {
        grade,
        topics: {
          catch: sums,
          frog: world("frog"),
          pairs: [...sums, ...Object.keys(setsOf(subject, grade, bank))],
          shop: world("shop"),
          tiles: world("tiles"),
        },
      };
    }),
    garden,
  };
}

const noItems = () =>
  new AppError(409, "GAME_EMPTY", "Trò chơi này chưa có câu nào cho lớp và chủ đề em chọn");

const only = <T>(sets: Record<string, T>, topic: string | null) =>
  Object.entries(sets).filter(([name]) => topic === null || name === topic);

function catchItems(random: Random, { subject, grade, topic }: StartGameBody): CatchItem[] {
  const makers = only(sumsOf(subject, grade), topic);
  if (makers.length === 0) throw noItems();
  return makeSums(random, makers, CATCH_ITEMS).map((sum) => ({
    id: randomUUID(),
    topic: sum.topic,
    text: sum.text,
    answer: sum.answer,
    choices: choicesOf(random, sum),
    hint: sum.hint,
    recap: recapOf(sum),
  }));
}

/** Một ván chỉ dùng một loại thẻ, để em biết mình đang tìm gì. */
function pairItems(random: Random, body: StartGameBody, bank: Map<number, Pair[]>) {
  const makers = only(sumsOf(body.subject, body.grade), body.topic);
  const sets = only(setsOf(body.subject, body.grade, bank), body.topic);
  if (makers.length + sets.length === 0) throw noItems();
  const kind = pick(random, [...sets, ...(makers.length > 0 ? [null] : [])]);
  const list = kind
    ? mix(random, apart(kind[1])).map((pair) => ({ topic: kind[0], ...pair }))
    : makeSums(random, makers, PAIR_ITEMS, true).map(({ topic, text, answer }) => ({
        topic,
        left: text,
        right: answer,
      }));
  return list.slice(0, PAIR_ITEMS).map((pair) => ({ id: randomUUID(), ...pair }));
}

type Drawn = GameRound extends infer R ? (R extends GameRound ? Omit<R, "id"> : never) : never;
async function makeRound(db: Database, random: Random, body: StartGameBody): Promise<Drawn> {
  const { game, subject, grade, topic } = body;
  /** Câu của một trò chỉ có ở môn Toán. */
  const drawn = <T extends { text: string; recap: string }>(
    makers: Record<number, Record<string, (random: Random) => T>>,
    count: number,
  ) => {
    const own = subject === "math" ? only(makers[grade] ?? {}, topic) : [];
    if (own.length === 0) throw noItems();
    return makeItems(random, own, count, (item) => [item.recap]).map((item) => ({
      id: randomUUID(),
      ...item,
    }));
  };
  switch (game) {
    case "catch":
      return { game, items: catchItems(random, body) };
    case "pairs":
      return { game, items: pairItems(random, body, await bankPairs(db, subject)) };
    case "frog":
      return { game, items: drawn(WORLDS.frog, FROG_ITEMS) };
    case "shop":
      return { game, items: drawn(WORLDS.shop, SHOP_ITEMS) };
    case "tiles":
      return { game, items: drawn(WORLDS.tiles, TILES_ITEMS) };
  }
}

const DAY_MS = 86_400_000;

export async function startGame(
  db: Database,
  userId: string,
  body: StartGameBody,
  random: Random = Math.random,
): Promise<GameRound> {
  const { game, subject, grade } = body;
  const round = await makeRound(db, random, body);
  // Ván bỏ dở từ hôm trước không dùng lại được nữa.
  await db
    .delete(gameRounds)
    .where(
      and(
        eq(gameRounds.userId, userId),
        isNull(gameRounds.finishedAt),
        lt(gameRounds.startedAt, new Date(Date.now() - DAY_MS)),
      ),
    );
  const [row] = await db
    .insert(gameRounds)
    .values({ userId, game, subject, grade, itemsJson: round.items })
    .returning({ id: gameRounds.id });
  if (!row) throw new Error("Không tạo được ván chơi");
  return { id: row.id, ...round };
}

/** Lật thẻ không tính đúng sai; các trò khác đều chấm theo lần chọn đầu. */
const readItems = (json: unknown) => askedItemsSchema.parse(json);

/** Chấm lại ở máy chủ. Gửi hai lần thì lần sau chỉ đọc lại kết quả. */
export async function finishGame(
  db: Database,
  userId: string,
  id: string,
  sent: Record<string, string>,
): Promise<FinishedGame> {
  const mine = and(eq(gameRounds.id, id), eq(gameRounds.userId, userId));
  const [round] = await db.select().from(gameRounds).where(mine);
  if (!round) throw notFound();
  const kind = round.game as GameKind;
  const items = kind !== "pairs" ? readItems(round.itemsJson) : [];
  let answers = round.answersJson as Record<string, string>;
  let fresh = false;
  if (!round.finishedAt) {
    if (items.some((item) => sent[item.id] === undefined)) {
      throw new AppError(400, "GAME_UNFINISHED", "Ván này chưa chơi hết");
    }
    answers = Object.fromEntries(items.map((item) => [item.id, sent[item.id] ?? ""]));
    const saved = await db
      .update(gameRounds)
      .set({ answersJson: answers, finishedAt: new Date() })
      .where(and(mine, isNull(gameRounds.finishedAt)))
      .returning({ id: gameRounds.id });
    fresh = saved.length > 0;
  }
  const garden = await loadGarden(db, userId);
  return {
    right:
      kind !== "pairs" ? items.filter((item) => answers[item.id] === item.answer).length : null,
    watered: fresh && (await gamesToday(db, userId)) <= GAMES_WATER_PER_DAY,
    garden,
  };
}

async function gamesToday(db: Database, userId: string) {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(gameRounds)
    .where(and(eq(gameRounds.userId, userId), eq(day(gameRounds.finishedAt), dayOf(new Date()))));
  return row?.count ?? 0;
}

const ROUNDS_READ = 100;
/** Các câu đã chơi của một môn, cũ trước mới sau, cho bản đồ kiến thức. */
export async function playedItems(db: Database, userId: string, subject: Subject) {
  const rows = await db
    .select({
      grade: gameRounds.grade,
      itemsJson: gameRounds.itemsJson,
      answersJson: gameRounds.answersJson,
    })
    .from(gameRounds)
    .where(
      and(
        eq(gameRounds.userId, userId),
        eq(gameRounds.subject, subject),
        ne(gameRounds.game, "pairs"),
        isNotNull(gameRounds.finishedAt),
      ),
    )
    .orderBy(desc(gameRounds.finishedAt))
    .limit(ROUNDS_READ);
  return rows.reverse().flatMap(({ grade, itemsJson, answersJson }) => {
    const answers = answersJson as Record<string, string>;
    return readItems(itemsJson).map(({ id, topic, answer }) => ({
      id,
      grade,
      topic,
      right: answers[id] === answer,
    }));
  });
}
