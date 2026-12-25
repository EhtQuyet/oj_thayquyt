import {
  judgeMonitorResponseSchema,
  problemListResponseSchema,
  reviewDetailResponseSchema,
  runResponseSchema,
  type RunRecord,
  submissionListResponseSchema,
  submissionResponseSchema,
  triedProblemsResponseSchema,
} from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { b, flag, project, say, when } from "@thayquyt/scratch/testing";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { startTestApi, type TestApi } from "./testing.ts";

const { problems, problemVersions, submissions } = schema;
let api: TestApi;
let an: { token: string; id: string };
let binh: { token: string; id: string };
let openId: string;
let closedId: string;

async function signUp(name: string) {
  const { body } = await api.call("POST /auth/register", {
    body: {
      email: `${name}@example.test`,
      password: "mat-khau-thu-1",
      displayName: name,
      educationLevel: "thcs",
    },
  });
  return { token: body.data.accessToken as string, id: body.data.user.id as string };
}

async function problem(slug: string, change: Partial<typeof problems.$inferInsert> = {}) {
  const content = {
    title: slug,
    difficulty: "basic",
    languages: ["python3"],
    timeLimitMs: 1000,
    memoryLimitMb: 128,
    allowCustomRun: true,
    statementJson: {},
    testGroupsJson: [
      { name: "Phần 1", points: 100, tests: [{ input: "BI-MAT", output: "DAP-AN" }] },
    ],
    ...change,
  };
  const [row] = await api.db
    .insert(problems)
    .values({ ...content, slug, createdBy: an.id })
    .returning();
  const problemId = row?.id ?? "";
  const [version] = await api.db
    .insert(problemVersions)
    .values({ ...content, problemId, version: 1, searchText: slug, publishedBy: an.id })
    .returning();
  await api.db
    .update(problems)
    .set({ publishedVersionId: version?.id })
    .where(eq(problems.id, problemId));
  return problemId;
}

beforeAll(async () => {
  api = await startTestApi();
  an = await signUp("an");
  binh = await signUp("binh");
  openId = await problem("mo");
  closedId = await problem("khong-chay-thu", { allowCustomRun: false });
});
afterAll(() => api.stop());
beforeEach(() => {
  api.counts.clear();
  Object.assign(api.judge, { online: true, broken: false, queued: [], runs: new Map() });
});

const code = (change: Record<string, unknown> = {}) => ({
  languageCode: "python3",
  sourceCode: "print(1)",
  clientRequestId: crypto.randomUUID(),
  ...change,
});
const submit = (body: unknown, who = an, id = openId) =>
  api.call(`POST /problems/${id}/submissions`, { token: who.token, body });
const run = (body: Record<string, unknown> = {}, who = an, id = openId) =>
  api.call(`POST /problems/${id}/runs`, { token: who.token, body: code({ stdin: "", ...body }) });

test("nộp bài: nhận 202, xếp hàng một lần, gửi lại cùng mã thì trả bài cũ", async () => {
  const body = code();
  const [first, again] = [await submit(body), await submit(body)];
  expect(first.status).toBe(202);
  const { data } = submissionResponseSchema.parse(first.body);
  expect(data).toMatchObject({ status: "QUEUED", verdict: null, score: null });
  expect(again.body.data.id).toBe(data.id);
  expect(api.judge.queued).toEqual([data.id]);
});

test("hai request giống nhau tới cùng lúc chỉ tạo một bài", async () => {
  const body = code();
  const replies = await Promise.all([submit(body), submit(body), submit(body)]);
  expect(new Set(replies.map((r) => r.body.data.id)).size).toBe(1);
  expect(api.judge.queued).toHaveLength(1);
});

test("hàng đợi hỏng thì bài vẫn được nhận và nằm trong database", async () => {
  api.judge.broken = true;
  const reply = await submit(code());
  expect(reply.status).toBe(202);
  const saved = eq(submissions.id, reply.body.data.id);
  expect(await api.db.$count(submissions, saved)).toBe(1);
});

