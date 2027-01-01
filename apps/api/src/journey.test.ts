import {
  JOURNEY_QUESTIONS,
  type JourneyAnswered,
  journeyAnsweredResponseSchema,
  journeyResponseSchema,
  type JourneyRun,
  journeyRunResponseSchema,
  masteryResponseSchema,
  petHomeResponseSchema,
  questionCheckResponseSchema,
  journeyReportResponseSchema,
  journeyWorldResponseSchema,
  type Question,
  type RoleCode,
  teacherAssignmentResponseSchema,
  teacherJourneyResponseSchema,
  starsOf,
} from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { isLocked, journeyMarks } from "./journey/runs.ts";
import { startTestApi, type TestApi } from "./testing.ts";

type Who = { token: string; id: string };
let api: TestApi;
let pupil: Who;
let other: Who;
let teacher: Who;
let admin: Who;
let chapter: string;
let levels: string[];
let n = 0;

async function signUp(role?: RoleCode): Promise<Who> {
  const reply = await api.call("POST /auth/register", {
    body: {
      email: `hanh-trinh${++n}@example.test`,
      password: "mat-khau-thu-1",
      displayName: `Em ${n}`,
      educationLevel: "thcs",
    },
  });
  const { accessToken: token, user } = reply.body.data;
  if (role) {
    const [row] = await api.db.select().from(schema.roles).where(eq(schema.roles.code, role));
    await api.db.insert(schema.userRoles).values({ userId: user.id, roleId: row?.id ?? "" });
  }
  return { token, id: user.id };
}

const TOPIC = "Phân số";
/** Câu đầu đổi số mỗi lần gặp: đáp án luôn là số trong đề cộng một. */
const questions = (name: string): Question[] =>
  Array.from({ length: 7 }, (_, i) => ({
    id: crypto.randomUUID(),
    type: "short" as const,
    prompt: i === 0 ? "[[a]] cộng 1" : `${name} ${i} cộng 1`,
    code: "",
    options: [],
    accepted: [i === 0 ? "[[a+1]]" : String(i + 1)],
    explanation: "Đếm thêm một.",
    hints: ["Đếm thêm một số nữa"],
    points: 1,
    check: "value" as const,
    topic: TOPIC,
    level: "recall" as const,
    ...(i === 0 && { vars: [{ name: "a", min: 10, max: 9000, step: 1 }] }),
  }));

beforeAll(async () => {
  api = await startTestApi();
  pupil = await signUp();
  other = await signUp();
  teacher = await signUp("teacher");
  admin = await signUp("admin");
  const { db } = api;
  const [row] = await db
    .insert(schema.journeyChapters)
    .values({ subject: "math", grade: 6, title: "Phân số", createdBy: teacher.id })
    .returning();
  chapter = row?.id ?? "";
  const quizzes = await db
    .insert(schema.quizzes)
    .values(
      ["Ải một", "Ải hai", "Golem"].map((title) => ({
        title,
        subject: "math",
        grade: 6,
        questionsJson: questions(title),
        createdBy: teacher.id,
      })),
    )
    .returning();
  const made = await db
    .insert(schema.journeyLevels)
    .values(
      quizzes.map((q, i) => ({
        chapterId: chapter,
        position: i + 1,
        kind: i === 2 ? "boss" : "normal",
        title: q.title,
        quizId: q.id,
      })),
    )
    .returning();
  levels = made.sort((a, b) => a.position - b.position).map((l) => l.id);
});
afterAll(() => api.stop());
beforeEach(() => api.counts.clear());

const send = (who: Who | undefined, route: string, body?: unknown) =>
  api.call(route, { token: who?.token, body });
async function done(who: Who, route: string, body?: unknown) {
  const reply = await send(who, route, body);
  expect([route, reply.status < 300 ? null : reply.body]).toEqual([route, null]);
  return reply.body;
}
const list = async (who: Who) =>
  journeyResponseSchema.parse(await done(who, "GET /me/journey?subject=math")).data;
