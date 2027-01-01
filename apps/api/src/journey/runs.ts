import {
  type AnswerJourneyBody,
  badgeCodeSchema,
  BADGES,
  isAnswered,
  isCorrect,
  isVaried,
  JOURNEY_COINS,
  JOURNEY_QUESTIONS,
  JOURNEY_TRIES,
  JOURNEY_XP,
  REVIEW_DAYS,
  type JourneyAnswered,
  type JourneyChapter,
  type JourneyKind,
  type JourneyWallet,
  type JourneyWorld,
  type JourneyRun,
  publicQuestion,
  type Question,
  arrange,
  shuffleOrder,
  starsOf,
  type Subject,
  variantOf,
} from "@thayquyt/contracts";
import { addDays, awardXp, type Database, dayOf, schema } from "@thayquyt/db";
import type { FileStorage } from "@thayquyt/db/storage";
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  lt,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { z } from "zod";
import type { AuthUser } from "../auth/sessions.ts";
import { checkAnswers, readQuestions } from "../classes/attempts.ts";
import { conflict, iso, memberOf, notFound } from "../classes/shared.ts";
import { isPublisher } from "../courses/workflow.ts";
import { questionImages } from "../files/store.ts";
import { mix, type Random } from "../games/random.ts";
import { coinsOf } from "../pets/coins.ts";

const {
  assignmentItems,
  assignments,
  classroomMembers,
  classrooms,
  coinTransactions,
  journeyChapters,
  journeyLevels,
  journeyRuns,
  questionReviews,
  quizzes,
  xpTransactions,
} = schema;

/** Nhật ký câu trả lời chỉ để em tải dữ liệu của mình về, nên không giữ dài vô hạn. */
const LOG_KEPT = 200;
export const stateSchema = z.object({
  /** Số lần đã trả lời. */
  turn: z.number(),
  /** Các câu chưa xong, câu đứng đầu là câu đang hỏi. */
  queue: z.array(z.string()),
  marks: z.record(
    z.string(),
    z.object({
      /** Số lần sai kể từ lúc câu hiện ra lần này. */
      tries: z.number(),
      /** Chưa sai và chưa xem lời giải lần nào. */
      clean: z.boolean(),
      done: z.boolean(),
    }),
  ),
  log: z.array(z.object({ id: z.string(), answer: z.array(z.string()), correct: z.boolean() })),
  xp: z.number(),
  coins: z.number().default(0),
  /** Lượt này có tính cho em: chặng đang mở hoặc được giao, không phải chơi thử. */
  real: z.boolean().default(false),
  badge: badgeCodeSchema.nullable().default(null),
});
type State = z.infer<typeof stateSchema>;
type RunRow = typeof journeyRuns.$inferSelect;

/** Các bài đang giao cho lớp em có chặng hành trình. Bài chưa tới giờ mở thì chưa tính. */
const assignedTo = (db: Database, userId: string, chapter?: SQL) =>
  db
    .select({
      chapterId: assignmentItems.journeyId,
      id: assignments.id,
      title: assignments.title,
      dueAt: assignments.dueAt,
    })
    .from(assignmentItems)
    .innerJoin(assignments, eq(assignments.id, assignmentItems.assignmentId))
    .innerJoin(classrooms, eq(classrooms.id, assignments.classroomId))
    .innerJoin(classroomMembers, eq(classroomMembers.classroomId, classrooms.id))
    .where(
      and(
        chapter ?? isNotNull(assignmentItems.journeyId),
        eq(assignments.status, "published"),
        sql`coalesce(${assignments.opensAt} <= now(), true)`,
        memberOf(userId),
      ),
    );
/** Người soạn thấy chặng của mình, người duyệt thấy thêm chặng đã gửi duyệt. */
export const editableBy = (user: AuthUser) =>
  isPublisher(user)
    ? or(eq(journeyChapters.createdBy, user.id), ne(journeyChapters.share, "private"))
    : eq(journeyChapters.createdBy, user.id);