test("từ chối code rỗng, quá dài, ngôn ngữ lạ, bài chưa mở và nộp quá nhanh", async () => {
  const codes = async (body: unknown, id?: string) => (await submit(body, an, id)).status;
  expect(await codes(code({ sourceCode: "  \n" }))).toBe(422);
  expect(await codes(code({ sourceCode: "ế".repeat(22_000) }))).toBe(422);
  expect(await codes(code({ sourceCode: "a\0" }))).toBe(422);
  expect(await codes(code({ languageCode: "cpp17" }))).toBe(422);
  expect(await codes(code(), crypto.randomUUID())).toBe(404);
  api.counts.clear();
  const replies = [];
  for (let i = 0; i < 7; i++) replies.push(await codes(code()));
  expect(replies).toEqual([202, 202, 202, 202, 202, 202, 429]);
});

test("Scratch: nhận dự án chấm được, dự án có khối lạ thì báo tên khối ngay", async () => {
  const id = await problem("scratch", {
    languages: ["scratch3"],
    statementJson: { scratchAsk: "line" },
  });
  const scratch = (sourceCode: string) => code({ languageCode: "scratch3", sourceCode });
  const good = project([flag(say("1"))]);
  expect((await submit(scratch(good), an, id)).status).toBe(202);
  const big = project([flag(say("a".repeat(70_000)))]);
  expect((await submit(scratch(big), an, id)).status).toBe(202);
  expect((await submit(scratch(good), an, openId)).status).toBe(422);
  const game = project([flag(when(b("sensing_mousedown"), [say("1")]))]);
  const reply = await submit(scratch(game), an, id);
  expect(reply.status).toBe(422);
  expect(JSON.stringify(reply.body)).toContain("chuột được nhấn");
  expect((await submit(scratch("print(1)"), an, id)).status).toBe(422);
  const { body } = await run(scratch(good), an, id);
  const record = api.judge.runs.get(body.data.runId as string);
  expect(record).toMatchObject({ languageCode: "scratch3", scratchAsk: "line" });
});

test("không xem được bài nộp và lượt chạy của người khác", async () => {
  const { body } = await submit(code());
  const { body: ran } = await run();
  const as = (who: typeof an, path: string) => api.call(`GET ${path}`, { token: who.token });
  expect((await as(an, `/submissions/${body.data.id}`)).status).toBe(200);
  expect((await as(binh, `/submissions/${body.data.id}`)).status).toBe(404);
  expect((await as(an, `/runs/${ran.data.runId}`)).status).toBe(200);
  expect((await as(binh, `/runs/${ran.data.runId}`)).status).toBe(404);
  expect((await as(binh, "/submissions?scope=mine")).body.data).toEqual([]);
});

test("kết quả không để lộ test ẩn; lịch sử lọc theo bài", async () => {
  const { body } = await submit(code(), binh);
  const { id } = body.data;
  await api.db
    .update(submissions)
    .set({
      status: "FINAL",
      verdict: "WRONG_ANSWER",
      score: 0,
      groupResultsJson: [{ name: "Phần 1", points: 100, earned: 0, verdict: "WRONG_ANSWER" }],
    })
    .where(eq(submissions.id, id));
  const reply = await api.call(`GET /submissions/${id}`, { token: binh.token });
  const { data } = submissionResponseSchema.parse(reply.body);
  expect(data.groups).toEqual([
    { name: "Phần 1", points: 100, earned: 0, verdict: "WRONG_ANSWER" },
  ]);
  expect(JSON.stringify(reply.body)).not.toMatch(/BI-MAT|DAP-AN/);

  const list = async (slug: string) =>
    submissionListResponseSchema.parse(
      (await api.call(`GET /submissions?scope=mine&problem=${slug}`, { token: binh.token })).body,
    );
  expect((await list("mo")).data.map((s) => s.id)).toEqual([id]);
  expect((await list("khong-chay-thu")).meta.total).toBe(0);
  expect((await list("khong-co")).data).toEqual([]);
});

