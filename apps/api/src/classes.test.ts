import {
  classReportResponseSchema,
  questionReportResponseSchema,
  slipsResponseSchema,
  type Answers,
  assignmentListResponseSchema,
  assignmentResponseSchema,
  attemptResponseSchema,
  classMasteryResponseSchema,
  classroomResponseSchema,
  examLobbyResponseSchema,
  masteryResponseSchema,
  myClassroomsResponseSchema,
  notificationsResponseSchema,
  type Question,
  quizResponseSchema,
  type RoleCode,
  similarityResponseSchema,
  type SaveAssignmentBody,
  type SaveExamBody,
  studentWorkResponseSchema,
  submissionResponseSchema,
  teacherAssignmentResponseSchema,
  teacherAttemptResponseSchema,
  teacherClassroomResponseSchema,
  teacherExamResponseSchema,
} from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { byName } from "./classes/shared.ts";
import { startTestApi, type TestApi } from "./testing.ts";

interface Person {
  id: string;
  token: string;
  email: string;
}
let api: TestApi;
let teacher: Person;
let other: Person;
let editor: Person;
let khoi: Person;
let lan: Person;
let stranger: Person;
let problemId: string;
let activityId: string;
let n = 0;

async function signUp(displayName: string, role?: RoleCode): Promise<Person> {
  const email = `lop${++n}@example.test`;
  const reply = await api.call("POST /auth/register", {
    body: { email, password: "mat-khau-thu-1", displayName, educationLevel: "thcs" },
  });
  const { accessToken: token, user } = reply.body.data;
  if (role) {
    const [row] = await api.db.select().from(schema.roles).where(eq(schema.roles.code, role));
    if (!row) throw new Error(`Thiếu vai trò ${role}`);
    await api.db.insert(schema.userRoles).values({ userId: user.id, roleId: row.id });
  }
  return { id: user.id, token, email };
}
const send = (who: Person, route: string, body?: unknown) =>
  api.call(route, { token: who.token, body });
/** Gọi và đòi thành công, trả về data. */
async function done(who: Person, route: string, body?: unknown) {
  const reply = await send(who, route, body);
  expect([route, reply.status, reply.body.error]).toEqual([
    route,
    expect.toSatisfy((s: number) => s < 300),
    undefined,
  ]);
  return reply.body;
}
async function refused(who: Person, route: string, body?: unknown) {
  const reply = await send(who, route, body);
  return [reply.status, reply.body.error?.code];
}

async function newProblem(slug: string) {
  const content = {
    title: `Bài ${slug}`,
    difficulty: "basic",
    languages: ["cpp17", "python3"],
    timeLimitMs: 1000,
    memoryLimitMb: 256,
    allowCustomRun: true,
    statementJson: { story: "a", input: "a", output: "a", constraints: "", samples: [], hint: "" },
    testGroupsJson: [{ name: "Nhóm 1", points: 100, tests: [{ input: "1", output: "TEST-AN" }] }],
  };
  const { problems, problemVersions } = schema;
  const [row] = await api.db
    .insert(problems)
    .values({ ...content, slug, createdBy: editor.id })
    .returning();
  const [version] = await api.db
    .insert(problemVersions)
    .values({
      ...content,
      problemId: row?.id ?? "",
      version: 1,
      searchText: slug,
      publishedBy: editor.id,
    })
    .returning();
  await api.db
    .update(problems)
    .set({ publishedVersionId: version?.id })
    .where(eq(problems.id, row?.id ?? ""));
  return row?.id ?? "";
}

beforeAll(async () => {
  api = await startTestApi();
  teacher = await signUp("Cô An", "teacher");
  other = await signUp("Thầy Bình", "teacher");
  editor = await signUp("Biên tập", "content_editor");
  khoi = await signUp("Khôi");
  lan = await signUp("Lan");
  stranger = await signUp("Người lạ");
  problemId = await newProblem("tong");
  const { scratchActivities, scratchActivityVersions } = schema;
  const content = {
    title: "Mèo hứng táo",
    difficulty: "basic",
    contentJson: {
      goal: "Hứng táo",
      steps: ["Thêm mèo"],
      starterUrl: null,
      resources: [],
      criteria: [{ text: "Mèo đi được", points: 100 }],
    },
  };
  const [activity] = await api.db
    .insert(scratchActivities)
    .values({ ...content, slug: "meo", createdBy: other.id })
    .returning();
  activityId = activity?.id ?? "";
  const [version] = await api.db
    .insert(scratchActivityVersions)
    .values({ ...content, activityId, version: 1, searchText: "meo", publishedBy: editor.id })
    .returning();
  await api.db
    .update(scratchActivities)
    .set({ publishedVersionId: version?.id })
    .where(eq(scratchActivities.id, activityId));
});
afterAll(() => api.stop());
beforeEach(() => {
  api.counts.clear();
  api.judge.queued = [];
});

async function newClass(...students: Person[]) {
  const reply = await done(teacher, "POST /teacher/classrooms", { name: "Tin 8A" });
  const { id, joinCode } = teacherClassroomResponseSchema.parse(reply).data;
  for (const s of students) await done(s, "POST /classrooms/join", { joinCode });
  return { id, joinCode };
}
const HOUR = 3_600_000;
const inHours = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString();

const mine = async (who: Person, id: string) =>
  assignmentResponseSchema.parse(await done(who, `GET /assignments/${id}`)).data;
const track = async (id: string) =>
  teacherAssignmentResponseSchema.parse(await done(teacher, `GET /teacher/assignments/${id}`)).data;
const notices = async (who: Person) =>
  notificationsResponseSchema.parse(await done(who, "GET /me/notifications"));

async function assign(
  classId: string,
  items: SaveAssignmentBody["items"],
  change: Partial<SaveAssignmentBody> = {},
) {
  const created = await done(teacher, `POST /teacher/classrooms/${classId}/assignments`, {
    title: "Tuần 1",
  });
  const { id } = teacherAssignmentResponseSchema.parse(created).data;
  await done(teacher, `PUT /teacher/assignments/${id}`, {
    title: "Tuần 1",
    instructions: "Làm cẩn thận.",
    opensAt: null,
    dueAt: inHours(24),
    latePolicy: "accept",
    maxAttempts: null,
    scoringPolicy: "best",
    items,
    ...change,
  } satisfies SaveAssignmentBody);
  await done(teacher, `POST /teacher/assignments/${id}/transition`, { action: "publish" });
  const { items: saved } = await track(id);
  return { id, items: saved.map((i) => i.id) };
}
const codeItem = () => ({ type: "problem" as const, refId: problemId, prompt: "", points: 10 });
const textItem = { type: "text" as const, refId: null, prompt: "Giải thích vòng lặp", points: 5 };
const setDue = (id: string, dueAt: Date) =>
  api.db.update(schema.assignments).set({ dueAt }).where(eq(schema.assignments.id, id));

const code = (context: object = {}) => ({
  languageCode: "cpp17",
  sourceCode: "int main(){}",
  clientRequestId: crypto.randomUUID(),
  ...context,
});
/** Thay máy chấm: ghi thẳng kết quả vào bài nộp. */
const judge = (id: string, score: number, verdict = score === 100 ? "ACCEPTED" : "WRONG_ANSWER") =>
  api.db
    .update(schema.submissions)
    .set({ status: "FINAL", score, verdict, judgedAt: new Date() })
    .where(eq(schema.submissions.id, id));
async function solve(who: Person, score: number, context: object) {
  const reply = await done(who, `POST /problems/${problemId}/submissions`, code(context));
  const { id } = submissionResponseSchema.parse(reply).data;
  await judge(id, score);
  return id;
}

// ---- Lớp học ----

test("vào lớp bằng mã: gõ thường và có dấu cách vẫn nhận, mã sai thì báo, vào lại không nhân đôi", async () => {
  const { id, joinCode } = await newClass();
  const typed = `${joinCode.slice(0, 4)} ${joinCode.slice(4)}`.toLowerCase();
  expect((await done(khoi, "POST /classrooms/join", { joinCode: typed })).data.id).toBe(id);
  await done(khoi, "POST /classrooms/join", { joinCode });
  const seen = teacherClassroomResponseSchema.parse(
    await done(teacher, `GET /teacher/classrooms/${id}`),
  ).data;
  expect(seen.members).toEqual([{ id: khoi.id, displayName: "Khôi", username: null }]);
  expect(JSON.stringify(seen)).not.toContain("@example.test");

  expect(await refused(lan, "POST /classrooms/join", { joinCode: "AAAAAAAA" })).toEqual([
    404,
    "CODE_NOT_FOUND",
  ]);
  expect(await refused(teacher, "POST /classrooms/join", { joinCode })).toEqual([409, "OWN_CLASS"]);
});

test("dò mã lớp bị chặn sau 10 lần", async () => {
  for (let i = 0; i < 10; i++) {
    await send(stranger, "POST /classrooms/join", { joinCode: "AAAAAAAA" });
  }
  const { joinCode } = await newClass();
  expect(await refused(stranger, "POST /classrooms/join", { joinCode })).toEqual([
    429,
    "RATE_LIMITED",
  ]);
});