const mayEdit = (chapter: { createdBy: string; share: string }, user: AuthUser) =>
  chapter.createdBy === user.id || (isPublisher(user) && chapter.share !== "private");
/** Đúng ngay lần đầu, kể cả khi ải còn dở. */
export const firstTry = ({ marks }: State) =>
  Object.values(marks).filter((m) => m.done && m.clean).length;

type Placed = { id: string; kind: string; stars: number };
/** Ải mở khi ải trước đã qua, Thần Hộ Môn mở khi đã qua mọi ải khác. Đã qua thì không khoá lại. */
export const isLocked = (levels: Placed[], at: number) => {
  const level = levels[at];
  if (!level || level.stars > 0 || levels.some((l) => l.kind === "boss" && l.stars > 0))
    return false;
  if (level.kind === "boss") return levels.some((l) => l.kind !== "boss" && l.stars === 0);
  return levels[at - 1]?.stars === 0;
};

export async function listJourney(
  db: Database,
  user: AuthUser,
  subject?: Subject,
): Promise<(JourneyChapter & { subject: Subject })[]> {
  const given = await assignedTo(db, user.id).orderBy(
    sql`${assignments.dueAt} asc nulls last`,
    desc(assignments.publishedAt),
  );
  const givenIds = given.flatMap((g) => g.chapterId ?? []);
  const chapters = await db
    .select()
    .from(journeyChapters)
    .where(
      and(
        subject ? eq(journeyChapters.subject, subject) : undefined,
        or(
          eq(journeyChapters.share, "open"),
          editableBy(user),
          givenIds.length > 0 ? inArray(journeyChapters.id, givenIds) : undefined,
        ),
      ),
    )
    .orderBy(asc(journeyChapters.grade), asc(journeyChapters.createdAt));
  if (chapters.length === 0) return [];
  const levels = await db
    .select()
    .from(journeyLevels)
    .where(
      inArray(
        journeyLevels.chapterId,
        chapters.map((c) => c.id),
      ),
    )
    .orderBy(asc(journeyLevels.position));
  const runs = await db
    .select({
      levelId: journeyRuns.levelId,
      stars: sql<number>`coalesce(max(${journeyRuns.stars}), 0)::int`,
      open: sql<unknown>`(array_agg(${journeyRuns.stateJson}) filter (where ${journeyRuns.finishedAt} is null))[1]`,
    })
    .from(journeyRuns)
    .where(
      and(
        eq(journeyRuns.userId, user.id),
        inArray(
          journeyRuns.levelId,
          levels.map((l) => l.id),
        ),
      ),
    )
    .groupBy(journeyRuns.levelId);
  const byLevel = new Map(runs.map((r) => [r.levelId, r]));
  return chapters.map(({ id, subject: of, title, grade, summary, share, freeOrder }) => {
    const task = given.find((g) => g.chapterId === id);
    const own = levels
      .filter((l) => l.chapterId === id)
      .map((l) => ({ ...l, stars: byLevel.get(l.id)?.stars ?? 0 }));
    return {
      id,
      subject: of,
      title,
      grade,
      summary,
      open: share === "open" || !!task,
      assigned: task ? { id: task.id, title: task.title, dueAt: iso(task.dueAt) } : null,
      levels: own.map((l, i) => {
        const state = byLevel.get(l.id)?.open;
        return {
          id: l.id,
          title: l.title,
          goal: l.goal,
          kind: l.kind as JourneyKind,
          stars: l.stars,
          locked: !freeOrder && !state && isLocked(own, i),
          resume: state
            ? Object.values(stateSchema.parse(state).marks).filter((m) => m.done).length
            : null,
        };
      }),
    };
  });
}