test("danh sách bài đếm người đã nộp, người đã giải và cho biết em giải được bài nào", async () => {
  const slug = "dem-nguoi";
  const id = await problem(slug);
  const row = async () =>
    problemListResponseSchema
      .parse((await api.call(`GET /problems?q=${slug}`)).body)
      .data.find((p) => p.slug === slug);
  const tried = async (who: typeof an) =>
    triedProblemsResponseSchema
      .parse((await api.call("GET /me/problems", { token: who.token })).body)
      .data.find((p) => p.slug === slug);
  expect(await row()).toMatchObject({ triers: 0, solvers: 0 });
  expect(await tried(an)).toBeUndefined();

  const judged = async (who: typeof an, verdict: string, score: number) => {
    const { body } = await submit(code(), who, id);
    const done = { status: "FINAL", verdict, score };
    await api.db.update(submissions).set(done).where(eq(submissions.id, body.data.id));
  };
  await judged(an, "WRONG_ANSWER", 40);
  expect(await tried(an)).toEqual({ slug, solved: false, best: 40, topics: [] });
  await judged(an, "ACCEPTED", 100);
  await judged(an, "ACCEPTED", 100);
  await submit(code(), binh, id);
  expect(await row()).toMatchObject({ triers: 2, solvers: 1 });
  expect(await tried(an)).toEqual({ slug, solved: true, best: 100, topics: [] });
  expect(await tried(binh)).toEqual({ slug, solved: false, best: null, topics: [] });
});

test("chạy thử: mỗi người một lượt, không trả mã nguồn, theo cấu hình của bài", async () => {
  const first = await run({ stdin: "3 5\n" });
  expect(first.status).toBe(202);
  const { data } = runResponseSchema.parse(first.body);
  expect(Object.keys(first.body.data).sort()).toEqual(["result", "runId", "status"]);
  expect((await run()).body.error.code).toBe("RUN_IN_PROGRESS");
  expect((await run({}, binh)).status).toBe(202);

  const record = api.judge.runs.get(data.runId) as RunRecord;
  expect(record).toMatchObject({ stdin: "3 5\n", timeLimitMs: 1000, memoryLimitMb: 128 });
  api.judge.runs.set(data.runId, { ...record, status: "FINAL" });
  expect((await run()).status).toBe(202);
  expect((await run({}, binh, closedId)).body.error.code).toBe("RUN_NOT_ALLOWED");
});

test("máy chấm nghỉ: báo ra ngoài và không nhận chạy thử", async () => {
  const status = async () => (await api.call("GET /judge/status")).body.data.online;
  expect(await status()).toBe(true);
  api.judge.online = false;
  expect(await status()).toBe(false);
  expect((await run()).body.error.code).toBe("JUDGE_OFFLINE");
  api.judge.broken = true;
  expect(await status()).toBe(false);
  expect((await run()).status).toBe(503);
  expect((await api.call(`GET /runs/${crypto.randomUUID()}`, { token: an.token })).status).toBe(
    503,
  );
});

/** Admin là một tài khoản riêng, để không đổi quyền của An và Bình ở các test khác. */
async function admin() {
  const user = await signUp(`admin${crypto.randomUUID().slice(0, 8)}`);
  const [role] = await api.db.select().from(schema.roles).where(eq(schema.roles.code, "admin"));
  await api.db.insert(schema.userRoles).values({ userId: user.id, roleId: role?.id ?? "" });
  return user;
}