test("đổi mã thì mã cũ hết dùng, học sinh bị đưa ra không tự vào lại được", async () => {
  const { id, joinCode } = await newClass(khoi);
  const changed = (await done(teacher, `POST /teacher/classrooms/${id}/join-code`)).data;
  expect(changed.joinCode).not.toBe(joinCode);
  expect(await refused(lan, "POST /classrooms/join", { joinCode })).toEqual([
    404,
    "CODE_NOT_FOUND",
  ]);

  await done(teacher, `DELETE /teacher/classrooms/${id}/members/${khoi.id}`);
  expect(await refused(khoi, `GET /classrooms/${id}`)).toEqual([404, "NOT_FOUND"]);
  const again = { joinCode: changed.joinCode };
  expect(await refused(khoi, "POST /classrooms/join", again)).toEqual([403, "REMOVED_FROM_CLASS"]);

  await done(teacher, `POST /teacher/classrooms/${id}/members`, { email: khoi.email });
  expect((await send(khoi, `GET /classrooms/${id}`)).status).toBe(200);
  expect((await notices(khoi)).data[0]?.link).toBe(`/lop/${id}`);
  expect(
    await refused(teacher, `POST /teacher/classrooms/${id}/members`, { email: "ai@example.test" }),
  ).toEqual([422, "VALIDATION_ERROR"]);
});

test("link học chỉ hiện cho thành viên; người ngoài, giáo viên khác và người duyệt đều nhận 404", async () => {
  const { id } = await newClass(khoi);
  const meetingUrl = "https://meet.google.com/abc-defg-hij";
  const body = { title: "Buổi 1", startsAt: inHours(1), endsAt: inHours(2), meetingUrl };
  const added = await done(teacher, `POST /teacher/classrooms/${id}/schedules`, body);
  expect(added.data.schedules[0]).toMatchObject({ meetingProvider: "meet", meetingUrl });

  const room = classroomResponseSchema.parse(await done(khoi, `GET /classrooms/${id}`)).data;
  expect(room.schedules[0]?.meetingUrl).toBe(meetingUrl);
  const list = myClassroomsResponseSchema.parse(await done(khoi, "GET /me/classrooms")).data;
  expect(list.find((c) => c.id === id)?.nextSession?.title).toBe("Buổi 1");
  expect((await notices(khoi)).data[0]?.title).toBe("Buổi học mới: Buổi 1");

  for (const who of [stranger, other, editor]) {
    expect(await refused(who, `GET /classrooms/${id}`)).toEqual([404, "NOT_FOUND"]);
    const reply = await send(who, "GET /me/classrooms");
    expect(JSON.stringify(reply.body)).not.toContain("meet.google.com");
  }
  expect(await refused(other, `GET /teacher/classrooms/${id}`)).toEqual([404, "NOT_FOUND"]);
  expect(await refused(editor, `GET /teacher/classrooms/${id}`)).toEqual([403, "FORBIDDEN"]);

  const scheduleId = added.data.schedules[0].id as string;
  for (const who of [other]) {
    expect(await refused(who, `PUT /teacher/schedules/${scheduleId}`, body)).toEqual([
      404,
      "NOT_FOUND",
    ]);
    expect(await refused(who, `DELETE /teacher/schedules/${scheduleId}`)).toEqual([
      404,
      "NOT_FOUND",
    ]);
  }
  await done(teacher, `DELETE /teacher/schedules/${scheduleId}`);
  expect((await notices(khoi)).data[0]?.title).toBe("Nghỉ buổi: Buổi 1");
});

test("lịch học: giờ kết thúc trước giờ bắt đầu hoặc link không an toàn thì bị từ chối", async () => {
  const { id } = await newClass();
  const route = `POST /teacher/classrooms/${id}/schedules`;
  const base = { title: "Buổi 1", startsAt: inHours(2), endsAt: inHours(3), meetingUrl: "" };
  expect((await send(teacher, route, { ...base, endsAt: inHours(1) })).status).toBe(422);
  for (const meetingUrl of ["http://zoom.us/j/1", "javascript:alert(1)"]) {
    expect((await send(teacher, route, { ...base, meetingUrl })).status).toBe(422);
  }
  const saved = await done(teacher, route, { ...base, meetingUrl: "https://us02.zoom.us/j/1" });
  expect(saved.data.schedules[0].meetingProvider).toBe("zoom");
});

test("lịch hằng tuần: tạo nhiều buổi, báo một lần, huỷ một buổi hoặc cả phần còn lại", async () => {
  const { id } = await newClass(khoi);
  const body = { title: "Tối thứ Hai", startsAt: inHours(2), endsAt: inHours(3), meetingUrl: "" };
  const route = `POST /teacher/classrooms/${id}/schedules`;
  expect((await send(teacher, route, { ...body, weeks: 41 })).status).toBe(422);
  const before = (await notices(khoi)).meta.unread;
  const { schedules } = (await done(teacher, route, { ...body, weeks: 4 })).data;
  expect(schedules).toHaveLength(4);
  expect(schedules.every((s: { weekly: boolean }) => s.weekly)).toBe(true);
  expect(Date.parse(schedules[3].startsAt) - Date.parse(schedules[0].startsAt)).toBe(
    21 * 86_400_000,
  );
  expect((await notices(khoi)).meta.unread).toBe(before + 1);

  const cancelled = (data: { schedules: { cancelled: boolean }[] }) =>
    data.schedules.map((s) => s.cancelled);
  const one = await done(teacher, `DELETE /teacher/schedules/${schedules[0].id}`);
  expect(cancelled(one.data)).toEqual([true, false, false, false]);
  const rest = await done(teacher, `DELETE /teacher/schedules/${schedules[2].id}?scope=following`);
  expect(cancelled(rest.data)).toEqual([true, false, true, true]);
  expect((await notices(khoi)).meta.unread).toBe(before + 3);
});

test("điểm danh: đúng giờ mới được, chỉ giáo viên của lớp, mỗi em chỉ thấy phần mình", async () => {
  const { id } = await newClass(khoi, lan);
  const add = async (startsAt: string, endsAt: string) =>
    (
      await done(teacher, `POST /teacher/classrooms/${id}/schedules`, {
        title: "Buổi 1",
        startsAt,
        endsAt,
        meetingUrl: "",
      })
    ).data.schedules;
  const past = (await add(inHours(-2), inHours(-1)))[0].id as string;
  const later = (await add(inHours(5), inHours(6)))[1].id as string;
  const marks = [
    { userId: khoi.id, status: "late" },
    { userId: lan.id, status: "absent" },
  ];
  const route = `PUT /teacher/schedules/${past}/attendance`;
  expect(await refused(khoi, route, { marks })).toEqual([403, "FORBIDDEN"]);
  expect(await refused(other, route, { marks })).toEqual([404, "NOT_FOUND"]);
  expect(await refused(other, `GET /teacher/schedules/${past}/attendance`)).toEqual([
    404,
    "NOT_FOUND",
  ]);
  expect(await refused(teacher, `PUT /teacher/schedules/${later}/attendance`, { marks })).toEqual([
    409,
    "TOO_EARLY",
  ]);
  const outsider = { marks: [{ userId: stranger.id, status: "present" }] };
  expect(await refused(teacher, route, outsider)).toEqual([422, "VALIDATION_ERROR"]);

  const saved = await done(teacher, route, { marks });
  expect(saved.data.schedules[0]).toMatchObject({ marked: 2, attended: 1 });
  // Sửa lại một em thì em kia giữ nguyên.
  await done(teacher, route, { marks: [{ userId: lan.id, status: "excused" }] });
  const sheet = await done(teacher, `GET /teacher/schedules/${past}/attendance`);
  const status = Object.fromEntries(
    sheet.data.students.map((s: { id: string; status: string }) => [s.id, s.status]),
  );
  expect(status).toEqual({ [khoi.id]: "late", [lan.id]: "excused" });

  const mine = await done(khoi, `GET /classrooms/${id}`);
  expect(mine.data.schedules.map((s: { attendance: unknown }) => s.attendance)).toEqual([
    "late",
    null,
  ]);
  expect(JSON.stringify(mine.data)).not.toContain("excused");
  const report = await done(teacher, `GET /teacher/classrooms/${id}/report`);
  const row = (who: Person) => report.data.students.find((s: { id: string }) => s.id === who.id);
  expect(row(khoi)).toMatchObject({ sessions: 1, attended: 1, absent: 0 });
  expect(row(lan)).toMatchObject({ sessions: 1, attended: 0, absent: 0 });
  expect((await done(khoi, "GET /me/data")).data.attendance).toMatchObject([{ status: "late" }]);
});

// ---- Bài giao ----

