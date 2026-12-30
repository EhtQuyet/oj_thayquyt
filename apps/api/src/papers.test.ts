import {
  paperResponseSchema,
  papersResponseSchema,
  type RoleCode,
  type SavePaperBody,
  submissionListResponseSchema,
  teacherPapersResponseSchema,
  trialResponseSchema,
} from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { inTest } from "./assistant/store.ts";
import { startTestApi, type TestApi } from "./testing.ts";

interface Person {
  id: string;
  token: string;
}
let api: TestApi;
let teacher: Person;
let manager: Person;
let khoi: Person;
let lan: Person;
let first: string;
let second: string;
let n = 0;

async function signUp(displayName: string, role?: RoleCode): Promise<Person> {
  const reply = await api.call("POST /auth/register", {
    body: {
      email: `de${++n}@example.test`,
      password: "mat-khau-thu-1",
      displayName,
      educationLevel: "thcs",
    },
  });
  const { accessToken: token, user } = reply.body.data;
  if (role) {
    const [row] = await api.db.select().from(schema.roles).where(eq(schema.roles.code, role));
    if (!row) throw new Error(`Thiếu vai trò ${role}`);
    await api.db.insert(schema.userRoles).values({ userId: user.id, roleId: row.id });
  }
  return { id: user.id, token };
}
async function done(who: Person | null, route: string, body?: unknown) {
  const reply = await api.call(route, { token: who?.token, body });
  expect([route, reply.status, reply.body.error]).toEqual([
    route,
    expect.toSatisfy((s: number) => s < 300),
    undefined,
  ]);
  return reply.body;
}
async function refused(who: Person | null, route: string, body?: unknown) {
  const reply = await api.call(route, { token: who?.token, body });
  return [reply.status, reply.body.error?.code];
}

async function newProblem(slug: string) {
  const { problems, problemVersions } = schema;
  const content = {
    title: `Bài ${slug}`,
    difficulty: "basic",
    languages: ["cpp17"],
    timeLimitMs: 1000,
    memoryLimitMb: 256,
    allowCustomRun: true,
    statementJson: { story: "a", input: "a", output: "a", constraints: "", samples: [], hint: "" },
    testGroupsJson: [{ name: "Nhóm 1", points: 100, tests: [{ input: "1", output: "1" }] }],
  };
  const createdBy = manager.id;
  const [row] = await api.db
    .insert(problems)
    .values({ ...content, slug, createdBy })
    .returning();
  const id = row?.id ?? "";
  const [version] = await api.db
    .insert(problemVersions)
    .values({ ...content, problemId: id, version: 1, searchText: slug, publishedBy: createdBy })
    .returning();
  await api.db.update(problems).set({ publishedVersionId: version?.id }).where(eq(problems.id, id));
  return id;
}

const body = (change: Partial<SavePaperBody> = {}): SavePaperBody => ({
  title: "HSG huyện",
  kind: "thcs",
  year: 2025,
  place: "Phòng GD&ĐT",
  durationMinutes: 150,
  instructions: "",
  problems: [
    { id: first, points: 40 },
    { id: second, points: 60 },
  ],
  ...change,
});
async function newPaper(change: Partial<SavePaperBody> = {}) {
  const content = body(change);
  const { title, kind, year } = content;
  const { id } = (await done(manager, "POST /teacher/papers", { title, kind, year })).data;
  await done(manager, `PUT /teacher/papers/${id}`, content);
  await done(manager, `POST /teacher/papers/${id}/transition`, { action: "publish" });
  return id as string;
}
const code = (more: object = {}) => ({
  languageCode: "cpp17",
  sourceCode: "int main() {}",
  clientRequestId: crypto.randomUUID(),
  ...more,
});
const at = (problemId: string) => `POST /problems/${problemId}/submissions`;
const start = async (who: Person, paper: string) =>
  trialResponseSchema.parse(await done(who, `POST /papers/${paper}/trials`)).data;
const trial = async (who: Person, id: string) =>
  trialResponseSchema.parse(await done(who, `GET /trials/${id}`)).data;
const paper = async (who: Person | null, id: string) =>
  paperResponseSchema.parse(await done(who, `GET /papers/${id}`)).data;
/** Thay cho máy chấm. */
const grade = (id: string, score: number) =>
  api.db
    .update(schema.submissions)
    .set({ status: "FINAL", verdict: score === 100 ? "ACCEPTED" : "WRONG_ANSWER", score })
    .where(eq(schema.submissions.id, id));

