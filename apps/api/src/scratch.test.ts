import {
  activityDetailResponseSchema,
  activityListResponseSchema,
  deskResponseSchema,
  gradingDetailResponseSchema,
  gradingListResponseSchema,
  projectListResponseSchema,
  type RoleCode,
  type SaveActivityBody,
  scratchProjectId,
  teacherActivityResponseSchema,
  XP,
} from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { startTestApi, type TestApi } from "./testing.ts";

let api: TestApi;
let teacher: string;
let other: string;
let editor: string;
let n = 0;

async function signUp(role?: RoleCode): Promise<string> {
  const reply = await api.call("POST /auth/register", {
    body: {
      email: `sc${++n}@example.test`,
      password: "mat-khau-thu-1",
      displayName: `Người ${n}`,
      educationLevel: "tieu-hoc",
    },
  });
  const { accessToken, user } = reply.body.data;
  if (role) {
    const [row] = await api.db.select().from(schema.roles).where(eq(schema.roles.code, role));
    if (!row) throw new Error(`Thiếu vai trò ${role}`);
    await api.db.insert(schema.userRoles).values({ userId: user.id, roleId: row.id });
  }
  return accessToken;
}

beforeAll(async () => {
  api = await startTestApi();
  teacher = await signUp("teacher");
  other = await signUp("teacher");
  editor = await signUp("content_editor");
});
afterAll(() => api.stop());
beforeEach(() => api.counts.clear());

const send = (token: string, route: string, body?: unknown) => api.call(route, { token, body });
const ACTIVITIES = "/teacher/scratch/activities";
const move = (token: string, id: string, action: string, note?: string) =>
  send(token, `POST ${ACTIVITIES}/${id}/transition`, { action, note });

const full = (title: string, change: Partial<SaveActivityBody> = {}): SaveActivityBody => ({
  title,
  difficulty: "basic",
  goal: "Một chú mèo đi hứng táo.",
  steps: ["Chọn phông nền.", "Cho mèo đi theo phím mũi tên."],
  starterUrl: "",
  resources: [],
  criteria: [
    { text: "Mèo di chuyển bằng phím mũi tên", points: 60 },
    { text: "Có tính điểm", points: "40" },
  ],
  ...change,
});

/** Bài của giáo viên, đã được người duyệt đưa lên. */
async function published(title: string, change: Partial<SaveActivityBody> = {}) {
  const created = await send(teacher, `POST ${ACTIVITIES}`, { title, difficulty: "basic" });
  const { id, slug } = teacherActivityResponseSchema.parse(created.body).data;
  expect((await send(teacher, `PUT ${ACTIVITIES}/${id}`, full(title, change))).status).toBe(200);
  expect((await move(teacher, id, "submit")).status).toBe(200);
  expect((await move(editor, id, "publish")).status).toBe(200);
  return { id, slug };
}
const hand = (token: string, id: string, project: number, note = "") =>
  send(token, `POST /scratch/activities/${id}/submissions`, {
    projectUrl: `https://scratch.mit.edu/projects/${project}/`,
    note,
  });
const open = (token: string, id: string) => send(token, `GET /teacher/scratch/submissions/${id}`);
const review = (token: string, id: string, body: object) =>
  send(token, `POST /teacher/scratch/submissions/${id}/review`, body);

test("chỉ nhận link dự án trên scratch.mit.edu", () => {
  const good = [
    "https://scratch.mit.edu/projects/123456",
    "http://scratch.mit.edu/projects/123456/editor/?tutorial=x#player",
    "scratch.mit.edu/projects/123456/",
    "https://www.scratch.mit.edu/projects/123456/fullscreen",
  ];
  for (const link of good) expect(scratchProjectId(link)).toBe("123456");
  const bad = [
    "",
    "123456",
    "https://scratch.mit.edu/users/123456",
    "https://scratch.mit.edu/projects/abc",
    "https://scratch.mit.edu/projects/123abc",
    "https://scratch.mit.edu.evil.example/projects/123456",
    "https://evil.example/scratch.mit.edu/projects/123456",
    "https://scratch.mit.edu@evil.example/projects/123456",
    "https://scratch.mit.edu:8443/projects/123456",
    "javascript://scratch.mit.edu/projects/123456",
  ];
  for (const link of bad) expect(scratchProjectId(link), link).toBeNull();
});