test("giao bài: bản nháp chưa ai thấy, giao rồi thì cả lớp nhận thông báo và người ngoài không mở được", async () => {
  const { id: classId } = await newClass(khoi);
  const created = await done(teacher, `POST /teacher/classrooms/${classId}/assignments`, {
    title: "Nháp",
  });
  const draft = created.data.id as string;
  expect(await refused(khoi, `GET /assignments/${draft}`)).toEqual([404, "NOT_FOUND"]);
  expect(
    await refused(teacher, `POST /teacher/assignments/${draft}/transition`, { action: "publish" }),
  ).toEqual([409, "NOT_READY"]);

  const { id } = await assign(classId, [codeItem(), textItem]);
  expect((await notices(khoi)).data[0]).toMatchObject({
    title: "Bài mới: Tuần 1",
    link: `/bai-giao/${id}`,
    read: false,
  });
  const seen = await mine(khoi, id);
  expect(seen.items.map((i) => [i.type, i.title, i.slug, i.work.state])).toEqual([
    ["problem", "Bài tong", "tong", "none"],
    ["text", "Giải thích vòng lặp", null, "none"],
  ]);
  const all = assignmentListResponseSchema.parse(await done(khoi, "GET /me/assignments")).data;
  expect(all.find((a) => a.id === id)).toMatchObject({ doneCount: 0, itemCount: 2, points: 15 });
  expect(await refused(stranger, `GET /assignments/${id}`)).toEqual([404, "NOT_FOUND"]);
  expect(await refused(other, `GET /teacher/assignments/${id}`)).toEqual([404, "NOT_FOUND"]);
});

test("bài code: điểm quy về điểm của mục, lấy lần cao nhất hoặc lần cuối theo cấu hình", async () => {
  const { id: classId } = await newClass(khoi);
  for (const [scoringPolicy, expected] of [
    ["best", 8],
    ["last", 5],
  ] as const) {
    const { id, items } = await assign(classId, [codeItem()], { scoringPolicy });
    const context = { assignmentItemId: items[0] };
    await solve(khoi, 80, context);
    await solve(khoi, 50, context);
    // Máy chấm trục trặc không phải lỗi của học sinh nên không tính là một lần nộp.
    const broken = await solve(khoi, 0, context);
    await judge(broken, 0, "SYSTEM_ERROR");
    const cell = (await track(id)).cells[0];
    expect(cell).toMatchObject({ state: "done", score: expected, attempts: 2, late: false });
    expect((await mine(khoi, id)).score).toBe(expected);
  }
});

test("bài luyện tập tự do không lọt vào bảng theo dõi của giáo viên", async () => {
  const { id: classId } = await newClass(khoi);
  const { id } = await assign(classId, [codeItem()]);
  await solve(khoi, 100, {});
  expect((await track(id)).cells[0]).toMatchObject({ state: "none", attempts: 0 });
});

test("hạn nộp và số lần nộp do máy chủ xét", async () => {
  const { id: classId } = await newClass(khoi);
  const late = await assign(classId, [textItem]);
  await setDue(late.id, new Date(Date.now() - HOUR));
  const answer = (item = "", content = "for lặp có đếm") =>
    [`POST /assignment-items/${item}/submissions`, { content }] as const;
  await done(khoi, ...answer(late.items[0]));
  expect((await track(late.id)).cells[0]).toMatchObject({ state: "waiting", late: true });

  const strict = await assign(classId, [textItem, codeItem()], { latePolicy: "block" });
  await setDue(strict.id, new Date(Date.now() - HOUR));
  expect(await refused(khoi, ...answer(strict.items[0]))).toEqual([409, "ASSIGNMENT_CLOSED"]);
  const context = { assignmentItemId: strict.items[1] };
  expect(await refused(khoi, `POST /problems/${problemId}/submissions`, code(context))).toEqual([
    409,
    "ASSIGNMENT_CLOSED",
  ]);
  expect((await mine(khoi, strict.id)).open).toBe(false);

  const once = await assign(classId, [textItem, codeItem()], { maxAttempts: 1 });
  await done(khoi, ...answer(once.items[0]));
  expect(await refused(khoi, ...answer(once.items[0]))).toEqual([409, "NO_ATTEMPTS_LEFT"]);
  const only = { assignmentItemId: once.items[1] };
  const replies = await Promise.all(
    [1, 2, 3].map(() => send(khoi, `POST /problems/${problemId}/submissions`, code(only))),
  );
  expect(replies.map((r) => r.status).sort()).toEqual([202, 409, 409]);

  const soon = await assign(classId, [textItem], { opensAt: inHours(1) });
  expect((await mine(khoi, soon.id)).items).toEqual([]);
  expect(await refused(khoi, ...answer(soon.items[0]))).toEqual([404, "NOT_FOUND"]);
  expect(await refused(stranger, ...answer(late.items[0]))).toEqual([404, "NOT_FOUND"]);
});

test("mục nộp liên kết chỉ nhận https", async () => {
  const { id: classId } = await newClass(khoi);
  const { items } = await assign(classId, [{ ...textItem, type: "url" }]);
  const route = `POST /assignment-items/${items[0]}/submissions`;
  expect((await send(khoi, route, { content: "javascript:alert(1)" })).status).toBe(422);
  await done(khoi, route, { content: "https://example.test/bai" });
});

test("giáo viên chấm tay: điểm và lời phê tới học sinh, có nhật ký; nộp lại thì chờ chấm tiếp", async () => {
  const { id: classId } = await newClass(khoi, lan);
  const { id, items } = await assign(classId, [textItem, codeItem()]);
  const [textId = "", codeId = ""] = items;
  await done(khoi, `POST /assignment-items/${textId}/submissions`, { content: "Bài viết 1" });
  const work = studentWorkResponseSchema.parse(
    await done(teacher, `GET /teacher/assignment-items/${textId}/work/${khoi.id}`),
  ).data;
  expect(work.entries[0]?.content).toBe("Bài viết 1");

  const route = `PUT /teacher/assignment-items/${textId}/grades/${khoi.id}`;
  const grade = { score: 4.5, feedback: "Rõ ràng." };
  expect(await refused(other, route, grade)).toEqual([404, "NOT_FOUND"]);
  expect((await send(teacher, route, { ...grade, score: 6 })).status).toBe(422);
  expect((await send(teacher, route, { ...grade, score: null })).status).toBe(422);
  await done(teacher, route, grade);
  const seen = (await mine(khoi, id)).items[0];
  expect(seen).toMatchObject({
    work: { state: "done", score: 4.5 },
    feedback: "Rõ ràng.",
    grader: "Cô An",
  });
  expect((await notices(khoi)).data[0]?.link).toBe(`/bai-giao/${id}`);
  const logs = await api.db
    .select()
    .from(schema.auditLogs)
    .where(eq(schema.auditLogs.resourceId, textId));
  expect(logs).toHaveLength(1);

  await done(khoi, `POST /assignment-items/${textId}/submissions`, { content: "Bài viết 2" });
  expect((await mine(khoi, id)).items[0]?.work).toMatchObject({ state: "waiting", score: 4.5 });

  // Điểm sửa tay thay điểm máy chấm, bỏ đi thì quay về điểm máy.
  await solve(khoi, 60, { assignmentItemId: codeId });
  const onCode = `PUT /teacher/assignment-items/${codeId}/grades/${khoi.id}`;
  await done(teacher, onCode, { score: 9, feedback: "" });
  expect((await mine(khoi, id)).items[1]?.work.score).toBe(9);
  await done(teacher, onCode, { score: null, feedback: "Dùng điểm máy." });
  expect((await mine(khoi, id)).items[1]?.work.score).toBe(6);

  const room = teacherClassroomResponseSchema.parse(
    await done(teacher, `GET /teacher/classrooms/${classId}`),
  ).data;
  expect(room.cells).toEqual([
    { assignmentId: id, userId: khoi.id, done: 2, waiting: 1, score: 10.5, late: false },
    { assignmentId: id, userId: lan.id, done: 0, waiting: 0, score: null, late: false },
  ]);
});

test("mục đã có học sinh làm thì không bỏ được, mục chưa ai làm thì bỏ được", async () => {
  const { id: classId } = await newClass(khoi);
  const { id, items } = await assign(classId, [textItem, codeItem()]);
  await done(khoi, `POST /assignment-items/${items[0]}/submissions`, { content: "Xong" });
  const now = await track(id);
  const save = (keep: string[]) =>
    send(teacher, `PUT /teacher/assignments/${id}`, {
      ...now,
      items: now.items.filter((i) => keep.includes(i.id)),
    });
  expect((await save([items[1] ?? ""])).body.error.code).toBe("ITEM_IN_USE");
  expect((await save([items[0] ?? ""])).body.data.items).toHaveLength(1);
});

test("dự án Scratch trong bài giao do giáo viên của lớp chấm, không phải người ra đề", async () => {
  const { id: classId } = await newClass(khoi);
  const { id, items } = await assign(classId, [
    { type: "scratch", refId: activityId, prompt: "", points: 20 },
  ]);
  const route = `POST /scratch/activities/${activityId}/submissions`;
  const project = { projectUrl: "https://scratch.mit.edu/projects/123", note: "" };
  const free = (await done(khoi, route, project)).data;
  const sent = (await done(khoi, route, { ...project, assignmentItemId: items[0] })).data;
  expect(sent.id).not.toBe(free.id);
  const again = (await done(khoi, route, { ...project, assignmentItemId: items[0] })).data;
  expect(again.id).toBe(sent.id);

  const open = (who: Person, submission: string) =>
    send(who, `GET /teacher/scratch/submissions/${submission}`).then((r) => r.status);
  expect(await Promise.all([teacher, other, editor].map((w) => open(w, sent.id)))).toEqual([
    200, 404, 404,
  ]);
  expect(await Promise.all([teacher, other, editor].map((w) => open(w, free.id)))).toEqual([
    404, 200, 200,
  ]);
  expect((await track(id)).cells[0]?.state).toBe("waiting");
  await done(teacher, `POST /teacher/scratch/submissions/${sent.id}/review`, {
    submittedAt: again.submittedAt,
    points: [70],
    feedback: "",
  });
  expect((await track(id)).cells[0]).toMatchObject({ state: "done", score: 14 });
  expect((await notices(khoi)).data[0]?.link).toBe(`/bai-giao/${id}`);
});