/** Mọi chặng em thấy ở mọi môn, gọn lại cho bản đồ thế giới. */
export const journeyWorld = async (db: Database, user: AuthUser): Promise<JourneyWorld> =>
  (await listJourney(db, user)).map(({ id, subject, title, grade, open, levels }) => ({
    id,
    open,
    subject,
    title,
    grade,
    levels: levels.length,
    passed: levels.filter((l) => l.stars > 0).length,
    stars: levels.reduce((sum, l) => sum + l.stars, 0),
    won: levels.some((l) => l.kind === "boss" && l.stars > 0),
  }));

/**
 * XP, sao và xu của em. Xu có sổ riêng nên chặng có đóng lại thì xu đã được vẫn còn.
 */
export async function journeyWallet(db: Database, user: AuthUser): Promise<JourneyWallet> {
  const [world, [points], coins] = await Promise.all([
    journeyWorld(db, user),
    db
      .select({ total: sql<number>`coalesce(sum(${xpTransactions.points}), 0)::int` })
      .from(xpTransactions)
      .where(eq(xpTransactions.userId, user.id)),
    coinsOf(db, user.id),
  ]);
  return {
    xp: points?.total ?? 0,
    stars: world.reduce((sum, c) => sum + (c.open ? c.stars : 0), 0),
    coins,
  };
}

const DEPTH = { recall: 0, understand: 1, apply: 2 };
/**
 * Lấy câu em chưa gặp ở lượt trước đã, rồi xếp từ dễ tới khó. Nhiều bộ thì lấy lần lượt mỗi bộ một
 * câu, để Thần Hộ Môn hỏi đủ các ải.
 */
export function pickQuestions(banks: Question[][], met: Set<string>, random: Random): Question[] {
  const piles = mix(random, banks).map((bank) =>
    mix(random, bank).sort((a, b) => Number(met.has(a.id)) - Number(met.has(b.id))),
  );
  const depth = Math.max(0, ...piles.map((p) => p.length));
  const inTurn = Array.from({ length: depth }, (_, i) => piles.flatMap((p) => p.slice(i, i + 1)));
  return inTurn
    .flat()
    .slice(0, JOURNEY_QUESTIONS)
    .sort((a, b) => DEPTH[a.level ?? "understand"] - DEPTH[b.level ?? "understand"])
    .map((q) => dealt(q, random));
}
/** Bốc bộ số và đảo đáp án cho một lần gặp câu. */
function dealt(q: Question, random: Random): Question {
  const made = variantOf(q, random);
  const { options } = shuffleOrder([made], random);
  return arrange([made], { questions: [q.id], options })[0] ?? made;
}

async function levelOf(db: Database, id: string) {
  const [row] = await db
    .select({ level: journeyLevels, chapter: journeyChapters })
    .from(journeyLevels)
    .innerJoin(journeyChapters, eq(journeyChapters.id, journeyLevels.chapterId))
    .where(eq(journeyLevels.id, id));
  if (!row) throw notFound();
  return row;
}

/** Các bộ câu hỏi của một ải. Thần Hộ Môn không có bộ riêng thì dùng bộ của mọi ải khác. */
async function banksOf(
  db: Database,
  level: { id: string; chapterId: string; quizId: string | null },
): Promise<Question[][]> {
  const rows = await db
    .select({ questionsJson: quizzes.questionsJson })
    .from(journeyLevels)
    .innerJoin(quizzes, eq(quizzes.id, journeyLevels.quizId))
    .where(
      level.quizId ? eq(journeyLevels.id, level.id) : eq(journeyLevels.chapterId, level.chapterId),
    )
    .orderBy(asc(journeyLevels.position));
  return rows.map((r) => playable(r.questionsJson));
}
/** Bài tự luận không tự chấm được nên không vào ải. */
export const playable = (json: unknown) => readQuestions(json).filter((q) => q.type !== "essay");

/** Có tính cho em không: chặng mở cho cả trang, hoặc lớp em được giao. */
async function counts(db: Database, chapter: typeof journeyChapters.$inferSelect, userId: string) {
  if (chapter.share === "open") return true;
  const [task] = await assignedTo(db, userId, eq(assignmentItems.journeyId, chapter.id)).limit(1);
  return !!task;
}