test("soạn, duyệt rồi học sinh mới thấy; sửa tiếp không đổi bản đang mở", async () => {
  const student = await signUp();
  const created = await send(teacher, `POST ${ACTIVITIES}`, {
    title: "Hứng táo",
    difficulty: "basic",
  });
  expect(created.status).toBe(201);
  const { id, slug } = created.body.data;
  const missing = await move(teacher, id, "submit");
  expect(missing.status).toBe(422);
  expect(missing.body.error.details.map((d: { path: string }) => d.path)).toEqual([
    "goal",
    "steps",
    "criteria",
    "points",
  ]);

  expect((await send(student, `GET ${ACTIVITIES}`)).status).toBe(403);
  expect((await send(other, `GET ${ACTIVITIES}/${id}`)).status).toBe(404);
  const save = (body: object) => send(teacher, `PUT ${ACTIVITIES}/${id}`, body);
  const badLink = await save(full("Hứng táo", { starterUrl: "https://evil.example/projects/1" }));
  expect(badLink.body.error.details[0]).toMatchObject({ path: "starterUrl" });
  const saved = await save(full("Hứng táo", { starterUrl: "scratch.mit.edu/projects/77/editor" }));
  expect(saved.body.data.starterUrl).toBe("https://scratch.mit.edu/projects/77");

  await move(teacher, id, "submit");
  expect((await save(full("Đổi lén"))).status).toBe(409);
  expect((await move(teacher, id, "publish")).status).toBe(409);
  expect((await api.call(`GET /scratch/activities/${slug}`)).status).toBe(404);
  await move(editor, id, "publish");

  const list = activityListResponseSchema.parse(
    (await api.call("GET /scratch/activities?q=hung+tao")).body,
  );
  expect(list.data).toEqual([
    { slug, title: "Hứng táo", difficulty: "basic", goal: "Một chú mèo đi hứng táo." },
  ]);
  await save(full("Tên mới"));
  const detail = await api.call(`GET /scratch/activities/${slug}`);
  expect(activityDetailResponseSchema.parse(detail.body).data.title).toBe("Hứng táo");
});

test("nộp lại khi chưa chấm thì thay bản cũ; chấm rồi thì thành lần nộp mới", async () => {
  const student = await signUp();
  const { id, slug } = await published("Nộp lại");
  expect((await api.call(`POST /scratch/activities/${id}/submissions`)).status).toBe(401);
  const wrong = await send(student, `POST /scratch/activities/${id}/submissions`, {
    projectUrl: "https://evil.example/projects/1",
    note: "",
  });
  expect(wrong.status).toBe(422);

  const [first, second] = await Promise.all([hand(student, id, 1), hand(student, id, 1)]);
  expect([first.status, second.status]).toEqual([201, 201]);
  expect(first.body.data.id).toBe(second.body.data.id);
  const latest = await hand(student, id, 2, "Em sửa rồi ạ");
  expect(latest.body.data).toMatchObject({
    id: first.body.data.id,
    projectUrl: "https://scratch.mit.edu/projects/2",
    review: null,
  });

  const { submittedAt } = latest.body.data;
  const done = await review(teacher, latest.body.data.id, {
    submittedAt,
    points: [60, 20],
    feedback: "Mèo đi mượt.",
  });
  expect(done.status).toBe(200);
  expect((await hand(student, id, 3)).body.data.id).not.toBe(latest.body.data.id);
  const mine = await send(student, `GET /me/scratch-submissions?activity=${slug}`);
  const history = projectListResponseSchema.parse(mine.body);
  expect(history.data.map((s) => s.status)).toEqual(["SUBMITTED", "REVIEWED"]);
  expect(history.data[1]?.review).toMatchObject({
    score: 80,
    points: [60, 20],
    feedback: "Mèo đi mượt.",
    reviewer: "Người 1",
  });
  const stranger = await signUp();
  expect((await send(stranger, "GET /me/scratch-submissions")).body.data).toEqual([]);
});

test("chấm điểm: đúng quyền, đúng bản, đúng thang điểm, có nhật ký", async () => {
  const student = await signUp();
  const { id } = await published("Chấm điểm");
  const { id: project, submittedAt: old } = (await hand(student, id, 5)).body.data;
  expect((await open(student, project)).status).toBe(403);
  expect((await open(other, project)).status).toBe(404);
  const early = { submittedAt: old, points: [1, 1], feedback: "" };
  expect((await review(other, project, early)).status).toBe(404);

  await new Promise((r) => setTimeout(r, 5));
  await hand(student, id, 6);
  const stale = await review(teacher, project, early);
  expect(stale.body.error.code).toBe("SUBMISSION_CHANGED");

  const shown = gradingDetailResponseSchema.parse((await open(teacher, project)).body).data;
  const { submittedAt } = shown;
  expect(shown).toMatchObject({ projectUrl: "https://scratch.mit.edu/projects/6" });
  for (const points of [[61, 0], [1], [1, 1, 1], [-1, 0]]) {
    const reply = await review(teacher, project, { submittedAt, points, feedback: "" });
    expect(reply.status, String(points)).toBe(422);
  }
  await review(teacher, project, { submittedAt, points: [10, 10], feedback: "" });
  const xp = async () => (await send(student, "GET /me/achievements")).body.data.total;
  expect(await xp()).toBe(0);
  const fixed = await review(editor, project, { submittedAt, points: [60, 40], feedback: "Tốt" });
  expect(fixed.body.data.review).toMatchObject({ score: 100, reviewer: "Người 3" });
  const logs = await api.db
    .select()
    .from(schema.auditLogs)
    .where(eq(schema.auditLogs.resourceId, project));
  expect(logs.map((l) => (l.afterJson as { score: number }).score)).toEqual([20, 100]);
  // Đạt thì được điểm một lần; chấm lại không cộng thêm và không thu về.
  expect(await xp()).toBe(XP.scratch.basic);
  await review(editor, project, { submittedAt, points: [0, 10], feedback: "" });
  expect(await xp()).toBe(XP.scratch.basic);
});