// ---- Trắc nghiệm ----

const Q = [1, 2, 3].map(() => crypto.randomUUID()) as [string, string, string];
const option = (id: string, correct: boolean) => ({ id, text: `Đáp án ${id}`, correct });
const questions: Question[] = [
  {
    id: Q[0],
    type: "single",
    prompt: "Vòng lặp nào có đếm?",
    code: "",
    options: [option("a", true), option("b", false)],
    accepted: [],
    points: 2,
    explanation: "LOI-GIAI",
  },
  {
    id: Q[1],
    type: "multiple",
    prompt: "Kiểu số nguyên?",
    code: "",
    options: [option("a", true), option("b", true), option("c", false)],
    accepted: [],
    points: 3,
    explanation: "",
  },
  {
    id: Q[2],
    type: "short",
    prompt: "In ra gì?",
    code: 'cout << "Xin chào";',
    options: [],
    accepted: ["DAP-AN Đúng"],
    points: 5,
    explanation: "",
  },
];
const right: Answers = { [Q[0]]: ["a"], [Q[1]]: ["b", "a"], [Q[2]]: ["  dap-an   đúng "] };

async function newQuiz(change: object = {}) {
  const { data } = await done(teacher, "POST /teacher/quizzes", { title: "Vòng lặp" });
  await done(teacher, `PUT /teacher/quizzes/${data.id}`, {
    title: "Vòng lặp",
    subject: "informatics",
    grade: null,
    durationMinutes: null,
    reveal: "submit",
    questions,
    ...change,
  });
  return data.id as string;
}
const quizItem = (refId: string) => ({ type: "quiz" as const, refId, prompt: "", points: 10 });
const begin = async (who: Person, item = "") =>
  (await done(who, `POST /assignment-items/${item}/attempts`)).data.id as string;
const attempt = async (who: Person, id: string) =>
  attemptResponseSchema.parse(await done(who, `GET /attempts/${id}`)).data;

test("câu đúng/sai bốn ý: điểm theo số ý đúng, không lộ đáp án, câu trả lời lạ bị từ chối", async () => {
  const [q] = questions;
  const statements = {
    ...q,
    type: "statements",
    points: 1,
    options: [option("a", true), option("b", false), option("c", false), option("d", true)],
  };
  const { id: classId } = await newClass(khoi);
  const { items } = await assign(classId, [quizItem(await newQuiz({ questions: [statements] }))]);
  const three = { [Q[0]]: ["+a", "-b", "-c", "-d"] };
  const cases: [Answers, number][] = [
    [{ [Q[0]]: ["+a"] }, 0.1],
    [{ [Q[0]]: ["+a", "-b"] }, 0.25],
    [three, 0.5],
    [{ [Q[0]]: ["+a", "-b", "-c", "+d"] }, 1],
    [{}, 0],
  ];
  for (const [answers, score] of cases) {
    const id = await begin(khoi, items[0]);
    expect(JSON.stringify((await attempt(khoi, id)).questions)).not.toContain("correct");
    for (const odd of [["a"], ["+z"], ["+a", "-a"]]) {
      expect(
        await refused(khoi, `PUT /attempts/${id}/answers`, { answers: { [Q[0]]: odd } }),
      ).toEqual([422, "VALIDATION_ERROR"]);
    }
    const reply = await done(khoi, `POST /attempts/${id}/submit`, { answers });
    expect(attemptResponseSchema.parse(reply).data.result).toMatchObject({ score, total: 1 });
  }
});

test("trắc nghiệm: không lộ đáp án khi đang làm, lưu từng phần, nộp thì chấm đúng", async () => {
  const { id: classId } = await newClass(khoi);
  const { id, items } = await assign(classId, [quizItem(await newQuiz())]);
  const attemptId = await begin(khoi, items[0]);
  expect(await begin(khoi, items[0])).toBe(attemptId);

  const doing = await send(khoi, `GET /attempts/${attemptId}`);
  expect(JSON.stringify(doing.body)).not.toMatch(/correct|accepted|LOI-GIAI|DAP-AN/);
  expect(await refused(lan, `GET /attempts/${attemptId}`)).toEqual([404, "NOT_FOUND"]);
  expect(await refused(lan, `PUT /attempts/${attemptId}/answers`, { answers: {} })).toEqual([
    404,
    "NOT_FOUND",
  ]);

  const save = (answers: Answers) =>
    send(khoi, `PUT /attempts/${attemptId}/answers`, { answers }).then((r) => r.status);
  expect(await save({ [Q[0]]: ["b"] })).toBe(200);
  expect(await save({ [Q[1]]: ["a"] })).toBe(200);
  expect(await save({ [Q[0]]: ["khong-co"] })).toBe(422);
  expect(await save({ [Q[0]]: ["a", "b"] })).toBe(422);
  expect(await save({ [crypto.randomUUID()]: ["a"] })).toBe(422);
  // Tải lại trang vẫn còn cả hai câu đã lưu riêng.
  expect((await attempt(khoi, attemptId)).answers).toEqual({ [Q[0]]: ["b"], [Q[1]]: ["a"] });

  // Câu 1 sai, câu 2 thiếu một đáp án nên không được điểm, câu 3 đúng dù khác hoa thường.
  const submit = `POST /attempts/${attemptId}/submit`;
  const first = await done(khoi, submit, { answers: { [Q[2]]: right[Q[2]] } });
  expect(attemptResponseSchema.parse(first).data.result).toMatchObject({ score: 5, total: 10 });
  expect((await done(khoi, submit, { answers: right })).data.result.score).toBe(5);
  expect(await save(right)).toBe(409);

  const second = await begin(khoi, items[0]);
  await done(khoi, `POST /attempts/${second}/submit`, { answers: right });
  expect((await mine(khoi, id)).items[0]).toMatchObject({
    work: { state: "done", score: 10, attempts: 2 },
    attemptId: second,
  });
});

/** Vài byte đầu đúng kiểu PDF là đủ để nhận tệp. */
const PDF = new TextEncoder().encode("%PDF-1.4\nbai lam\n%%EOF");
const sendPage = async (who: Person) => {
  const reply = await api.call("POST /uploads?purpose=essay&name=bai-lam.pdf", {
    token: who.token,
    body: PDF,
  });
  expect(reply.status).toBe(201);
  return reply.body.data.id as string;
};

test("tự luận: nộp ảnh bài làm, giáo viên chấm từng ý, điểm cả bài tính lại và báo cho em", async () => {
  const rubric = [
    { id: "y1", text: "LOI-CHAM đặt ẩn", points: 1 },
    { id: "y2", text: "Giải đúng", points: 0.5 },
  ];
  const essay = { ...questions[2], type: "essay", accepted: [], points: 1.5, rubric };
  const { id: classId } = await newClass(khoi, lan);
  const quizId = await newQuiz({ questions: [questions[0], essay] });
  const { id, items } = await assign(classId, [quizItem(quizId)]);
  const attemptId = await begin(khoi, items[0]);
  const page = await sendPage(khoi);
  const theirs = await sendPage(lan);
  const put = (files: string[]) =>
    send(khoi, `PUT /attempts/${attemptId}/answers`, {
      answers: { [Q[2]]: ["Gọi x là số tuổi", ...files] },
    }).then((r) => r.status);
  expect(await put([theirs])).toBe(422);
  expect(await put(["khong-phai-ma"])).toBe(422);
  expect(await put([page])).toBe(200);
  const doing = await send(khoi, `GET /attempts/${attemptId}`);
  expect(JSON.stringify(doing.body)).not.toContain("LOI-CHAM");
  expect(doing.body.data.files[page]?.name).toBe("bai-lam.pdf");

  const grade = `PUT /teacher/attempts/${attemptId}/grades`;
  const body = { questionId: Q[2], marks: { y1: 1, y2: 0.25 }, comment: "Thiếu điều kiện" };
  expect(await refused(teacher, grade, body)).toEqual([409, "ATTEMPT_OPEN"]);
  await done(khoi, `POST /attempts/${attemptId}/submit`, { answers: { [Q[0]]: ["a"] } });
  const waiting = await attempt(khoi, attemptId);
  expect(waiting.result).toMatchObject({ score: questions[0]?.points, waiting: 1, grades: {} });
  expect((await mine(khoi, id)).items[0]?.work).toMatchObject({ state: "waiting", score: null });

  expect(await refused(khoi, grade, body)).toEqual([403, "FORBIDDEN"]);
  expect(await refused(other, grade, body)).toEqual([404, "NOT_FOUND"]);
  expect(await refused(teacher, grade, { ...body, marks: { y1: 2, y2: 0 } })).toEqual([
    422,
    "VALIDATION_ERROR",
  ]);
  expect(await refused(teacher, grade, { ...body, marks: { y1: 1 } })).toEqual([
    422,
    "VALIDATION_ERROR",
  ]);
  const second = await begin(lan, items[0]);
  await done(lan, `POST /attempts/${second}/submit`, { answers: { [Q[2]]: ["x = 3"] } });
  const seen = teacherAttemptResponseSchema.parse(await done(teacher, grade, body)).data;
  const total = (questions[0]?.points ?? 0) + 1.25;
  expect(seen.result).toMatchObject({ score: total, waiting: 0 });
  expect(seen.nextId).toBe(second);
  expect((await attempt(khoi, attemptId)).result?.grades[Q[2]]?.comment).toBe("Thiếu điều kiện");
  expect((await mine(khoi, id)).items[0]?.work.state).toBe("done");
  const bell = notificationsResponseSchema.parse(await done(khoi, "GET /me/notifications")).data;
  expect(bell.some((b) => b.link === `/lam-bai/${attemptId}`)).toBe(true);
});