async function view(
  db: Database,
  storage: FileStorage | null,
  user: AuthUser,
  row: RunRow,
): Promise<JourneyRun> {
  const { level, chapter } = await levelOf(db, row.levelId);
  const state = stateSchema.parse(row.stateJson);
  const questions = readQuestions(row.questionsJson);
  const current = questions.find((q) => q.id === state.queue[0]);
  let result: JourneyRun["result"] = null;
  if (row.finishedAt) {
    const list = await listJourney(db, user, chapter.subject);
    const levels = list.find((c) => c.id === chapter.id)?.levels ?? [];
    const at = levels.findIndex((l) => l.id === level.id);
    const next = [...levels.slice(at + 1), ...levels.slice(0, at)].find(
      (l) => l.stars === 0 && !l.locked,
    );
    result = {
      stars: row.stars ?? 0,
      firstTry: firstTry(state),
      xp: state.xp,
      coins: state.coins,
      badge: state.badge,
      next: next ? { id: next.id, title: next.title, kind: next.kind } : null,
    };
  }
  return {
    id: row.id,
    subject: chapter.subject,
    chapter: {
      id: chapter.id,
      title: chapter.title,
      grade: chapter.grade,
      open: await counts(db, chapter, user.id),
    },
    level: {
      id: level.id,
      title: level.title,
      goal: level.goal,
      kind: level.kind as JourneyKind,
    },
    marks: questions.map(({ id }) => {
      const { done = false, clean = false } = state.marks[id] ?? {};
      return { id, done, first: done && clean };
    }),
    turn: state.turn,
    question: current ? publicQuestion(current) : null,
    retry: !!current && (state.marks[current.id]?.tries ?? 0) > 0,
    hints: current?.hints ?? [],
    images: await questionImages(db, storage, questions),
    result,
  };
}

/** Vào một ải: đang dở thì chơi tiếp đúng lượt đó, không thì phát lượt mới. */
export async function startJourney(
  db: Database,
  storage: FileStorage | null,
  user: AuthUser,
  levelId: string,
  random: Random = Math.random,
): Promise<JourneyRun> {
  const { level, chapter } = await levelOf(db, levelId);
  const levels = (await listJourney(db, user, chapter.subject)).find(
    (c) => c.id === chapter.id,
  )?.levels;
  // Chặng chưa mở thì với học sinh là không có.
  if (!levels) throw notFound();
  if (levels.find((l) => l.id === levelId)?.locked && !mayEdit(chapter, user))
    throw conflict("JOURNEY_LOCKED", "Em qua ải trước đã, rồi ải này mới mở");
  const mine = and(eq(journeyRuns.userId, user.id), eq(journeyRuns.levelId, levelId));
  const unfinished = async () =>
    (
      await db
        .select()
        .from(journeyRuns)
        .where(and(mine, isNull(journeyRuns.finishedAt)))
    )[0];
  const going = await unfinished();
  if (going) return view(db, storage, user, going);

  const [last] = await db
    .select({ questionsJson: journeyRuns.questionsJson })
    .from(journeyRuns)
    .where(mine)
    .orderBy(desc(journeyRuns.finishedAt))
    .limit(1);
  const met = new Set(readQuestions(last?.questionsJson ?? []).map((q) => q.id));
  const questions = pickQuestions(await banksOf(db, level), met, random);
  if (questions.length === 0)
    throw conflict("JOURNEY_EMPTY", "Ải này chưa có câu hỏi nào, em chọn ải khác nhé");
  const state: State = {
    turn: 0,
    queue: questions.map((q) => q.id),
    marks: Object.fromEntries(questions.map((q) => [q.id, { tries: 0, clean: true, done: false }])),
    log: [],
    xp: 0,
    coins: 0,
    real: false,
    badge: null,
  };
  await db
    .insert(journeyRuns)
    .values({ userId: user.id, levelId, questionsJson: questions, stateJson: state })
    // Mở hai cửa sổ cùng lúc thì cả hai vào chung một lượt.
    .onConflictDoNothing();
  const row = await unfinished();
  if (!row) throw new Error("Không tạo được lượt chơi");
  return view(db, storage, user, row);
}