const start = async (who: Who, level: number): Promise<JourneyRun> =>
  journeyRunResponseSchema.parse(await done(who, `POST /me/journey/levels/${levels[level]}/runs`))
    .data;
const reply = async (who: Who, run: JourneyRun, answer: string[]): Promise<JourneyAnswered> =>
  journeyAnsweredResponseSchema.parse(
    await done(who, `POST /me/journey/runs/${run.id}/answers`, { turn: run.turn, answer }),
  ).data;
const solve = ({ question }: JourneyRun) => [
  String(Number(/(\d+) cộng 1$/.exec(question?.prompt ?? "")?.[1]) + 1),
];
/** Làm hết ải, sai lần đầu ở `wrong` câu. */
async function play(who: Who, level: number, wrong = 0): Promise<JourneyRun> {
  let run = await start(who, level);
  for (let i = 0; run.question; i++) {
    if (i < wrong) run = (await reply(who, run, ["0"])).run;
    run = (await reply(who, run, solve(run))).run;
  }
  return run;
}
const xpOf = async (who: Who) =>
  (
    await api.db
      .select()
      .from(schema.xpTransactions)
      .where(eq(schema.xpTransactions.userId, who.id))
  ).map((x) => [x.sourceType, x.points]);

test("số sao và luật mở ải", () => {
  expect([0, 3, 4, 5].map((right) => starsOf(right, 5))).toEqual([1, 1, 2, 3]);
  const at = (stars: number[]) =>
    stars.map((s, i) => ({ id: String(i), kind: i === 2 ? "boss" : "normal", stars: s }));
  const locks = (stars: number[]) => stars.map((_, i) => isLocked(at(stars), i));
  expect(locks([0, 0, 0])).toEqual([false, true, true]);
  expect(locks([1, 0, 0])).toEqual([false, false, true]);
  expect(locks([1, 1, 0])).toEqual([false, false, false]);
  // Đã thắng Thần Hộ Môn mà chặng thêm ải mới thì không khoá lại.
  expect(locks([0, 0, 2])).toEqual([false, false, false]);
});

test("chặng chưa mở: học sinh không thấy, giáo viên chơi thử không được XP, admin mới mở được", async () => {
  expect((await send(undefined, "GET /me/journey?subject=math")).status).toBe(401);
  expect(await list(pupil)).toEqual([]);
  expect((await send(pupil, `POST /me/journey/levels/${levels[0]}/runs`)).status).toBe(404);
  expect((await list(teacher))[0]).toMatchObject({ open: false, grade: 6 });
  expect((await play(teacher, 1)).result).toMatchObject({ stars: 3, xp: 0 });
  expect(await xpOf(teacher)).toEqual([]);

  const share = `POST /teacher/journey/${chapter}/share`;
  expect((await send(pupil, share, { action: "open" })).status).toBe(403);
  // Chưa gửi duyệt thì người duyệt cũng chưa thấy.
  expect((await send(admin, share, { action: "open" })).status).toBe(404);
  expect((await done(teacher, share, { action: "open" })).data.share).toBe("review");
  expect(await list(pupil)).toEqual([]);
  const quiz = (await done(admin, `GET /teacher/journey/${chapter}`)).data.levels[0].quiz.id;
  expect((await done(admin, `GET /teacher/quizzes/${quiz}`)).data.questions).toHaveLength(7);
  expect((await done(admin, share, { action: "open" })).data.share).toBe("open");
  const [seen] = await list(pupil);
  expect(seen?.levels.map((l) => [l.kind, l.stars, l.locked, l.resume])).toEqual([
    ["normal", 0, false, null],
    ["normal", 0, true, null],
    ["boss", 0, true, null],
  ]);
  const locked = await send(pupil, `POST /me/journey/levels/${levels[1]}/runs`);
  expect(locked.body.error.code).toBe("JOURNEY_LOCKED");
});