beforeAll(async () => {
  api = await startTestApi();
  teacher = await signUp("Cô An", "teacher");
  manager = await signUp("Quản lý", "exam_manager");
  khoi = await signUp("Khôi");
  lan = await signUp("Lan");
  first = await newProblem("tong");
  second = await newProblem("hieu");
});
afterAll(() => api.stop());
beforeEach(async () => {
  api.counts.clear();
  await api.db.delete(schema.submissions);
  await api.db.delete(schema.trials);
});

test("soạn đề: chỉ người quản lý kỳ thi và người duyệt nội dung, thiếu bài thì chưa mở được", async () => {
  const head = { title: "Đề mới", kind: "tre", year: "2024" };
  expect(await refused(teacher, "POST /teacher/papers", head)).toEqual([403, "FORBIDDEN"]);
  expect(await refused(khoi, "GET /teacher/papers")).toEqual([403, "FORBIDDEN"]);
  expect(await refused(manager, "POST /teacher/papers", { ...head, year: 1200 })).toEqual([
    422,
    "VALIDATION_ERROR",
  ]);
  const { id, status } = (await done(manager, "POST /teacher/papers", head)).data;
  expect(status).toBe("draft");
  const move = `POST /teacher/papers/${id}/transition`;
  expect(await refused(manager, move, { action: "publish" })).toEqual([409, "NOT_READY"]);
  const strange = body({ problems: [{ id: crypto.randomUUID(), points: 10 }] });
  expect(await refused(manager, `PUT /teacher/papers/${id}`, strange)).toEqual([
    422,
    "VALIDATION_ERROR",
  ]);
  expect(await refused(khoi, `GET /papers/${id}`)).toEqual([404, "NOT_FOUND"]);
  expect(await refused(khoi, `POST /papers/${id}/trials`)).toEqual([404, "NOT_FOUND"]);
  await done(manager, `PUT /teacher/papers/${id}`, body());
  await done(manager, move, { action: "publish" });
  expect(await refused(manager, `PUT /teacher/papers/${id}`, body({ problems: [] }))).toEqual([
    422,
    "VALIDATION_ERROR",
  ]);
  const list = teacherPapersResponseSchema.parse(await done(manager, "GET /teacher/papers")).data;
  expect(list.find((p) => p.id === id)).toMatchObject({ problemCount: 2, status: "published" });
  await done(manager, move, { action: "withdraw" });
  expect(await refused(khoi, `GET /papers/${id}`)).toEqual([404, "NOT_FOUND"]);
});

test("danh sách: khách xem được, tiến độ của mình đếm cả bài giải ở phần Luyện tập", async () => {
  const id = await newPaper({ title: "Đề đếm" });
  const sent = (await done(khoi, at(first), code())).data;
  await grade(sent.id, 100);
  const find = async (who: Person | null) =>
    papersResponseSchema.parse(await done(who, "GET /papers")).data.items.find((p) => p.id === id);
  expect(await find(null)).toMatchObject({ problemCount: 2, playerCount: 0, mine: null });
  expect((await find(khoi))?.mine).toEqual({ solved: 1, trials: 0 });
  expect((await find(lan))?.mine).toEqual({ solved: 0, trials: 0 });
  expect((await paper(khoi, id)).problems).toMatchObject([
    { slug: "tong", solved: true, best: 100, points: 40 },
    { slug: "hieu", solved: false, best: null, points: 60 },
  ]);
  expect(await refused(null, `POST /papers/${id}/trials`)).toEqual([401, "UNAUTHENTICATED"]);
});