test("câu đổi số: mỗi lượt một bộ số, chấm theo số của lượt đó", async () => {
  const varied = {
    ...questions[2],
    prompt: "Tính [[a]] + 1",
    code: "",
    accepted: ["[[a+1]]"],
    check: "value",
    vars: [{ name: "a", min: 1, max: 1000, step: 1 }],
  };
  const { id: classId } = await newClass(khoi);
  const { items } = await assign(classId, [quizItem(await newQuiz({ questions: [varied] }))]);
  const prompts = new Set<string>();
  for (let i = 0; i < 3; i++) {
    const id = await begin(khoi, items[0]);
    const prompt = (await attempt(khoi, id)).questions[0]?.prompt ?? "";
    prompts.add(prompt);
    const sum = Number(/\d+/.exec(prompt)?.[0]) + 1;
    const reply = await done(khoi, `POST /attempts/${id}/submit`, {
      answers: { [Q[2]]: [String(sum)] },
    });
    expect(reply.data.result.score).toBe(reply.data.result.total);
  }
  expect(prompts.size).toBeGreaterThan(1);
});

test("bản đồ kiến thức: em thấy theo chủ đề, giáo viên thấy em nào cần ôn, bài giấu điểm thì không lộ", async () => {
  const topic = "Phương trình bậc nhất một ẩn";
  const tagged = questions.map((q) => ({ ...q, topic }));
  const { id: classId } = await newClass(khoi, lan);
  await api.db
    .update(schema.classrooms)
    .set({ subject: "math", grade: 8 })
    .where(eq(schema.classrooms.id, classId));
  const quiz = (reveal: string) =>
    newQuiz({ questions: tagged, subject: "math", grade: 8, reveal });
  const hidden = await assign(classId, [quizItem(await quiz("never"))]);
  const first = await begin(khoi, hidden.items[0]);
  await done(khoi, `POST /attempts/${first}/submit`, { answers: right });
  const map = async (who: Person) =>
    masteryResponseSchema.parse(await done(who, "GET /me/mastery?subject=math&grade=8")).data;
  const own = async (who: Person) => (await map(who)).topics.find((t) => t.name === topic);
  expect(await own(khoi)).toMatchObject({ strand: "number", count: 0, state: "new" });

  const shown = await assign(classId, [quizItem(await quiz("submit"))]);
  const second = await begin(lan, shown.items[0]);
  await done(lan, `POST /attempts/${second}/submit`, { answers: { [Q[0]]: ["b"] } });
  expect(await own(lan)).toMatchObject({ count: 3, percent: 0, state: "weak" });

  const route = `GET /teacher/classrooms/${classId}/mastery`;
  const all = classMasteryResponseSchema.parse(await done(teacher, route)).data;
  expect(all.topics).toHaveLength(1);
  expect(all.topics[0]).toMatchObject({ name: topic, tried: 2, strong: 1, percent: 50 });
  expect(all.topics[0]?.weak.map((w) => w.id)).toEqual([lan.id]);
  expect(await refused(other, route)).toEqual([404, "NOT_FOUND"]);
});

test("công bố sau hạn: trước hạn học sinh không thấy điểm ở bất kỳ đâu, giáo viên thì thấy", async () => {
  const { id: classId } = await newClass(khoi);
  const { id, items } = await assign(classId, [quizItem(await newQuiz({ reveal: "closed" }))]);
  const attemptId = await begin(khoi, items[0]);
  const reply = await done(khoi, `POST /attempts/${attemptId}/submit`, { answers: right });
  expect(reply.data.result).toBeNull();
  expect((await mine(khoi, id)).items[0]?.work).toMatchObject({ state: "done", score: null });
  const list = assignmentListResponseSchema.parse(await done(khoi, "GET /me/assignments")).data;
  expect(list.find((a) => a.id === id)?.score).toBeNull();
  expect((await track(id)).cells[0]?.score).toBe(10);
  const seen = await done(teacher, `GET /teacher/attempts/${attemptId}`);
  expect(teacherAttemptResponseSchema.parse(seen).data.result?.score).toBe(10);
  expect(await refused(other, `GET /teacher/attempts/${attemptId}`)).toEqual([404, "NOT_FOUND"]);

  await setDue(id, new Date(Date.now() - HOUR));
  expect((await attempt(khoi, attemptId)).result?.score).toBe(10);
  expect((await mine(khoi, id)).items[0]?.work.score).toBe(10);
});

test("bộ câu hỏi: chỉ người soạn mở được, sửa đề không đụng lượt đang làm, đang giao thì không xoá được", async () => {
  const { id: classId } = await newClass(khoi);
  const quizId = await newQuiz();
  expect(await refused(other, `GET /teacher/quizzes/${quizId}`)).toEqual([404, "NOT_FOUND"]);
  const { items } = await assign(classId, [quizItem(quizId)]);
  const attemptId = await begin(khoi, items[0]);
  const quiz = quizResponseSchema.parse(await done(teacher, `GET /teacher/quizzes/${quizId}`)).data;
  expect(quiz.usedCount).toBe(1);
  await done(teacher, `PUT /teacher/quizzes/${quizId}`, { ...quiz, questions: [questions[0]] });
  expect((await attempt(khoi, attemptId)).questions).toHaveLength(3);
  expect(await refused(teacher, `DELETE /teacher/quizzes/${quizId}`)).toEqual([409, "QUIZ_IN_USE"]);
  const wrong = { ...questions[0], options: [option("a", true), option("b", true)] };
  const body = { ...quiz, questions: [wrong] };
  expect((await send(teacher, `PUT /teacher/quizzes/${quizId}`, body)).status).toBe(422);
  // Giáo viên khác không giao được bộ câu hỏi này.
  const theirs = await done(other, "POST /teacher/classrooms", { name: "Lớp khác" });
  const draft = await done(other, `POST /teacher/classrooms/${theirs.data.id}/assignments`, {
    title: "Mượn đề",
  });
  const stolen = { ...draft.data, items: [quizItem(quizId)] };
  expect(
    (await send(other, `PUT /teacher/assignments/${draft.data.id}`, stolen)).body.error.code,
  ).toBe("VALIDATION_ERROR");
});

// ---- Kỳ thi ----

async function newExam(classId: string, change: Partial<SaveExamBody> = {}) {
  const created = await done(teacher, `POST /teacher/classrooms/${classId}/exams`, {
    title: "Giữa kỳ",
  });
  const id = created.data.id as string;
  await done(teacher, `PUT /teacher/exams/${id}`, {
    title: "Giữa kỳ",
    instructions: "Không trao đổi.",
    startsAt: inHours(-1),
    endsAt: inHours(2),
    durationMinutes: 45,
    reveal: "closed",
    questions,
    problems: [{ id: problemId, points: 20 }],
    ...change,
  } satisfies SaveExamBody);
  await done(teacher, `POST /teacher/exams/${id}/transition`, { action: "publish" });
  return id;
}
const enter = async (who: Person, id: string) =>
  (await done(who, `POST /exams/${id}/attempts`)).data.id as string;
const setDeadline = (id: string, deadlineAt: Date) =>
  api.db.update(schema.attempts).set({ deadlineAt }).where(eq(schema.attempts.id, id));
const { exams } = schema;