test("theo dõi máy chấm: chỉ admin, đủ số, không lộ code; Redis hỏng vẫn xem được", async () => {
  const boss = await admin();
  const monitor = (who: { token: string }) => api.call("GET /admin/judge", { token: who.token });
  expect((await monitor(an)).status).toBe(403);
  await api.db.delete(submissions);
  const [old, recent, done] = [
    (await submit(code({ sourceCode: "MA-NGUON" }))).body.data.id,
    (await submit(code())).body.data.id,
    (await submit(code())).body.data.id,
  ];
  const now = Date.now();
  const ago = (seconds: number) => new Date(now - seconds * 1000);
  const set = (id: string, change: Partial<typeof submissions.$inferInsert>) =>
    api.db.update(submissions).set(change).where(eq(submissions.id, id));
  await set(old, { submittedAt: ago(120), queuedAt: ago(120), status: "RUNNING" });
  await set(done, {
    submittedAt: ago(900),
    queuedAt: ago(30),
    judgedAt: ago(26),
    status: "FINAL",
    verdict: "ACCEPTED",
    score: 100,
  });

  const reply = await monitor(boss);
  expect(reply.status).toBe(200);
  expect(JSON.stringify(reply.body)).not.toContain("MA-NGUON");
  const { data } = judgeMonitorResponseSchema.parse(reply.body);
  expect(data).toMatchObject({
    online: true,
    queues: { submissions: { waiting: 3 } },
    submissions: { queued: 1, running: 1, oldestAt: ago(120).toISOString() },
    lastHour: { judged: 1, typicalSeconds: 4 },
    broken: [],
    brokenTotal: 0,
  });
  expect(data.pending.map((s) => s.id)).toEqual([old, recent]);

  api.judge.broken = true;
  const offline = judgeMonitorResponseSchema.parse((await monitor(boss)).body).data;
  expect(offline).toMatchObject({ online: false, queues: null, submissions: { queued: 1 } });
});

test("chấm lại: chỉ bài bị máy báo hỏng, xếp hàng lại và ghi nhật ký", async () => {
  const boss = await admin();
  const again = (who: { token: string }, id: string) =>
    api.call(`POST /admin/submissions/${id}/rejudge`, { token: who.token });
  const { id } = (await submit(code())).body.data;
  const finish = (verdict: string) =>
    api.db
      .update(submissions)
      .set({ status: "FINAL", verdict, score: 0, judgedAt: new Date() })
      .where(eq(submissions.id, id));
  await finish("WRONG_ANSWER");
  expect((await again(boss, id)).body.error.code).toBe("NOT_REJUDGEABLE");
  await finish("SYSTEM_ERROR");
  const lastWeek = new Date(Date.now() - 7 * 86_400_000);
  const sentLastWeek = { submittedAt: lastWeek, queuedAt: lastWeek };
  await api.db.update(submissions).set(sentLastWeek).where(eq(submissions.id, id));
  expect((await again(an, id)).status).toBe(403);
  api.judge.queued = [];
  const reply = await again(boss, id);
  expect(reply.body.data.brokenTotal).toBe(0);
  // Thời gian chờ tính từ lúc chấm lại; giờ nộp của học sinh giữ nguyên.
  const [waiting] = reply.body.data.pending.filter((s: { id: string }) => s.id === id);
  expect(waiting.submittedAt).toBe(lastWeek.toISOString());
  expect(Date.now() - Date.parse(waiting.queuedAt)).toBeLessThan(60_000);
  expect(api.judge.queued).toEqual([id]);
  const mine = await api.call(`GET /submissions/${id}`, { token: an.token });
  expect(mine.body.data).toMatchObject({ status: "QUEUED", verdict: null, score: null });
  const logs = eq(schema.auditLogs.resourceId, id);
  expect(await api.db.$count(schema.auditLogs, logs)).toBe(1);
  expect((await again(boss, id)).status).toBe(409);
});