test("sai thì thử lại, sai nữa thì xem lời giải và gặp lại câu đó; bấm đúp không tính hai lần", async () => {
  let run = await start(pupil, 0);
  expect(run.marks).toHaveLength(JOURNEY_QUESTIONS);
  expect(run).toMatchObject({ turn: 0, retry: false, hints: ["Đếm thêm một số nữa"] });
  expect(JSON.stringify(run)).not.toMatch(/accepted|explanation|Đếm thêm một\./);
  const head = run.question?.id;

  const wrong = await reply(pupil, run, ["0"]);
  expect(wrong).toMatchObject({ correct: false, solution: null, run: { turn: 1, retry: true } });
  const twice = { turn: 0, answer: ["0"] };
  const again = await send(pupil, `POST /me/journey/runs/${run.id}/answers`, twice);
  expect(again.body.error.code).toBe("JOURNEY_MOVED");
  expect((await send(other, `GET /me/journey/runs/${run.id}`)).status).toBe(404);

  const shown = await reply(pupil, wrong.run, ["0"]);
  expect(shown).toMatchObject({ correct: false, solution: { id: head, explanation: /./ } });
  expect(shown.run.question?.id).not.toBe(head);
  // Rời đi rồi vào lại thì vẫn đúng lượt cũ.
  run = await start(pupil, 0);
  expect(run).toEqual(shown.run);
  run = (await reply(pupil, run, solve(run))).run;
  expect((await list(pupil))[0]?.levels[0]?.resume).toBe(1);

  const met: string[] = [];
  while (run.question) {
    met.push(run.question.id);
    run = (await reply(pupil, run, solve(run))).run;
  }
  expect(met.at(-1)).toBe(head);
  // Bốn trên năm câu đúng ngay lần đầu là hai sao.
  expect(run.result).toMatchObject({ stars: 2, firstTry: 4, xp: 20, coins: 20 });
  expect(run.result?.next?.title).toBe("Ải hai");
  expect(
    journeyRunResponseSchema.parse(await done(pupil, `GET /me/journey/runs/${run.id}`)).data.result,
  ).toEqual(run.result);
});

test("câu đổi số thì lần gặp lại là bộ số khác", async () => {
  let run = await start(other, 0);
  while (run.question && !/^\d+ cộng 1$/.test(run.question.prompt)) {
    run = (await reply(other, run, [])).run;
    if (run.turn > JOURNEY_QUESTIONS) break;
  }
  if (!run.question || !/^\d+ cộng 1$/.test(run.question.prompt)) return;
  const before = run.question;
  do
    run = (await reply(other, run, run.turn && run.question?.id !== before.id ? solve(run) : []))
      .run;
  while (run.question && run.question.id !== before.id);
  expect(run.question?.prompt).not.toBe(before.prompt);
});

test("chơi lại không thêm XP, sao không giảm, và bản đồ kiến thức tính lần đầu của mỗi câu", async () => {
  const worse = await play(pupil, 0, 3);
  expect(worse.result).toMatchObject({ stars: 1, xp: 0, coins: 0 });
  expect((await play(pupil, 0)).result).toMatchObject({ stars: 3, xp: 0, coins: 10 });
  expect((await list(pupil))[0]?.levels[0]?.stars).toBe(3);
  expect((await play(pupil, 1)).result).toMatchObject({ coins: 30, next: { title: "Golem" } });
  const boss = await play(pupil, 2);
  expect(boss.result).toMatchObject({
    stars: 3,
    xp: 50,
    coins: 80,
    badge: "giu-tinh-the",
    next: null,
  });
  expect((await done(pupil, "GET /me/journey/wallet")).data).toEqual({
    xp: 90,
    stars: 9,
    coins: 140,
  });
  expect(await xpOf(pupil)).toEqual([
    ["journey", 20],
    ["journey", 20],
    ["journey", 50],
  ]);
  const map = masteryResponseSchema.parse(await done(pupil, "GET /me/mastery?subject=math")).data;
  expect(map.grade).toBe(6);
  const topic = map.topics.find((t) => t.name === TOPIC);
  expect(topic?.count).toBeGreaterThanOrEqual(JOURNEY_QUESTIONS * 2);
  // Sổ giữ lần đầu của từng câu: một câu ở bài trên và ba câu ở `worse` vẫn là sai, dù sau đó đã làm đúng.
  const marks = await journeyMarks(api.db, pupil.id, "math");
  expect(marks.filter((m) => !m.right)).toHaveLength(4);
});