test("dự án được chấm theo tiêu chí lúc nộp, dù bài đã đổi hoặc đã cất", async () => {
  const student = await signUp();
  const { id, slug } = await published("Đổi tiêu chí");
  const { id: project, submittedAt } = (await hand(student, id, 7)).body.data;
  const changed = full("Đổi tiêu chí", { criteria: [{ text: "Chỉ một", points: 100 }] });
  await send(teacher, `PUT ${ACTIVITIES}/${id}`, changed);
  await move(teacher, id, "submit");
  await move(editor, id, "publish");
  await move(teacher, id, "archive");
  expect((await hand(student, id, 8)).status).toBe(404);
  expect((await open(teacher, project)).body.data.criteria).toHaveLength(2);
  const reply = await review(teacher, project, { submittedAt, points: [50, 0], feedback: "" });
  expect(reply.status).toBe(200);
  const mine = await send(student, `GET /me/scratch-submissions?activity=${slug}`);
  expect(mine.body.data[0].review.score).toBe(50);
});

test("số việc đang chờ: mỗi người chỉ đếm phần mình được làm, học sinh không xem được", async () => {
  const desk = async (token: string) =>
    deskResponseSchema.parse((await send(token, "GET /teacher/desk")).body).data;
  const before = { teacher: await desk(teacher), editor: await desk(editor) };
  const student = await signUp();
  const { id } = await published("Đếm việc");
  await hand(student, id, 21);
  await send(teacher, `POST /teacher/courses`, { title: "Nháp", educationLevel: "thcs" });
  const draft = await send(teacher, `POST ${ACTIVITIES}`, { title: "Chờ", difficulty: "basic" });
  await send(teacher, `PUT ${ACTIVITIES}/${draft.body.data.id}`, full("Chờ"));
  await move(teacher, draft.body.data.id, "submit");

  expect(await desk(teacher)).toEqual({
    ...before.teacher,
    grading: before.teacher.grading + 1,
  });
  expect((await desk(teacher)).scratch).toBe(0);
  expect(await desk(editor)).toEqual({
    ...before.editor,
    grading: before.editor.grading + 1,
    scratch: before.editor.scratch + 1,
  });
  expect((await desk(other)).grading).toBe(0);
  expect((await send(student, "GET /teacher/desk")).status).toBe(403);
});

test("hàng chấm xếp theo giờ nộp và dẫn sang bài kế tiếp", async () => {
  const { id } = await published("Hàng chấm");
  const projects: string[] = [];
  for (const project of [11, 12, 13]) {
    projects.push((await hand(await signUp(), id, project)).body.data.id);
    await new Promise((r) => setTimeout(r, 5));
  }
  const route = `GET /teacher/scratch/submissions?activity=${id}`;
  const list = gradingListResponseSchema.parse((await send(teacher, route)).body);
  expect(list.data.map((s) => s.id)).toEqual(projects);
  expect((await send(other, route)).body.meta.total).toBe(0);
  const mine = await send(teacher, `GET ${ACTIVITIES}/${id}`);
  expect(mine.body.data.waitingCount).toBe(3);

  const nextOf = async (from: string) => (await open(teacher, from)).body.data.nextId;
  expect(await nextOf(projects[0] as string)).toBe(projects[1]);
  expect(await nextOf(projects[1] as string)).toBe(projects[2]);
  const { submittedAt } = (await open(teacher, projects[1] as string)).body.data;
  await review(teacher, projects[1] as string, { submittedAt, points: [1, 1], feedback: "" });
  expect(await nextOf(projects[0] as string)).toBe(projects[2]);
  expect((await send(teacher, `${route}&status=REVIEWED`)).body.data).toMatchObject([{ score: 2 }]);
});

test("nộp quá nhanh thì bị chặn", async () => {
  const student = await signUp();
  const { id } = await published("Nộp nhanh");
  const statuses: number[] = [];
  for (let i = 1; i <= 7; i++) statuses.push((await hand(student, id, i)).status);
  expect(statuses).toEqual([201, 201, 201, 201, 201, 201, 429]);
});