test("xem bài nộp: từng test đạt hay trượt, và đúng người mới xem được", async () => {
  const testGroupsJson = [
    {
      name: "Phần 1",
      points: 100,
      tests: [
        { input: "BI-MAT", output: "DAP-AN" },
        { input: "x".repeat(3000), output: "y" },
        { input: "3", output: "3" },
      ],
    },
  ];
  const problemId = await problem("co-ba-test", { title: "Bài có ba test", testGroupsJson });
  const { id } = (await submit(code(), binh, problemId)).body.data;
  await api.db.insert(schema.submissionTestResults).values([
    { submissionId: id, groupIndex: 0, testIndex: 0, verdict: "ACCEPTED", executionTimeMs: 5 },
    { submissionId: id, groupIndex: 0, testIndex: 1, verdict: "WRONG_ANSWER", memoryKb: 900 },
  ]);
  await api.db
    .update(submissions)
    .set({ status: "FINAL", verdict: "WRONG_ANSWER", score: 0, judgedAt: new Date() })
    .where(eq(submissions.id, id));

  const mine = await api.call(`GET /submissions/${id}`, { token: binh.token });
  const { tests } = submissionResponseSchema.parse(mine.body).data;
  expect(tests[0]?.map((t) => t.verdict)).toEqual(["ACCEPTED", "WRONG_ANSWER", null]);
  // Học sinh biết trượt test nào nhưng không đọc được dữ liệu test.
  expect(JSON.stringify(mine.body)).not.toMatch(/BI-MAT|DAP-AN/);

  const as = async (name: string, role?: string) => {
    const who = await signUp(name);
    if (role) {
      const [row] = await api.db.select().from(schema.roles).where(eq(schema.roles.code, role));
      await api.db.insert(schema.userRoles).values({ userId: who.id, roleId: row?.id ?? "" });
    }
    return who;
  };
  const other = await as("co-khac", "teacher");
  const editor = await as("bien-tap", "content_editor");
  const read = (who: { token: string }, path = `/${id}`) =>
    api.call(`GET /teacher/submissions${path}`, { token: who.token });
  expect((await read(binh)).status).toBe(403);
  expect((await read(other)).status).toBe(404);
  const list = async (who: { token: string }, query: string) =>
    submissionListResponseSchema.parse(
      (await api.call(`GET /submissions?${query}`, { token: who.token })).body,
    );
  const reviewOf = (query: string) => list(editor, `scope=review&${query}`);
  expect((await list(other, "scope=review")).meta.total).toBe(0);
  expect((await list(an, "scope=review")).meta.total).toBe(0);

  const seen = reviewDetailResponseSchema.parse((await read(editor)).body).data;
  expect(seen).toMatchObject({ student: { displayName: "binh" }, source: "practice" });
  expect(seen.cases?.[0]?.[0]?.input).toEqual({ text: "BI-MAT", cut: false });
  expect(seen.cases?.[0]?.[1]?.input).toMatchObject({ cut: true });

  expect((await reviewOf("q=BA+TEST")).data.map((s) => s.id)).toEqual([id]);
  expect((await reviewOf("q=ba+test&verdict=ACCEPTED")).meta.total).toBe(0);
  expect((await reviewOf(`student=${binh.id}&source=exam`)).meta.total).toBe(0);
  expect((await reviewOf(`problem=co-ba-test`)).meta.total).toBe(1);

  // Bạn khác thấy có người nộp và kết quả, nhưng không thấy tên thật, không mở được code.
  const here = "problem=co-ba-test";
  const [seenByAn] = (await list(an, here)).data;
  expect(seenByAn).toMatchObject({
    verdict: "WRONG_ANSWER",
    mine: false,
    canView: false,
    student: { id: null, name: null },
  });
  expect((await list(an, `${here}&q=binh`)).meta.total).toBe(0);
  expect((await list(an, `${here}&student=${binh.id}`)).meta.total).toBe(0);
  expect((await api.call(`GET /submissions/${id}`, { token: an.token })).status).toBe(404);
  expect((await list(binh, here)).data[0]).toMatchObject({
    mine: true,
    canView: true,
    problemOpen: true,
    student: { id: binh.id, name: "binh" },
  });
  // Bật hiện công khai thì các bạn thấy biệt danh, vẫn không thấy tên thật.
  await api.db
    .update(schema.studentProfiles)
    .set({ publicNickname: "bo-xanh", profileVisibility: "public" })
    .where(eq(schema.studentProfiles.userId, binh.id));
  expect((await list(an, `${here}&q=bo-xanh`)).data[0]?.student).toEqual({
    id: null,
    name: "bo-xanh",
  });
});