test("vào thi: giờ do máy chủ tính, vào lại không được thêm giờ, ngoài cửa sổ thì không vào được", async () => {
  const { id: classId } = await newClass(khoi, lan);
  const id = await newExam(classId);
  const lobby = await send(khoi, `GET /exams/${id}`);
  expect(examLobbyResponseSchema.parse(lobby.body).data).toMatchObject({
    questionCount: 3,
    problemCount: 1,
    points: 30,
    attempt: null,
  });
  expect(JSON.stringify(lobby.body)).not.toContain("Vòng lặp nào có đếm?");
  expect(await refused(stranger, `GET /exams/${id}`)).toEqual([404, "NOT_FOUND"]);
  expect(await refused(stranger, `POST /exams/${id}/attempts`)).toEqual([404, "NOT_FOUND"]);

  const [first, second] = await Promise.all([enter(khoi, id), enter(khoi, id)]);
  expect(second).toBe(first);
  const { startedAt, deadlineAt } = await attempt(khoi, first);
  expect(Date.parse(deadlineAt ?? "") - Date.parse(startedAt)).toBe(45 * 60_000);
  expect(await enter(khoi, id)).toBe(first);
  expect((await attempt(khoi, first)).deadlineAt).toBe(deadlineAt);

  // Vào muộn thì chỉ còn tới giờ đóng.
  const short = new Date(Date.now() + 10 * 60_000);
  await api.db.update(exams).set({ endsAt: short }).where(eq(exams.id, id));
  expect((await attempt(lan, await enter(lan, id))).deadlineAt).toBe(short.toISOString());

  const future = await newExam(classId, { startsAt: inHours(1) });
  expect(await refused(khoi, `POST /exams/${future}/attempts`)).toEqual([409, "EXAM_NOT_OPEN"]);
  await api.db
    .update(exams)
    .set({ startsAt: new Date(Date.now() - 2 * HOUR), endsAt: new Date(Date.now() - HOUR) })
    .where(eq(exams.id, future));
  expect(await refused(khoi, `POST /exams/${future}/attempts`)).toEqual([409, "EXAM_CLOSED"]);
});

test("đề thi đảo cho từng em: chấm như cũ, giáo viên xem theo đề gốc, câu sai chỉ vào phần ôn sau giờ đóng", async () => {
  const { id: classId } = await newClass(khoi, lan);
  const more = Array.from({ length: 10 }, (_, i) => ({
    ...questions[0],
    id: crypto.randomUUID(),
    prompt: `Thêm ${i}`,
  })) as Question[];
  const list = [...(questions as Question[]), ...more];
  const id = await newExam(classId, { shuffle: true, questions: list, problems: [] });
  expect(examLobbyResponseSchema.parse(await done(khoi, `GET /exams/${id}`)).data.shuffle).toBe(
    true,
  );
  const ids = list.map((q) => q.id);
  const [one, two] = [await enter(khoi, id), await enter(lan, id)];
  const seenBy = async (who: Person, attemptId: string) =>
    (await attempt(who, attemptId)).questions.map((q) => q.id);
  const orders = [await seenBy(khoi, one), await seenBy(lan, two)];
  expect(orders.map((o) => [...o].sort())).toEqual([[...ids].sort(), [...ids].sort()]);
  expect(orders.some((o) => o.join() !== ids.join())).toBe(true);
  // Vào lại vẫn đúng thứ tự đó.
  expect(await seenBy(khoi, await enter(khoi, id))).toEqual(orders[0]);

  await done(khoi, `POST /attempts/${one}/submit`, { answers: right });
  const { data } = teacherAttemptResponseSchema.parse(
    await done(teacher, `GET /teacher/attempts/${one}`),
  );
  expect(data.result?.score).toBe(10);
  expect(data.result?.questions.map((q) => q.id)).toEqual(ids);
  expect(data.numbers?.[Q[0]]).toBe((orders[0]?.indexOf(Q[0]) ?? 0) + 1);

  const waiting = async () =>
    (await done(khoi, "GET /me/reviews?subject=informatics")).data.waiting as number;
  const before = await waiting();
  await api.db
    .update(exams)
    .set({ endsAt: new Date(Date.now() - HOUR) })
    .where(eq(exams.id, id));
  expect((await waiting()) - before).toBe(more.length);
});

test("hết giờ: trong thời gian bù thì còn nhận, quá thì từ chối và chốt bằng phần đã lưu", async () => {
  const { id: classId } = await newClass(khoi, lan);
  const id = await newExam(classId, { reveal: "submit" });
  const attemptId = await enter(khoi, id);
  const save = (answers: Answers) =>
    send(khoi, `PUT /attempts/${attemptId}/answers`, { answers }).then((r) => [
      r.status,
      r.body.error?.code,
    ]);
  await setDeadline(attemptId, new Date(Date.now() - 5000));
  expect(await save({ [Q[0]]: right[Q[0]] ?? [] })).toEqual([200, undefined]);

  const deadline = new Date(Date.now() - 60_000);
  await setDeadline(attemptId, deadline);
  expect(await save(right)).toEqual([409, "TIME_UP"]);
  const sent = code({ examAttemptId: attemptId });
  expect(await refused(khoi, `POST /problems/${problemId}/submissions`, sent)).toEqual([
    409,
    "TIME_UP",
  ]);
  const closed = await attempt(khoi, attemptId);
  expect(closed).toMatchObject({
    status: "SUBMITTED",
    submittedAt: deadline.toISOString(),
    result: { score: 2, total: 30 },
  });

  // Em kia bỏ dở: giáo viên mở bảng điểm là bài được chốt, không cần em vào lại.
  const left = await enter(lan, id);
  await setDeadline(left, deadline);
  const { rows } = teacherExamResponseSchema.parse(
    await done(teacher, `GET /teacher/exams/${id}`),
  ).data;
  expect(rows.map((r) => [r.student, r.status, r.score])).toEqual([
    ["Khôi", "SUBMITTED", 2],
    ["Lan", "SUBMITTED", 0],
  ]);
});

test("bài code trong kỳ thi: giấu kết quả tới lúc công bố, không dò được qua luyện tập", async () => {
  const { id: classId } = await newClass(khoi);
  const id = await newExam(classId);
  const attemptId = await enter(khoi, id);
  const practice = `POST /problems/${problemId}/submissions`;
  expect(await refused(khoi, practice, code())).toEqual([409, "IN_EXAM"]);
  expect(await refused(lan, practice, code({ examAttemptId: attemptId }))).toEqual([
    404,
    "NOT_FOUND",
  ]);
  const counted = async () => [
    await done(khoi, "GET /problems"),
    await done(khoi, "GET /me/problems"),
  ];
  const before = await counted();
  const submissionId = await solve(khoi, 50, { examAttemptId: attemptId });
  expect(await counted()).toEqual(before);
  const read = async () =>
    submissionResponseSchema.parse(await done(khoi, `GET /submissions/${submissionId}`)).data;
  expect(await read()).toMatchObject({ hidden: true, verdict: null, score: null, groups: [] });
  const history = await done(khoi, "GET /submissions?scope=mine");
  expect(history.data.some((s: { id: string }) => s.id === submissionId)).toBe(false);

  await done(khoi, `POST /attempts/${attemptId}/submit`, { answers: right });
  expect((await read()).hidden).toBe(true);
  expect((await attempt(khoi, attemptId)).result).toBeNull();
  expect(await refused(khoi, practice, code({ examAttemptId: attemptId }))).toEqual([
    409,
    "ATTEMPT_CLOSED",
  ]);
  const seen = teacherAttemptResponseSchema.parse(
    await done(teacher, `GET /teacher/attempts/${attemptId}`),
  ).data;
  expect(seen.result).toMatchObject({ score: 20, total: 30, judging: false });
  expect(seen.submissions[0]?.content).toBe("int main(){}");
  expect(await refused(other, `GET /teacher/attempts/${attemptId}`)).toEqual([404, "NOT_FOUND"]);

  await api.db
    .update(exams)
    .set({ endsAt: new Date(Date.now() - 60_000) })
    .where(eq(exams.id, id));
  expect(await read()).toMatchObject({ hidden: false, verdict: "WRONG_ANSWER", score: 50 });
  expect((await attempt(khoi, attemptId)).result?.score).toBe(20);
});

test("đề đang mở thì không sửa được; rút về được khi chưa ai vào thi", async () => {
  const { id: classId } = await newClass(khoi);
  const id = await newExam(classId);
  const exam = (await done(teacher, `GET /teacher/exams/${id}`)).data;
  expect(await refused(teacher, `PUT /teacher/exams/${id}`, exam)).toEqual([409, "EXAM_LOCKED"]);
  const move = (action: string) => [`POST /teacher/exams/${id}/transition`, { action }] as const;
  expect(await refused(other, ...move("withdraw"))).toEqual([404, "NOT_FOUND"]);
  await done(teacher, ...move("withdraw"));
  expect(await refused(khoi, `GET /exams/${id}`)).toEqual([404, "NOT_FOUND"]);
  const empty = { ...exam, questions: [], problems: [] };
  await done(teacher, `PUT /teacher/exams/${id}`, empty);
  expect(await refused(teacher, ...move("publish"))).toEqual([409, "NOT_READY"]);
  await done(teacher, `PUT /teacher/exams/${id}`, exam);
  await done(teacher, ...move("publish"));
  await enter(khoi, id);
  expect(await refused(teacher, ...move("withdraw"))).toEqual([409, "EXAM_IN_USE"]);
});

// ---- Thông báo ----