test("bộ câu hỏi của ải thì không xoá được, dữ liệu của em tải về được", async () => {
  const [level] = await api.db
    .select()
    .from(schema.journeyLevels)
    .where(eq(schema.journeyLevels.id, levels[0] ?? ""));
  const gone = await send(teacher, `DELETE /teacher/quizzes/${level?.quizId}`);
  expect(gone.body.error.code).toBe("QUIZ_IN_USE");
  const mine = (await done(pupil, "GET /me/data")).data ?? {};
  expect(JSON.stringify(mine)).toContain("Golem");
});

test("câu sai trong ải vào phần ôn lại, thế giới có tinh thể", async () => {
  const cards = await api.db
    .select()
    .from(schema.questionReviews)
    .where(eq(schema.questionReviews.userId, pupil.id));
  expect(cards.length).toBeGreaterThan(0);
  expect(cards.every((c) => c.journeyRunId && !c.attemptId && c.step === 0)).toBe(true);
  await api.db
    .update(schema.questionReviews)
    .set({ dueOn: "2020-01-01" })
    .where(eq(schema.questionReviews.userId, pupil.id));
  const { data } = await done(pupil, "GET /me/reviews?subject=math");
  expect(data.due).toBe(cards.length);
  const { question } = data.items[0];
  const answer = [String(Number(/(\d+) cộng 1$/.exec(question.prompt)?.[1]) + 1)];
  const checked = await done(pupil, `POST /me/reviews/${question.id}`, { answer });
  expect(checked.data).toMatchObject({ correct: true, step: 1 });

  const world = journeyWorldResponseSchema.parse(await done(pupil, "GET /me/journey/world")).data;
  expect(world).toEqual([
    expect.objectContaining({ subject: "math", levels: 3, passed: 3, stars: 9, won: true }),
  ]);
});

