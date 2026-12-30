import {
  contestResponseSchema,
  contestListResponseSchema,
  notificationsResponseSchema,
  type RoleCode,
  type SaveContestBody,
  similarityResponseSchema,
  submissionListResponseSchema,
  submissionResponseSchema,
  teacherContestResponseSchema,
  teacherContestsResponseSchema,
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
let other: Person;
let manager: Person;
let khoi: Person;
let lan: Person;
let stranger: Person;
let first: string;
let second: string;
let classId: string;
let n = 0;

async function signUp(displayName: string, role?: RoleCode): Promise<Person> {
  const reply = await api.call("POST /auth/register", {
    body: {
      email: `contest${++n}@example.test`,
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
const send = (who: Person, route: string, body?: unknown) =>
  api.call(route, { token: who.token, body });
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

beforeAll(async () => {
  api = await startTestApi();
  teacher = await signUp("Cô An", "teacher");
  other = await signUp("Thầy Bình", "teacher");
  manager = await signUp("Quản lý", "exam_manager");
  khoi = await signUp("Khôi");
  lan = await signUp("Lan");
  stranger = await signUp("Người lạ");
  first = await newProblem("tong");
  second = await newProblem("hieu");
  const room = (await done(teacher, "POST /teacher/classrooms", { name: "Tin 8A" })).data;
  classId = room.id;
  for (const who of [khoi, lan]) {
    await done(who, "POST /classrooms/join", { joinCode: room.joinCode });
  }
});
afterAll(() => api.stop());
const hours = (from: number) => new Date(Date.now() + from * 3_600_000).toISOString();
/** Dời giờ thẳng trong database, thay cho việc ngồi chờ. */
const during = (from: number, to: number) => ({
  startsAt: new Date(hours(from)),
  endsAt: new Date(hours(to)),
});
beforeEach(async () => {
  api.counts.clear();
  // Contest còn chạy từ bài test trước sẽ khoá các bài code của bài test sau.
  await api.db.update(schema.contests).set(during(-3, -1));
});

const LOOP = `int main() {
  int n, s = 0;
  cin >> n;
  while (n > 0) { s += n % 10; n /= 10; }
  if (s % 2 == 0) cout << "CHAN" << s; else cout << "LE" << s;
  for (int i = 0; i < s; i++) cout << i * i << endl;
}`;
const content = (change: Partial<SaveContestBody> = {}): SaveContestBody => ({
  title: "Đấu trường tháng 12",
  instructions: "Không trao đổi bài.",
  startsAt: hours(1),
  endsAt: hours(3),
  scoring: "ioi",
  audience: "classes",
  classroomIds: [classId],
  problems: [
    { id: first, points: 40 },
    { id: second, points: 60 },
  ],
  ...change,
});
async function newContest(change: Partial<SaveContestBody> = {}, who = teacher) {
  const { id } = (await done(who, "POST /teacher/contests", { title: "Nháp" })).data;
  await done(who, `PUT /teacher/contests/${id}`, content(change));
  await done(who, `POST /teacher/contests/${id}/transition`, { action: "publish" });
  return id as string;
}
const shift = (id: string, from: number, to: number) =>
  api.db.update(schema.contests).set(during(from, to)).where(eq(schema.contests.id, id));
const begin = (id: string) => shift(id, -1, 1);
const finish = (id: string) => shift(id, -3, -1);
const see = async (who: Person, id: string) =>
  contestResponseSchema.parse(await done(who, `GET /contests/${id}`)).data;
const own = async (who: Person, id: string) =>
  teacherContestResponseSchema.parse(await done(who, `GET /teacher/contests/${id}`)).data;
const code = (context: object = {}) => ({
  languageCode: "cpp17",
  sourceCode: LOOP,
  clientRequestId: crypto.randomUUID(),
  ...context,
});
async function solve(who: Person, contestId: string, problemId: string, score: number) {
  const reply = await done(who, `POST /problems/${problemId}/submissions`, code({ contestId }));
  const { id } = submissionResponseSchema.parse(reply).data;
  const verdict = score === 100 ? "ACCEPTED" : "WRONG_ANSWER";
  await api.db
    .update(schema.submissions)
    .set({ status: "FINAL", score, verdict, judgedAt: new Date() })
    .where(eq(schema.submissions.id, id));
  return id;
}

test("soạn và mở: thiếu gì báo nấy, lớp được báo, người ngoài lớp không thấy", async () => {
  const { id } = (await done(teacher, "POST /teacher/contests", { title: "Nháp" })).data;
  expect(await refused(teacher, `POST /teacher/contests/${id}/transition`, { action: "publish" })) //
    .toEqual([409, "NOT_READY"]);
  await done(teacher, `PUT /teacher/contests/${id}`, content({ title: "Đấu trường mới" }));
  expect(await refused(khoi, `GET /contests/${id}`)).toEqual([404, "NOT_FOUND"]);
  await done(teacher, `POST /teacher/contests/${id}/transition`, { action: "publish" });

  const { data: notices } = notificationsResponseSchema.parse(
    await done(khoi, "GET /me/notifications"),
  );
  expect(notices[0]).toMatchObject({
    title: "Contest: Đấu trường mới",
    link: `/tin-hoc/contest/${id}`,
  });
  // Trước giờ: biết có mấy bài, chưa biết bài nào.
  const before = await see(khoi, id);
  expect(before).toMatchObject({ problemCount: 2, problems: null, rows: [], joined: false });
  expect(JSON.stringify(before)).not.toContain("Bài tong");
  const { items } = contestListResponseSchema.parse(await done(khoi, "GET /contests")).data;
  expect(items.map((c) => c.id)).toContain(id);
  expect(await refused(stranger, `GET /contests/${id}`)).toEqual([404, "NOT_FOUND"]);
  expect(await refused(stranger, `POST /contests/${id}/join`)).toEqual([404, "NOT_FOUND"]);

  // Chưa ai ghi tên thì rút về được, có người rồi thì không.
  const move = (action: string) => [`POST /teacher/contests/${id}/transition`, { action }] as const;
  await done(teacher, ...move("withdraw"));
  await done(teacher, ...move("publish"));
  await done(khoi, `POST /contests/${id}/join`);
  expect(await refused(teacher, ...move("withdraw"))).toEqual([409, "CONTEST_IN_USE"]);
});

test("quyền: giáo viên chỉ mở cho lớp mình, quản lý kỳ thi mở được cho mọi người", async () => {
  const { id } = (await done(teacher, "POST /teacher/contests", { title: "Nháp" })).data;
  const put = `PUT /teacher/contests/${id}`;
  expect(await refused(teacher, put, content({ audience: "public" }))).toEqual([
    422,
    "VALIDATION_ERROR",
  ]);
  for (const route of [`GET /teacher/contests/${id}`, `GET /teacher/contests/${id}/similarity`]) {
    expect(await refused(other, route)).toEqual([404, "NOT_FOUND"]);
  }
  expect(await refused(other, put, content())).toEqual([404, "NOT_FOUND"]);
  expect(await refused(khoi, "GET /teacher/contests")).toEqual([403, "FORBIDDEN"]);
  const { id: foreign } = (await done(other, "POST /teacher/contests", { title: "Khác" })).data;
  expect(await refused(other, `PUT /teacher/contests/${foreign}`, content())).toEqual([
    422,
    "VALIDATION_ERROR",
  ]);
  const { data: mine } = teacherContestsResponseSchema.parse(
    await done(other, "GET /teacher/contests"),
  );
  expect(mine.map((c) => c.id)).toEqual([foreign]);

  expect((await done(manager, "GET /teacher/library?type=problem&q=tong")).data).toHaveLength(1);
  const open = await newContest({ audience: "public", classroomIds: [classId] }, manager);
  expect(await own(manager, open)).toMatchObject({ canOpenPublic: true, classroomIds: [] });
  expect((await see(stranger, open)).audience).toBe("public");
});

test("ghi tên cùng lúc thì số báo danh không trùng, hết giờ thì thôi nhận", async () => {
  const id = await newContest();
  await Promise.all([khoi, lan, khoi].map((who) => done(who, `POST /contests/${id}/join`)));
  await begin(id);
  const { rows } = await own(teacher, id);
  expect(rows.map((r) => r.seat).sort()).toEqual([1, 2]);
  const late = await newContest();
  await finish(late);
  expect(await refused(khoi, `POST /contests/${late}/join`)).toEqual([409, "CONTEST_CLOSED"]);
});

test("nộp bài: phải ghi tên, đúng giờ, đúng bài; trong giờ không luyện tập bài đó được", async () => {
  const id = await newContest({ problems: [{ id: first, points: 100 }] });
  const at = (problemId: string) => `POST /problems/${problemId}/submissions`;
  await done(khoi, `POST /contests/${id}/join`);
  expect(await refused(khoi, at(first), code({ contestId: id }))).toEqual([
    409,
    "CONTEST_NOT_OPEN",
  ]);
  await begin(id);
  expect((await see(lan, id)).problems).toBeNull();
  expect((await see(khoi, id)).problems).toMatchObject([{ slug: "tong", points: 100 }]);
  expect(await refused(lan, at(first), code({ contestId: id }))).toEqual([404, "NOT_FOUND"]);
  expect(await refused(khoi, at(second), code({ contestId: id }))).toEqual([404, "NOT_FOUND"]);
  expect(await refused(khoi, at(first), code())).toEqual([409, "IN_CONTEST"]);
  await done(khoi, at(second), code());
  await done(lan, at(first), code());
  await done(khoi, at(first), code({ contestId: id }));
  expect(
    await refused(khoi, at(first), code({ contestId: id, assignmentItemId: crypto.randomUUID() })),
  ).toEqual([422, "VALIDATION_ERROR"]);
  api.counts.clear();
  await finish(id);
  expect(await refused(khoi, at(first), code({ contestId: id }))).toEqual([409, "CONTEST_CLOSED"]);
  await done(khoi, at(first), code());
});

test("bảng điểm: chưa có biệt danh thì hiện tên, ẩn mình thì chỉ còn số báo danh, giáo viên thấy tên thật", async () => {
  const id = await newContest();
  for (const who of [khoi, lan]) await done(who, `POST /contests/${id}/join`);
  await begin(id);
  await solve(khoi, id, first, 50);
  await solve(lan, id, first, 100);
  await api.db
    .update(schema.studentProfiles)
    .set({ publicNickname: "TômSú", profileVisibility: "public" })
    .where(eq(schema.studentProfiles.userId, khoi.id));
  expect((await see(khoi, id)).rows.map((r) => r.name)).toEqual(["Lan", "TômSú"]);
  await api.db
    .update(schema.studentProfiles)
    .set({ profileVisibility: "private" })
    .where(eq(schema.studentProfiles.userId, lan.id));
  const seen = await see(khoi, id);
  expect(seen.rows).toMatchObject([
    { rank: 1, name: null, seat: 2, me: false, score: 40 },
    { rank: 2, name: "TômSú", seat: 1, me: true, score: 20 },
  ]);
  expect(seen.mine).toMatchObject({ rank: 2, score: 20 });
  expect(JSON.stringify(seen)).not.toContain("Lan");
  expect(JSON.stringify(seen)).not.toContain(lan.id);
  expect((await own(teacher, id)).rows.map((r) => r.name)).toEqual(["Lan", "Khôi"]);
});

test("bảng điểm trực tiếp: ghi tên là có tên, kể cả trước giờ và khi chưa nộp bài", async () => {
  const id = await newContest({ scoring: "icpc" });
  for (const who of [khoi, lan]) await done(who, `POST /contests/${id}/join`);
  const waiting = await see(khoi, id);
  expect(waiting.rows.map((r) => [r.seat, r.rank, r.score])).toEqual([
    [1, null, 0],
    [2, null, 0],
  ]);
  expect(waiting.mine).toBeNull();
  expect(JSON.stringify(waiting)).not.toContain("Bài tong");
  await begin(id);
  await solve(khoi, id, first, 0);
  await solve(khoi, id, first, 100);
  const running = await see(khoi, id);
  expect(running.rows.map((r) => [r.seat, r.rank, r.score])).toEqual([
    [1, 1, 1],
    [2, 2, 0],
  ]);
  expect(running.mine).toMatchObject({ rank: 1, score: 1 });
  await finish(id);
  const after = await see(lan, id);
  expect(after.rows.map((r) => r.rank)).toEqual([1, 2]);
});

test("bài nộp contest: bạn khác không thấy, người mở contest đọc được code và so code", async () => {
  const id = await newContest();
  for (const who of [khoi, lan]) await done(who, `POST /contests/${id}/join`);
  await begin(id);
  const sent = await solve(khoi, id, first, 100);
  await solve(lan, id, first, 100);
  const list = async (who: Person) =>
    submissionListResponseSchema.parse(await done(who, "GET /submissions?source=contest")).data;
  expect((await list(lan)).every((s) => s.mine)).toBe(true);
  expect((await list(khoi)).map((s) => s.id)).toContain(sent);
  expect((await list(teacher)).find((s) => s.id === sent)).toMatchObject({
    canView: true,
    source: "contest",
    student: { name: "Khôi" },
  });
  await done(teacher, `GET /teacher/submissions/${sent}`);
  expect(await refused(other, `GET /teacher/submissions/${sent}`)).toEqual([404, "NOT_FOUND"]);
  const { data } = similarityResponseSchema.parse(
    await done(teacher, `GET /teacher/contests/${id}/similarity`),
  );
  expect(data[0]).toMatchObject({ students: 2, total: 1 });
});

test("đang trong giờ contest thì lời giải đóng", async () => {
  const id = await newContest({ problems: [{ id: second, points: 100 }] });
  await done(khoi, `POST /contests/${id}/join`);
  expect(await inTest(api.db, khoi.id)).toBe(false);
  await begin(id);
  expect(await inTest(api.db, khoi.id)).toBe(true);
  expect(await inTest(api.db, stranger.id)).toBe(false);
});

const save = (id: string, change: Partial<SaveContestBody>) =>
  [`PUT /teacher/contests/${id}`, content(change)] as const;
const titles = async (who: Person) =>
  notificationsResponseSchema
    .parse(await done(who, "GET /me/notifications"))
    .data.map((n) => n.title);

test("sửa contest đã mở: đổi được giờ và đề, ai liên quan được báo; có bài nộp thì chỉ còn đổi giờ kết thúc", async () => {
  const id = await newContest({ title: "Đổi giờ" });
  await done(khoi, `POST /contests/${id}/join`);
  const only = [{ id: first, points: 100 }];
  const startsAt = hours(-1);
  await done(
    teacher,
    ...save(id, { title: "Đổi giờ", startsAt, endsAt: hours(1), problems: only }),
  );
  expect(await titles(lan)).toContain("Đổi giờ contest: Đổi giờ");
  expect((await see(khoi, id)).problems).toHaveLength(1);
  // Sửa lời dặn thì không báo ai.
  const told = (await titles(lan)).length;
  const now = { title: "Đổi giờ", startsAt, endsAt: hours(1), problems: only };
  const same = { ...now, endsAt: (await own(teacher, id)).endsAt };
  await done(teacher, ...save(id, { ...same, instructions: "Đọc kỹ đề." }));
  expect(await titles(lan)).toHaveLength(told);

  await solve(khoi, id, first, 100);
  expect(await own(teacher, id)).toMatchObject({ locked: true, rated: false });
  for (const change of [
    { problems: [{ id: second, points: 100 }] },
    { problems: [{ id: first, points: 50 }] },
    { scoring: "icpc" as const },
    { startsAt: hours(-2) },
  ]) {
    const [route, body] = save(id, { ...same, ...change });
    expect(await refused(teacher, route, body)).toEqual([409, "CONTEST_LOCKED"]);
  }
  await finish(id);
  // Hết giờ rồi vẫn cho làm thêm được.
  const { startsAt: started } = await own(teacher, id);
  await done(teacher, ...save(id, { ...same, startsAt: started, endsAt: hours(2) }));
  await solve(khoi, id, first, 100);
  // Bỏ trống giờ, bỏ hết lớp thì không lưu.
  for (const change of [{ endsAt: null }, { classroomIds: [] }]) {
    const [route, body] = save(id, { ...same, startsAt: started, endsAt: hours(2), ...change });
    expect((await refused(teacher, route, body))[0]).toBe(409);
  }
});

test("đã tính rating thì giữ giờ, chưa đủ người để tính thì chạy thêm giờ được", async () => {
  const id = await newContest();
  for (const who of [khoi, lan]) await done(who, `POST /contests/${id}/join`);
  await begin(id);
  for (const who of [khoi, lan]) await solve(who, id, first, 100);
  await finish(id);
  const { startsAt } = await own(teacher, id);
  const more = save(id, { startsAt, endsAt: hours(1) });
  await api.db
    .update(schema.contests)
    .set({ ratedAt: new Date() })
    .where(eq(schema.contests.id, id));
  await done(teacher, ...more);
  const [row] = await api.db.select().from(schema.contests).where(eq(schema.contests.id, id));
  expect(row?.ratedAt).toBeNull();
  await api.db.insert(schema.ratingChanges).values({
    contestId: id,
    userId: khoi.id,
    rank: 1,
    players: 2,
    before: 1200,
    after: 1210,
  });
  expect(await refused(teacher, ...save(id, { startsAt, endsAt: hours(3) }))).toEqual([
    409,
    "CONTEST_RATED",
  ]);
  expect((await own(teacher, id)).rated).toBe(true);
});

test("ghi tên trong giờ: mặc định được, contest giới hạn thì chỉ nhận trước giờ", async () => {
  const free = await newContest();
  await begin(free);
  await done(khoi, `POST /contests/${free}/join`);
  const strict = await newContest({ lateJoin: false });
  await done(khoi, `POST /contests/${strict}/join`);
  await begin(strict);
  expect(await refused(lan, `POST /contests/${strict}/join`)).toEqual([409, "CONTEST_JOIN_CLOSED"]);
  // Đã ghi tên từ trước thì bấm lại vẫn vào được.
  await done(khoi, `POST /contests/${strict}/join`);

  const { data } = await done(manager, "POST /teacher/contests", { title: "Mới" });
  expect(data.audience).toBe("public");
  expect((await done(teacher, "POST /teacher/contests", { title: "Mới" })).data.audience) //
    .toBe("classes");
});

test("nhân bản: chép đề, luật và lớp thành bản nháp, không kéo theo giờ thi hay thí sinh", async () => {
  const id = await newContest({ scoring: "icpc", lateJoin: false });
  await done(khoi, `POST /contests/${id}/join`);
  const copy = teacherContestResponseSchema.parse(
    await done(teacher, `POST /teacher/contests/${id}/copy`),
  ).data;
  expect(copy).toMatchObject({
    title: "Đấu trường tháng 12 (bản sao)",
    status: "draft",
    startsAt: null,
    endsAt: null,
    scoring: "icpc",
    lateJoin: false,
    instructions: "Không trao đổi bài.",
    classroomIds: [classId],
    locked: false,
    rows: [],
  });
  expect(copy.problems.map((p) => [p.id, p.points])).toEqual([
    [first, 40],
    [second, 60],
  ]);
  expect((await own(teacher, id)).rows).toHaveLength(1);
  const again = await done(teacher, `POST /teacher/contests/${copy.id}/copy`);
  expect(again.data.title).toBe("Đấu trường tháng 12 (bản sao)");
  expect(await refused(other, `POST /teacher/contests/${id}/copy`)).toEqual([404, "NOT_FOUND"]);

  // Bài đã cất thì không chép theo, vì đề mới không nhận bài đó.
  const { problems } = schema;
  const [kept] = await api.db.select().from(problems).where(eq(problems.id, first));
  await api.db.update(problems).set({ publishedVersionId: null }).where(eq(problems.id, first));
  const short = await done(teacher, `POST /teacher/contests/${id}/copy`);
  await api.db
    .update(problems)
    .set({ publishedVersionId: kept?.publishedVersionId ?? null })
    .where(eq(problems.id, first));
  expect(short.data.problems.map((p: { id: string }) => p.id)).toEqual([second]);
});