const runOf = (userId: string, id: string) =>
  and(eq(journeyRuns.id, id), eq(journeyRuns.userId, userId));

export async function readJourney(
  db: Database,
  storage: FileStorage | null,
  user: AuthUser,
  id: string,
): Promise<JourneyRun> {
  const [row] = await db.select().from(journeyRuns).where(runOf(user.id, id));
  if (!row) throw notFound();
  return view(db, storage, user, row);
}

/**
 * Chấm câu đang hỏi. Sai lần đầu thì được thử lại; sai nữa hoặc xin xem thì hiện lời giải và câu đó
 * quay lại ở cuối ải, nên qua ải nghĩa là câu nào em cũng đã tự làm đúng.
 */
export async function answerJourney(
  db: Database,
  storage: FileStorage | null,
  user: AuthUser,
  id: string,
  { turn, answer }: AnswerJourneyBody,
  random: Random = Math.random,
): Promise<JourneyAnswered> {
  const { row, correct, solution } = await db.transaction(async (tx) => {
    const [run] = await tx.select().from(journeyRuns).where(runOf(user.id, id)).for("update");
    if (!run) throw notFound();
    const state = stateSchema.parse(run.stateJson);
    let questions = readQuestions(run.questionsJson);
    const [head] = state.queue;
    const question = questions.find((q) => q.id === head);
    const mark = head ? state.marks[head] : undefined;
    if (!question || !mark || turn !== state.turn)
      throw conflict("JOURNEY_MOVED", "Câu này em vừa trả lời ở nơi khác rồi");
    checkAnswers([question], { [question.id]: answer });
    const correct = isAnswered(answer) && isCorrect(question, answer);
    state.turn++;
    state.log = [...state.log, { id: question.id, answer, correct }].slice(-LOG_KEPT);
    if (correct) {
      mark.done = true;
      state.queue.shift();
    } else {
      mark.clean = false;
      mark.tries++;
    }
    const reveal = correct || !isAnswered(answer) || mark.tries >= JOURNEY_TRIES;
    if (reveal && !correct) {
      mark.tries = 0;
      state.queue.push(...state.queue.splice(0, 1));
      const { level } = await levelOf(tx, run.levelId);
      // Lần sau gặp lại thì đổi số, để em làm chứ không chép đáp án vừa thấy.
      const latest = (await banksOf(tx, level)).flat().find((q) => q.id === question.id);
      const again = dealt(latest && isVaried(latest) ? latest : question, random);
      questions = questions.map((q) => (q.id === question.id ? again : q));
    }
    const finished = state.queue.length === 0;
    const stars = finished ? starsOf(firstTry(state), questions.length) : null;
    if (stars !== null) {
      const { level, chapter } = await levelOf(tx, run.levelId);
      const points = JOURNEY_XP[level.kind as JourneyKind];
      const real = await counts(tx, chapter, user.id);
      if (real) await keepMistakes(tx, run, chapter.subject, questions, state);
      if (
        real &&
        (await awardXp(tx, {
          userId: user.id,
          source: "journey",
          sourceId: level.id,
          points,
          reason: `${chapter.title}: ${level.title}`,
          ...(level.kind === "boss" && { difficulty: "advanced" }),
        }))
      ) {
        state.xp = points;
        if (level.kind === "boss") {
          state.coins += JOURNEY_COINS.crystal;
          state.badge = await newBadge(tx, user.id);
        }
      }
      state.real = real;
      if (real) state.coins += (await starsAbove(tx, run, stars)) * JOURNEY_COINS.star;
      if (state.coins > 0)
        await tx.insert(coinTransactions).values({
          userId: user.id,
          sourceType: "level",
          amount: state.coins,
          reason: `${chapter.title}: ${level.title}`,
          idempotencyKey: `level:${run.id}`,
        });
    }
    const [row] = await tx
      .update(journeyRuns)
      .set({
        questionsJson: questions,
        stateJson: state,
        ...(finished && {
          finishedAt: new Date(),
          stars,
        }),
      })
      .where(eq(journeyRuns.id, id))
      .returning();
    if (!row) throw notFound();
    return { row, correct, solution: reveal ? question : null };
  });
  return { correct, solution, run: await view(db, storage, user, row) };
}