test("thông báo: đọc từng cái hoặc đọc hết, không đụng được của người khác", async () => {
  const { id } = await newClass(khoi, lan);
  for (const title of ["Buổi A", "Buổi B"]) {
    const body = { title, startsAt: inHours(1), endsAt: inHours(2), meetingUrl: "" };
    await done(teacher, `POST /teacher/classrooms/${id}/schedules`, body);
  }
  const before = await notices(khoi);
  const [latest] = before.data;
  await done(lan, `POST /me/notifications/${latest?.id}/read`);
  expect((await notices(khoi)).meta.unread).toBe(before.meta.unread);
  await done(khoi, `POST /me/notifications/${latest?.id}/read`);
  expect((await notices(khoi)).meta.unread).toBe(before.meta.unread - 1);
  await done(khoi, "POST /me/notifications/read");
  expect((await notices(khoi)).meta.unread).toBe(0);
  expect((await notices(lan)).meta.unread).toBeGreaterThan(0);
});

test("học sinh xếp theo tên gọi, đúng thứ tự chữ cái tiếng Việt", () => {
  const names = ["Vũ An", "Đặng Lan", "Trần Đức", "Lê Dung", "Bùi Lan", "Ngô Ân"];
  expect(names.sort(byName)).toEqual([
    "Vũ An",
    "Ngô Ân",
    "Lê Dung",
    "Trần Đức",
    "Bùi Lan",
    "Đặng Lan",
  ]);
});

// ---- Báo cáo ----

test("báo cáo lớp: đếm đúng bài thiếu, điểm, em cần giúp; người khác không mở được", async () => {
  // Học sinh riêng, vì các test trước còn để lại lượt thi đang mở.
  const [binh, lan] = [await signUp("Bình"), await signUp("Lan")];
  const { id: classId } = await newClass(binh, lan);
  const url = `GET /teacher/classrooms/${classId}/report`;
  const first = await assign(classId, [codeItem()]);
  const second = await assign(classId, [codeItem()], { title: "Tuần 2" });
  await assign(classId, [codeItem()], { title: "Chưa mở", opensAt: inHours(1) });
  await solve(binh, 100, { assignmentItemId: first.items[0] });
  await solve(binh, 50, { assignmentItemId: second.items[0] });
  const yesterday = new Date(Date.now() - 24 * HOUR);
  const { classroomMembers } = schema;
  const joined = (who: Person, joinedAt: Date) =>
    api.db
      .update(classroomMembers)
      .set({ joinedAt })
      .where(and(eq(classroomMembers.classroomId, classId), eq(classroomMembers.userId, who.id)));
  await joined(binh, new Date(Date.now() - 30 * 24 * HOUR));
  await joined(lan, new Date(Date.now() - 30 * 24 * HOUR));
  await setDue(first.id, yesterday);
  await setDue(second.id, yesterday);
  const examId = await newExam(classId);
  await api.db
    .update(exams)
    .set({ startsAt: new Date(yesterday.getTime() - HOUR), endsAt: yesterday })
    .where(eq(exams.id, examId));

  const read = async () => classReportResponseSchema.parse(await done(teacher, url)).data;
  const report = await read();
  expect(report.students).toMatchObject([
    {
      displayName: "Bình",
      assigned: 2,
      done: 2,
      missing: 0,
      late: 2,
      assignmentPercent: 75,
      examPercent: null,
      examsMissed: 1,
      help: [],
    },
    {
      displayName: "Lan",
      assigned: 2,
      done: 0,
      missing: 2,
      assignmentPercent: null,
      lastWorkAt: null,
      help: ["missing", "quiet"],
    },
  ]);
  expect(report.assignments).toMatchObject([
    { title: "Tuần 2", expected: 2, done: 1, graded: 1, percent: 50 },
    { title: "Tuần 1", expected: 2, done: 1, graded: 1, percent: 100 },
  ]);
  expect(report.exams).toMatchObject([{ expected: 2, taken: 0, percent: null }]);

  // Vào lớp sau hạn thì không bị tính thiếu bài cũ.
  await joined(lan, new Date());
  expect((await read()).students[1]).toMatchObject({ assigned: 0, missing: 0, help: [] });
  expect(await refused(other, url)).toEqual([404, "NOT_FOUND"]);
  expect(await refused(binh, url)).toEqual([403, "FORBIDDEN"]);
});

test("phân tích câu hỏi: tính lượt nộp đầu của từng em, đếm đáp án, gom câu hay sai thành bộ ôn", async () => {
  const [binh, chi, dung] = [await signUp("Bình"), await signUp("Chi"), await signUp("Dũng")];
  const { id: classId } = await newClass(binh, chi, dung);
  const { id, items } = await assign(classId, [codeItem(), quizItem(await newQuiz())]);
  const sit = async (who: Person, answers: Answers) =>
    done(who, `POST /attempts/${await begin(who, items[1])}/submit`, { answers });
  await sit(binh, { [Q[0]]: ["b"], [Q[2]]: ["xin  chào"] });
  await sit(binh, right);
  await sit(chi, { ...right, [Q[2]]: ["Xin chào"] });
  await begin(dung, items[1]);

  const url = `GET /teacher/assignments/${id}/questions`;
  const reply = questionReportResponseSchema.parse(await done(teacher, url));
  expect(reply.data.sets).toHaveLength(1);
  const [set] = reply.data.sets;
  expect(set).toMatchObject({ title: "Vòng lặp", taken: 2, members: 3 });
  expect(set?.questions).toMatchObject([
    { seen: 2, right: 1, blank: 0, percent: 50, picks: { a: 1, b: 1 }, missed: ["Bình"] },
    { seen: 2, right: 1, blank: 1, picks: { a: 1, b: 1 }, missed: ["Bình"] },
    { right: 0, percent: 0, written: [{ text: "xin chào", count: 2 }], missed: ["Bình", "Chi"] },
  ]);

  const review = `POST /teacher/assignments/${id}/review`;
  const made = quizResponseSchema.parse(
    await done(teacher, review, { title: "Ôn lại", questionIds: [Q[2], Q[0]] }),
  ).data;
  expect(made).toMatchObject({ title: "Ôn lại", share: "private", own: true });
  expect(made.questions.map((q) => q.id)).toEqual([Q[2], Q[0]]);
  const lost = { title: "Ôn lại", questionIds: [crypto.randomUUID()] };
  expect(await refused(teacher, review, lost)).toEqual([422, "VALIDATION_ERROR"]);
  for (const route of [url, review]) {
    const body = route === review ? { title: "Ôn", questionIds: [Q[0]] } : undefined;
    expect(await refused(other, route, body)).toEqual([404, "NOT_FOUND"]);
    expect(await refused(binh, route, body)).toEqual([403, "FORBIDDEN"]);
  }

  const examId = await newExam(classId);
  const sheet = await enter(chi, examId);
  const examUrl = `GET /teacher/exams/${examId}/questions`;
  const none = questionReportResponseSchema.parse(await done(teacher, examUrl)).data;
  expect(none.sets).toMatchObject([{ taken: 0, questions: [] }]);
  await done(chi, `POST /attempts/${sheet}/submit`, { answers: right });
  const sat = questionReportResponseSchema.parse(await done(teacher, examUrl)).data;
  expect(sat.sets[0]?.questions.map((q) => q.percent)).toEqual([100, 100, 100]);
  expect(await refused(other, examUrl)).toEqual([404, "NOT_FOUND"]);
});