test("giáo viên dựng chặng, Thần Hộ Môn trộn câu, giao cho lớp và xem báo cáo", async () => {
  const chapterOf = (body: unknown) => teacherJourneyResponseSchema.parse(body).data;
  const quizIds: string[] = [];
  for (const name of ["Cộng", "Trừ"]) {
    const [quiz] = await api.db
      .insert(schema.quizzes)
      .values({
        title: name,
        subject: "math",
        questionsJson: questions(name),
        createdBy: teacher.id,
      })
      .returning();
    quizIds.push(quiz?.id ?? "");
  }
  let made = chapterOf(
    await done(teacher, "POST /teacher/journey", { title: "Số nguyên", subject: "math", grade: 6 }),
  );
  const path = `/teacher/journey/${made.id}`;
  expect(made.missing).toHaveLength(2);
  const level = (title: string, quizId: string | null, kind = "normal") => ({
    kind,
    title,
    goal: "",
    quizId,
  });
  const body = (levels: unknown[]) => ({
    title: "Số nguyên",
    grade: 6,
    summary: "",
    freeOrder: false,
    levels,
  });
  const boss = level("Golem", null, "boss");
  const early = await send(teacher, `PUT ${path}`, body([boss, level("Cộng", quizIds[0] ?? "")]));
  expect(early.status).toBe(422);
  made = chapterOf(
    await done(
      teacher,
      `PUT ${path}`,
      body([level("Cộng", quizIds[0] ?? ""), level("Mới", null), boss]),
    ),
  );
  // Ải chưa chọn bộ thì có sẵn một bộ trống để soạn, và chặng chưa giao được.
  expect(made.missing).toEqual(["Mới: mới có 0 trên 5 câu"]);
  const room = (await done(teacher, "POST /teacher/classrooms", { name: "6A", subject: "math" }))
    .data;
  await api.db
    .insert(schema.classroomMembers)
    .values([pupil, other].map((u) => ({ classroomId: room.id, userId: u.id })));
  const library = async () => (await done(teacher, "GET /teacher/library?type=journey")).data;
  expect((await library()).map((e: { id: string }) => e.id)).toEqual([chapter]);

  const [first, second, last] = made.levels;
  const keep = (l: typeof first, quizId: string | null) => ({
    id: l?.id,
    kind: l?.kind,
    title: l?.title,
    goal: "",
    quizId,
  });
  // Đổi chỗ hai ải đầu và thay bộ trống.
  made = chapterOf(
    await done(
      teacher,
      `PUT ${path}`,
      body([keep(second, quizIds[1] ?? ""), keep(first, quizIds[0] ?? ""), keep(last, null)]),
    ),
  );
  expect(made.missing).toEqual([]);
  expect(made.levels.map((l) => l.title)).toEqual(["Mới", "Cộng", "Golem"]);
  expect((await list(pupil)).map((c) => c.title)).toEqual(["Phân số"]);

  const task = (
    await done(teacher, `POST /teacher/classrooms/${room.id}/assignments`, { title: "Tuần 1" })
  ).data;
  const content = {
    title: "Tuần 1",
    instructions: "",
    opensAt: null,
    dueAt: null,
    latePolicy: "accept",
    maxAttempts: null,
    scoringPolicy: "best",
    items: [{ type: "journey", refId: made.id, prompt: "", points: 10 }],
  };
  await done(teacher, `PUT /teacher/assignments/${task.id}`, content);
  await done(teacher, `POST /teacher/assignments/${task.id}/transition`, { action: "publish" });

  // Chặng riêng của giáo viên: em trong lớp thấy và có XP, bộ lọc khác thì không.
  const mine = (await list(pupil)).find((c) => c.id === made.id);
  expect(mine).toMatchObject({ open: true, assigned: { title: "Tuần 1", dueAt: null } });
  const run = async (who: Who, levelId: string, wrong = 0) => {
    let now = journeyRunResponseSchema.parse(
      await done(who, `POST /me/journey/levels/${levelId}/runs`),
    ).data;
    for (let i = 0; now.question; i++) {
      if (i < wrong) now = (await reply(who, now, ["0"])).run;
      now = (await reply(who, now, solve(now))).run;
    }
    return now;
  };
  const ids = made.levels.map((l) => l.id);
  expect((await run(other, ids[0] ?? "", 2)).result?.xp).toBe(20);
  await run(pupil, ids[0] ?? "");
  await run(pupil, ids[1] ?? "");
  // Ải của lớp giao cũng tính vào nhiệm vụ trong ngày.
  const daily = petHomeResponseSchema.parse(await done(pupil, "GET /me/pets")).data.tasks;
  expect(daily.map((t) => [t.task, t.done])).toEqual([
    ["level", 1],
    ["clean", 5],
    ["study", 0],
  ]);
  const [snapshot] = await api.db
    .select()
    .from(schema.journeyRuns)
    .where(eq(schema.journeyRuns.id, (await run(pupil, ids[2] ?? "")).id));
  // Trộn đủ hai ải: năm câu lấy lần lượt từ hai bộ.
  const names = JSON.stringify(snapshot?.questionsJson);
  expect([names.includes("Cộng "), names.includes("Trừ ")]).toEqual([true, true]);

  const watch = async () =>
    teacherAssignmentResponseSchema.parse(
      await done(teacher, `GET /teacher/assignments/${task.id}`),
    ).data;
  const seen = await watch();
  const cell = (who: Who) => seen.cells.find((c) => c.userId === who.id);
  expect(cell(pupil)).toMatchObject({ state: "done", score: 10 });
  expect(cell(other)).toMatchObject({ state: "doing", score: null });
  // Lượt chơi là của em, nên mục này vẫn bỏ khỏi bài giao được.
  expect(seen.items[0]).toMatchObject({ type: "journey", used: false });

  const item = seen.items[0]?.id;
  const report = journeyReportResponseSchema.parse(
    await done(teacher, `GET /teacher/assignment-items/${item}/journey`),
  ).data;
  expect(report.levels.map((l) => l.passed)).toEqual([2, 1, 1]);
  expect(report.students.find((s) => s.id === other.id)).toMatchObject({
    stars: [1, null, null],
    wrong: 2,
  });
  expect(report.hard).toHaveLength(2);
  const stranger = await signUp("teacher");
  expect((await send(stranger, `GET /teacher/assignment-items/${item}/journey`)).status).toBe(404);
  expect((await send(stranger, `GET ${path}`)).status).toBe(404);

  // Quá hạn mà chưa thắng Thần Hộ Môn thì tính theo số ải đã qua.
  await api.db
    .update(schema.assignments)
    .set({ dueAt: new Date(Date.now() - 1000) })
    .where(eq(schema.assignments.id, task.id));
  const late = (await watch()).cells.find((c) => c.userId === other.id);
  expect(late?.state).toBe("done");
  expect(late?.score).toBeCloseTo(3.33, 1);

  const gone = await send(teacher, `DELETE ${path}`);
  expect(gone.body.error.code).toBe("LEVEL_IN_USE");
  const cut = await send(teacher, `PUT ${path}`, body([keep(second, quizIds[1] ?? "")]));
  expect(cut.body.error.code).toBe("LEVEL_IN_USE");
});

