import {
  runResponseSchema,
  type RunRecord,
  submissionListResponseSchema,
  submissionResponseSchema,
} from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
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

test("không xem được bài nộp và lượt chạy của người khác", async () => {
  const { body } = await submit(code());
  const { body: ran } = await run();
  const as = (who: typeof an, path: string) => api.call(`GET ${path}`, { token: who.token });
  expect((await as(an, `/submissions/${body.data.id}`)).status).toBe(200);
  expect((await as(binh, `/submissions/${body.data.id}`)).status).toBe(404);
  expect((await as(an, `/runs/${ran.data.runId}`)).status).toBe(200);
  expect((await as(binh, `/runs/${ran.data.runId}`)).status).toBe(404);
  expect((await as(binh, "/me/submissions")).body.data).toEqual([]);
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
      (await api.call(`GET /me/submissions?problem=${slug}`, { token: binh.token })).body,
    );
  expect((await list("mo")).data.map((s) => s.id)).toEqual([id]);
  expect((await list("khong-chay-thu")).meta.total).toBe(0);
  expect((await list("khong-co")).data).toEqual([]);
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