test("thi thử: mỗi lúc một lượt, nộp đúng chỗ, tính điểm theo lần cao nhất, kết thúc thì thôi nhận", async () => {
  const id = await newPaper();
  const other = await newPaper({ title: "Đề khác", problems: [{ id: second, points: 100 }] });
  const twice = await Promise.all([start(khoi, id), start(khoi, id)]);
  expect(twice[0].id).toBe(twice[1].id);
  const run = twice[0];
  expect(Date.parse(run.deadlineAt) - Date.parse(run.startedAt)).toBe(150 * 60_000);
  expect(await refused(khoi, `POST /papers/${other}/trials`)).toEqual([409, "TRIAL_RUNNING"]);
  expect(await inTest(api.db, khoi.id)).toBe(true);
  expect(await inTest(api.db, lan.id)).toBe(false);

  expect(await refused(khoi, at(first), code())).toEqual([409, "IN_TRIAL"]);
  expect(await refused(lan, at(first), code({ trialId: run.id }))).toEqual([404, "NOT_FOUND"]);
  expect(await refused(lan, `GET /trials/${run.id}`)).toEqual([404, "NOT_FOUND"]);
  await done(lan, at(first), code());
  for (const score of [50, 25]) {
    const sent = (await done(khoi, at(first), code({ trialId: run.id }))).data;
    await grade(sent.id, score);
  }
  const [waiting] = [(await done(khoi, at(second), code({ trialId: run.id }))).data];
  expect(await trial(khoi, run.id)).toMatchObject({
    score: 20,
    total: 100,
    endedAt: null,
    problems: [{ cell: { attempts: 2, earned: 20 } }, { cell: { attempts: 0, judging: true } }],
  });

  // Sửa đề giữa chừng không đổi điểm của lượt đang thi.
  await done(
    manager,
    `PUT /teacher/papers/${id}`,
    body({ problems: [{ id: first, points: 100 }] }),
  );
  await done(khoi, `POST /trials/${run.id}/finish`);
  await grade(waiting.id, 100);
  const ended = await trial(khoi, run.id);
  expect(ended).toMatchObject({ score: 80, total: 100, endedAt: expect.any(String) });
  await done(khoi, `POST /trials/${run.id}/finish`);
  expect((await trial(khoi, run.id)).endedAt).toBe(ended.endedAt);
  expect(await refused(khoi, at(first), code({ trialId: run.id }))).toEqual([409, "TRIAL_CLOSED"]);
  await done(khoi, at(first), code());
  expect(await inTest(api.db, khoi.id)).toBe(false);

  const again = await start(khoi, id);
  expect(again).toMatchObject({ score: 0, total: 100, problems: [{ points: 100 }] });
  const seen = await paper(khoi, id);
  expect(seen.trials.map((t) => t.score)).toEqual([0, 80]);
  expect(seen).toMatchObject({ playerCount: 1, running: { id: again.id } });
});

test("hết giờ thì lượt tự đóng, thi tiếp đề khác được", async () => {
  const id = await newPaper();
  const run = await start(khoi, id);
  const past = new Date(Date.now() - 1000);
  await api.db
    .update(schema.trials)
    .set({ startedAt: new Date(past.getTime() - 60_000), deadlineAt: past })
    .where(eq(schema.trials.id, run.id));
  expect((await trial(khoi, run.id)).endedAt).toBe(past.toISOString());
  expect(await refused(khoi, at(first), code({ trialId: run.id }))).toEqual([409, "TRIAL_CLOSED"]);
  expect((await start(khoi, id)).id).not.toBe(run.id);
});

test("đang trong contest có bài của đề thì chưa bắt đầu được, đồng hồ không chạy phí", async () => {
  const id = await newPaper();
  const { contests, contestProblems, contestParticipants } = schema;
  const hour = 3_600_000;
  const [contest] = await api.db
    .insert(contests)
    .values({
      title: "Đang chạy",
      status: "published",
      startsAt: new Date(Date.now() - hour),
      endsAt: new Date(Date.now() + hour),
      createdBy: manager.id,
    })
    .returning();
  const contestId = contest?.id ?? "";
  await api.db
    .insert(contestProblems)
    .values({ contestId, problemId: second, points: 1, sortOrder: 0 });
  await api.db.insert(contestParticipants).values({ contestId, userId: khoi.id, seat: 1 });
  expect(await refused(khoi, `POST /papers/${id}/trials`)).toEqual([409, "IN_CONTEST"]);
  await start(lan, id);
  await api.db.update(contests).set({ endsAt: new Date() }).where(eq(contests.id, contestId));
  await start(khoi, id);
});

test("bài thi thử của mình không hiện trong danh sách chung của bạn khác", async () => {
  const run = await start(khoi, await newPaper());
  await done(khoi, at(first), code({ trialId: run.id }));
  const list = async (who: Person) =>
    submissionListResponseSchema.parse(await done(who, "GET /submissions?source=trial")).data;
  expect(await list(khoi)).toMatchObject([{ source: "trial", mine: true }]);
  expect(await list(lan)).toEqual([]);
});