/** Số sao mới so với những lượt trước có tính của ải này. */
async function starsAbove(tx: Database, run: RunRow, stars: number) {
  const [best] = await tx
    .select({ stars: sql<number>`coalesce(max(${journeyRuns.stars}), 0)::int` })
    .from(journeyRuns)
    .where(
      and(
        eq(journeyRuns.userId, run.userId),
        eq(journeyRuns.levelId, run.levelId),
        // Lượt chơi thử lúc chặng chưa mở thì chưa được xu, nên không trừ đi.
        sql`(${journeyRuns.stateJson}->>'coins')::int > 0`,
      ),
    );
  return Math.max(0, stars - (best?.stars ?? 0));
}

/** Huy hiệu của hành trình vừa đủ điều kiện nhờ lần cộng điểm này. */
async function newBadge(tx: Database, userId: string) {
  const { need, source, difficulty = "" } = BADGES["giu-tinh-the"];
  const done = await tx.$count(
    xpTransactions,
    and(
      eq(xpTransactions.userId, userId),
      eq(xpTransactions.sourceType, source),
      eq(xpTransactions.difficulty, difficulty),
    ),
  );
  return done === need ? ("giu-tinh-the" as const) : null;
}

/** Câu nào em sai ở lần đầu thì hẹn gặp lại ở phần Ôn lại câu sai, như câu sai của bài trắc nghiệm. */
async function keepMistakes(
  tx: Database,
  run: RunRow,
  subject: Subject,
  questions: Question[],
  { marks }: State,
) {
  const missed = questions.filter((q) => !marks[q.id]?.clean);
  if (missed.length === 0) return;
  const now = new Date();
  const again = {
    attemptId: null,
    journeyRunId: run.id,
    subject,
    step: 0,
    dueOn: addDays(dayOf(now), REVIEW_DAYS[0]),
    answeredAt: now,
  };
  await tx
    .insert(questionReviews)
    .values(missed.map((q) => ({ userId: run.userId, questionId: q.id, ...again })))
    .onConflictDoUpdate({
      target: [questionReviews.userId, questionReviews.questionId],
      set: again,
      setWhere: lt(questionReviews.answeredAt, now),
    });
}

/** Kết quả lần đầu của từng câu đã xong, xếp từ cũ tới mới, để tính bản đồ kiến thức. */
export async function journeyMarks(db: Database, userId: string, subject: Subject) {
  const rows = await db
    .select({
      grade: journeyChapters.grade,
      questionsJson: journeyRuns.questionsJson,
      stateJson: journeyRuns.stateJson,
    })
    .from(journeyRuns)
    .innerJoin(journeyLevels, eq(journeyLevels.id, journeyRuns.levelId))
    .innerJoin(journeyChapters, eq(journeyChapters.id, journeyLevels.chapterId))
    .where(
      and(
        eq(journeyRuns.userId, userId),
        eq(journeyChapters.subject, subject),
        isNotNull(journeyRuns.finishedAt),
      ),
    )
    .orderBy(asc(journeyRuns.finishedAt));
  return rows.flatMap(({ grade, questionsJson, stateJson }) => {
    const { marks } = stateSchema.parse(stateJson);
    return readQuestions(questionsJson).flatMap(({ id, topic }) =>
      topic ? [{ id, grade, topic, right: marks[id]?.clean ?? false }] : [],
    );
  });
}