test("phiếu tháng: chỉ bài có hạn trong tháng, chỉ ra chủ đề yếu, nhận xét chỉ giáo viên của lớp ghi được", async () => {
  const [binh, chi] = [await signUp("Bình"), await signUp("Chi")];
  const { id: classId } = await newClass(binh, chi);
  const { classroomMembers, classroomSchedules, attendance } = schema;
  await api.db
    .update(classroomMembers)
    .set({ joinedAt: new Date("2026-01-01T00:00:00Z") })
    .where(eq(classroomMembers.classroomId, classId));
  const topic = "Vòng lặp";
  const quizId = await newQuiz({ questions: questions.map((q) => ({ ...q, topic })) });
  const inside = await assign(classId, [quizItem(quizId)], { title: "Trong tháng" });
  const edge = await assign(classId, [codeItem()], { title: "Đầu tháng" });
  const outside = await assign(classId, [codeItem()], { title: "Tháng sau" });
  await done(binh, `POST /attempts/${await begin(binh, inside.items[0])}/submit`, {
    answers: { [Q[0]]: ["a"] },
  });
  await solve(binh, 85, { assignmentItemId: edge.items[0] });
  await setDue(inside.id, new Date("2026-03-10T00:00:00Z"));
  // 00:30 ngày 1/3 và 00:30 ngày 1/4 theo giờ Việt Nam.
  await setDue(edge.id, new Date("2026-02-28T17:30:00Z"));
  await setDue(outside.id, new Date("2026-03-31T17:30:00Z"));
  const [session] = await api.db
    .insert(classroomSchedules)
    .values({
      classroomId: classId,
      title: "Buổi 1",
      startsAt: new Date("2026-03-05T01:00:00Z"),
      endsAt: new Date("2026-03-05T02:00:00Z"),
    })
    .returning();
  await api.db.insert(attendance).values({
    scheduleId: session?.id ?? "",
    userId: chi.id,
    status: "excused",
    markedBy: teacher.id,
  });

  const slips = `/teacher/classrooms/${classId}/slips`;
  const read = async (month: string) =>
    slipsResponseSchema.parse(await done(teacher, `GET ${slips}?month=${month}`)).data;
  const march = await read("2026-03");
  expect(march.classroom).toMatchObject({ name: "Tin 8A", teacher: "Cô An" });
  expect(march.students).toMatchObject([
    {
      displayName: "Bình",
      // 2 trên 10 và 85 trên 100.
      assignmentScore: 5.3,
      examScore: null,
      work: [
        { title: "Đầu tháng", status: "late", score: 8.5 },
        { title: "Trong tháng", status: "late", score: 2 },
      ],
      weak: { questions: [topic], code: [] },
      comment: "",
    },
    {
      displayName: "Chi",
      assignmentScore: null,
      work: [{ status: "missing" }, { status: "missing" }],
      attendance: { sessions: 1, present: 0, excused: 1, absent: 0 },
      weak: { questions: [], code: [] },
    },
  ]);

  const note = (who: Person) => `PUT ${slips}/${who.id}`;
  const body = { month: "2026-03", comment: "Tiến bộ rõ." };
  await done(teacher, note(binh), { ...body, comment: "Nháp" });
  await done(teacher, note(binh), body);
  expect((await read("2026-03")).students[0]?.comment).toBe("Tiến bộ rõ.");
  expect((await read("2026-04")).students[0]?.comment).toBe("");
  expect((await done(binh, "GET /me/data")).data.monthlyComments).toMatchObject([body]);
  await done(teacher, note(binh), { ...body, comment: " " });
  expect((await read("2026-03")).students[0]?.comment).toBe("");

  expect(await refused(teacher, note(stranger), body)).toEqual([404, "NOT_FOUND"]);
  expect(await refused(other, note(binh), body)).toEqual([404, "NOT_FOUND"]);
  expect(await refused(other, `GET ${slips}?month=2026-03`)).toEqual([404, "NOT_FOUND"]);
  expect(await refused(binh, `GET ${slips}?month=2026-03`)).toEqual([403, "FORBIDDEN"]);
  expect(await refused(teacher, `GET ${slips}?month=2026-13`)).toEqual([422, "VALIDATION_ERROR"]);
});

test("lời giải: mở khi giải đúng hoặc hết hạn, không mở khi còn nhận bài hay chỉ giải đúng trong phòng thi", async () => {
  const pupil = await signUp("Nam");
  const { id: classId } = await newClass(pupil);
  const slug = "tong";
  const read = async (who: Person) => (await done(who, `GET /problems/${slug}/solution`)).data;
  await api.db
    .update(schema.problemVersions)
    .set({ solutionJson: { text: "Cộng lại", cpp17: "", python3: "" } })
    .where(eq(schema.problemVersions.problemId, problemId));

  const attempt = await enter(pupil, await newExam(classId));
  await solve(pupil, 100, { examAttemptId: attempt });
  await done(pupil, `POST /attempts/${attempt}/submit`, { answers: {} });
  expect(await read(pupil)).toBeNull();

  const strict = await assign(classId, [codeItem()], { latePolicy: "block" });
  expect(await read(pupil)).toBeNull();
  await setDue(strict.id, new Date(Date.now() - HOUR));
  expect(await read(pupil)).toMatchObject({ text: "Cộng lại" });
  // Còn một bài giao khác vẫn nhận bài này thì đóng lại.
  await assign(classId, [codeItem()]);
  expect(await read(pupil)).toBeNull();
  expect(await read(stranger)).toBeNull();

  await solve(pupil, 40, {});
  expect(await read(pupil)).toBeNull();
  await solve(pupil, 100, {});
  expect(await read(pupil)).toMatchObject({ text: "Cộng lại" });
  // Vào một kỳ thi khác thì lời giải đã mở cũng đóng lại.
  await enter(pupil, await newExam(classId));
  expect(await read(pupil)).toBeNull();
});

const LOOP = `int main() {
  int n, s = 0;
  cin >> n;
  while (n > 0) { s += n % 10; n /= 10; }
  if (s % 2 == 0) cout << "CHAN" << s; else cout << "LE" << s;
  for (int i = 0; i < s; i++) cout << i * i << endl;
}`;

test("so code giống nhau: lấy bài điểm cao nhất của mỗi em, chỉ giáo viên của lớp xem được", async () => {
  // Học sinh riêng: ở các test khác Khôi có thể còn đang trong phòng thi.
  const mai = await signUp("Mai");
  const tuan = await signUp("Tuấn");
  const { id: classId } = await newClass(mai, tuan);
  const { id, items } = await assign(classId, [codeItem(), textItem]);
  const context = { assignmentItemId: items[0] };
  await solve(tuan, 100, { ...context, sourceCode: LOOP });
  await solve(mai, 100, { ...context, sourceCode: LOOP.replaceAll(/\bs\b/g, "tong") });
  await solve(mai, 30, { ...context, sourceCode: "int main() { return 0; }" });
  // Bài luyện tập tự do không thuộc bài giao này.
  await solve(mai, 100, { sourceCode: LOOP });
  const route = `GET /teacher/assignments/${id}/similarity`;
  const { data } = similarityResponseSchema.parse(await done(teacher, route));
  expect(data).toHaveLength(1);
  expect(data[0]).toMatchObject({ id: problemId, students: 2, skipped: 0, total: 1 });
  const pair = data[0]?.pairs[0];
  expect(pair).toMatchObject({ percent: 100, identical: false, languageCode: "cpp17" });
  expect(pair?.sides.map((s) => [s.student, s.score])).toEqual([
    ["Tuấn", 100],
    ["Mai", 100],
  ]);
  for (const who of [other, editor, mai]) {
    expect((await send(who, route)).status).toBe(who === other ? 404 : 403);
  }

  const examId = await newExam(classId);
  for (const who of [mai, tuan]) {
    await solve(who, 100, { examAttemptId: await enter(who, examId), sourceCode: LOOP });
  }
  const exam = similarityResponseSchema.parse(
    await done(teacher, `GET /teacher/exams/${examId}/similarity`),
  ).data;
  expect(exam[0]).toMatchObject({ students: 2, total: 1 });
  expect(exam[0]?.pairs[0]).toMatchObject({ percent: 100, identical: true });
  expect(await refused(other, `GET /teacher/exams/${examId}/similarity`)).toEqual([
    404,
    "NOT_FOUND",
  ]);
});

test("nhân bản bài giao, kỳ thi, trắc nghiệm: sang lớp mình dạy, thành bản nháp chưa có giờ", async () => {
  const { id: from } = await newClass(khoi);
  const { id: to } = await newClass(lan);
  const quizId = await newQuiz();
  const { id } = await assign(from, [codeItem(), quizItem(quizId), textItem], { maxAttempts: 3 });
  const copyTo = (classroomId: string) =>
    [`POST /teacher/assignments/${id}/copy`, { classroomId }] as const;
  const moved = teacherAssignmentResponseSchema.parse(await done(teacher, ...copyTo(to))).data;
  expect(moved).toMatchObject({
    title: "Tuần 1",
    status: "draft",
    dueAt: null,
    maxAttempts: 3,
    classroom: { id: to },
  });
  expect(moved.items.map((i) => [i.type, i.refId, i.points])).toEqual([
    ["problem", problemId, 10],
    ["quiz", quizId, 10],
    ["text", null, 5],
  ]);
  expect((await done(teacher, ...copyTo(from))).data.title).toBe("Tuần 1 (bản sao)");
  expect((await done(lan, "GET /me/assignments")).data).not.toContainEqual(
    expect.objectContaining({ id: moved.id }),
  );

  const theirs = await done(other, "POST /teacher/classrooms", { name: "Lớp khác" });
  expect(await refused(teacher, ...copyTo(theirs.data.id))).toEqual([422, "VALIDATION_ERROR"]);
  expect(await refused(other, ...copyTo(theirs.data.id))).toEqual([404, "NOT_FOUND"]);

  const quiz = quizResponseSchema.parse(
    await done(teacher, `POST /teacher/quizzes/${quizId}/copy`),
  ).data;
  expect(quiz).toMatchObject({ title: "Vòng lặp (bản sao)", usedCount: 0 });
  expect(quiz.questions).toHaveLength(questions.length);
  expect(await refused(other, `POST /teacher/quizzes/${quizId}/copy`)).toEqual([404, "NOT_FOUND"]);

  const exam = (await done(teacher, `POST /teacher/classrooms/${from}/exams`, { title: "Giữa kỳ" }))
    .data;
  await done(teacher, `PUT /teacher/exams/${exam.id}`, {
    ...exam,
    startsAt: inHours(1),
    endsAt: inHours(2),
    durationMinutes: 30,
    questions,
    problems: [{ id: problemId, points: 7 }],
  });
  const copied = (await done(teacher, `POST /teacher/exams/${exam.id}/copy`, { classroomId: to }))
    .data;
  expect(copied).toMatchObject({
    title: "Giữa kỳ",
    status: "draft",
    startsAt: null,
    durationMinutes: 30,
    problems: [{ id: problemId, points: 7 }],
    classroom: { id: to },
  });
  expect(copied.questions).toHaveLength(questions.length);
});