test("duyệt câu hỏi: cho đạt, sửa xong thì đạt luôn, câu bị sửa nơi khác thì phải đọc lại", async () => {
  const read = async (who: Who) =>
    questionCheckResponseSchema.parse(await done(who, `GET /teacher/checks/journey/${chapter}`))
      .data;
  const check = await read(teacher);
  expect(check.groups).toHaveLength(3);
  const group = check.groups[0];
  const [a, b] = group?.questions ?? [];
  if (!group || !a || !b) throw new Error("Thiếu câu hỏi");
  expect(a.checked).toBe(false);
  const { quizId } = group;
  const mark = { quizId, questionId: a.question.id, stamp: a.stamp, checked: true };
  expect((await send(other, "PUT /teacher/checks/mark", mark)).status).toBe(403);
  const stranger = await signUp("teacher");
  expect((await send(stranger, "PUT /teacher/checks/mark", mark)).status).toBe(404);
  await done(teacher, "PUT /teacher/checks/mark", mark);

  const question = { ...b.question, explanation: "Cộng thêm một đơn vị." };
  const fix = { quizId, stamp: b.stamp, question };
  const fixed = (await done(teacher, "PUT /teacher/checks/question", fix)).data;
  expect(fixed).toMatchObject({
    checked: true,
    question: { explanation: "Cộng thêm một đơn vị." },
  });
  const again = await send(teacher, "PUT /teacher/checks/question", fix);
  expect(again.body.error.code).toBe("QUESTION_CHANGED");

  const states = async () =>
    (await read(teacher)).groups[0]?.questions.slice(0, 3).map((q) => q.checked);
  expect(await states()).toEqual([true, true, false]);
  const quiz = (await done(teacher, `GET /teacher/quizzes/${quizId}`)).data;
  quiz.questions[0].explanation = "Sửa ở trang soạn";
  await done(teacher, `PUT /teacher/quizzes/${quizId}`, quiz);
  expect(await states()).toEqual([false, true, false]);
  await done(teacher, "PUT /teacher/checks/mark", {
    quizId,
    questionId: b.question.id,
    stamp: fixed.stamp,
    checked: false,
  });
  expect(await states()).toEqual([false, false, false]);

  const alone = questionCheckResponseSchema.parse(
    await done(teacher, `GET /teacher/checks/quiz/${quizId}`),
  ).data;
  expect(alone.groups).toHaveLength(1);
});
