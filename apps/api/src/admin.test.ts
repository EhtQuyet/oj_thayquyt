import {
  achievementsResponseSchema,
  adminUserResponseSchema,
  auditListResponseSchema,
  leaderboardResponseSchema,
  type RoleCode,
  userListResponseSchema,
} from "@thayquyt/contracts";
import { awardXp, schema } from "@thayquyt/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { countBadges } from "./services/achievement.service.ts";
import { startTestApi, type TestApi } from "./testing.ts";

const { roles, userRoles, users, xpTransactions } = schema;
let api: TestApi;
let boss: Person;
let helper: Person;
let teacher: Person;
let n = 0;

interface Person {
  id: string;
  token: string;
  cookie: string | null;
  email: string;
}

async function signUp(displayName: string, role?: RoleCode, level = "thcs"): Promise<Person> {
  const email = `qt${++n}@example.test`;
  const { body, cookie } = await api.call("POST /auth/register", {
    body: { email, password: "mat-khau-thu-1", displayName, educationLevel: level },
  });
  const { accessToken, user } = body.data;
  if (role) {
    const [row] = await api.db.select().from(roles).where(eq(roles.code, role));
    await api.db.insert(userRoles).values({ userId: user.id, roleId: row?.id ?? "" });
  }
  return { id: user.id, token: accessToken, cookie, email };
}

beforeAll(async () => {
  api = await startTestApi();
  boss = await signUp("Quản Trị", "admin");
  helper = await signUp("Hỗ Trợ", "support");
  teacher = await signUp("Giáo Viên", "teacher");
});
afterAll(() => api.stop());
beforeEach(() => api.counts.clear());

const as = (who: Person, route: string, body?: unknown) =>
  api.call(route, { token: who.token, body });
const award = (who: Person, points: number, createdAt = new Date()) =>
  api.db.insert(xpTransactions).values({
    userId: who.id,
    sourceType: "problem",
    sourceId: crypto.randomUUID(),
    points,
    reason: "Bài thử",
    idempotencyKey: crypto.randomUUID(),
    createdAt,
  });
const board = async (who: Person, query = "") =>
  leaderboardResponseSchema.parse((await as(who, `GET /leaderboards${query}`)).body).data;
const show = (who: Person, publicNickname: string) =>
  as(who, "PATCH /me", { publicNickname, showOnLeaderboard: true });

test("cộng điểm gọi lại nhiều lần vẫn chỉ được một lần", async () => {
  const an = await signUp("An");
  const work = {
    userId: an.id,
    source: "lesson" as const,
    sourceId: crypto.randomUUID(),
    points: 5,
    reason: "Bài 1",
  };
  await Promise.all([1, 2, 3].map(() => awardXp(api.db, work)));
  const mine = achievementsResponseSchema.parse((await as(an, "GET /me/achievements")).body).data;
  expect(mine).toMatchObject({ total: 5, week: 5, recent: [{ points: 5, reason: "Bài 1" }] });
});

test("huy hiệu lấy ngày của việc đủ số, và có thể đòi đúng độ khó", () => {
  const day = (d: number) => new Date(Date.UTC(2026, 11, d));
  const solved = (d: number, difficulty: string) => ({
    sourceType: "problem",
    difficulty,
    createdAt: day(d),
  });
  const list = countBadges([
    ...Array.from({ length: 9 }, (_, i) => solved(i + 1, "basic")),
    solved(10, "advanced"),
    solved(11, "advanced"),
  ]);
  const of = (code: string) => list.find((b) => b.code === code);
  expect(of("bo-dau")).toMatchObject({ done: 1, earnedAt: day(1).toISOString() });
  expect(of("tho-san")).toMatchObject({ done: 10, earnedAt: day(10).toISOString() });
  expect(of("bo-khung")?.earnedAt).toBe(day(10).toISOString());
  expect(of("tron-khoa")).toMatchObject({ done: 0, need: 1, earnedAt: null });
});

test("màu bọ: chưa chọn thì cố định theo tài khoản, chọn rồi thì hiện trên bảng; hạng kế tiếp tính đúng", async () => {
  const [bi, tu, ly] = [
    await signUp("Bi", undefined, "tieu-hoc"),
    await signUp("Tú", undefined, "tieu-hoc"),
    await signUp("Ly", undefined, "tieu-hoc"),
  ];
  const colorOf = async (who: Person) => (await as(who, "GET /me")).body.data.student.bugColor;
  expect(await colorOf(bi)).toBe(await colorOf(bi));
  expect((await as(bi, "PATCH /me", { bugColor: "cam" })).status).toBe(422);
  expect((await as(bi, "PATCH /me", { bugColor: "tim" })).body.data.student.bugColor).toBe("tim");
  await award(bi, 20);
  await award(tu, 50);
  await award(ly, 90);
  await show(bi, "Bi Ve");
  await show(tu, "Tú Tài");
  await show(ly, "Ly Kem");
  const mine = await board(bi, "?level=tieu-hoc");
  expect(mine.me).toEqual({ rank: 3, xp: 20, next: { rank: 2, xp: 50 } });
  expect(mine.rows.find((r) => r.me)?.bugColor).toBe("tim");
  expect((await board(ly, "?level=tieu-hoc")).me?.next).toBeNull();
  // Ẩn đi để không lẫn vào các bài test sau.
  for (const who of [bi, tu, ly]) await as(who, "PATCH /me", { showOnLeaderboard: false });
});

test("bảng xếp hạng: chỉ em tự bật, không lộ tên thật hay mã tài khoản", async () => {
  const [mai, nam, kin] = [await signUp("Lê Thị Mai"), await signUp("Nam"), await signUp("Kín")];
  await award(mai, 40);
  await award(nam, 40);
  await award(kin, 500);
  const old = new Date(Date.now() - 60 * 86_400_000);
  await award(mai, 100, old);
  expect((await board(mai)).rows).toEqual([]);
  expect((await show(mai, "Mèo Code")).status).toBe(200);
  await show(nam, "Bọ Cạp");

  const week = await board(mai);
  expect(week.since).not.toBeNull();
  expect(week.rows.map((r) => [r.rank, r.nickname, r.xp, r.me])).toEqual([
    [1, "Bọ Cạp", 40, false],
    [1, "Mèo Code", 40, true],
  ]);
  expect(week.me).toMatchObject({ rank: 1, xp: 40, next: null });
  expect((await board(kin)).me).toBeNull();
  const all = await as(nam, "GET /leaderboards?period=all");
  expect(all.body.data.rows[0]).toMatchObject({ nickname: "Mèo Code", xp: 140 });
  for (const secret of [mai.id, nam.id, "Lê Thị Mai", mai.email]) {
    expect(JSON.stringify(all.body)).not.toContain(secret);
  }
  expect((await board(mai, "?level=thpt")).rows).toEqual([]);
  expect((await api.call("GET /leaderboards")).status).toBe(401);

  await as(boss, `PUT /admin/users/${nam.id}/status`, { status: "suspended", reason: "Thử khoá" });
  expect((await board(mai)).rows.map((r) => r.nickname)).toEqual(["Mèo Code"]);
});

test("muốn lên bảng phải có biệt danh khác tên thật; bỏ biệt danh thì tự ẩn", async () => {
  const hoa = await signUp("Trần Hoa");
  for (const nickname of ["", "  tran   HOA "]) {
    const reply = await show(hoa, nickname);
    expect(reply.status).toBe(422);
    expect(reply.body.error.details[0].path).toBe("publicNickname");
  }
  const shown = await show(hoa, "Hoa Mặt Trời");
  expect(shown.body.data.student).toMatchObject({ showOnLeaderboard: true });
  const renamed = await as(hoa, "PATCH /me", { displayName: "Hoa Mặt Trời" });
  expect(renamed.body.data.student.showOnLeaderboard).toBe(false);
  await as(hoa, "PATCH /me", { displayName: "Trần Hoa", showOnLeaderboard: true });
  const cleared = await as(hoa, "PATCH /me", { publicNickname: "" });
  expect(cleared.body.data.student).toMatchObject({
    publicNickname: null,
    showOnLeaderboard: false,
  });
});

test("tìm người dùng không dấu, theo email, vai trò và trạng thái", async () => {
  const ngoc = await signUp("Đỗ Bích Ngọc");
  const find = async (query: string) =>
    userListResponseSchema.parse((await as(helper, `GET /admin/users?${query}`)).body);
  const emails = async (query: string) => (await find(query)).data.map((u) => u.email);
  expect(await emails("q=do%20bich%20ngoc")).toEqual([ngoc.email]);
  expect(await emails(`q=${ngoc.email.toUpperCase()}`)).toEqual([ngoc.email]);
  expect(await emails("q=%25")).toEqual([]);
  const teachers = await find("role=teacher");
  expect(teachers.data.map((u) => u.id)).toEqual([teacher.id]);
  expect(teachers.data[0]?.roles.sort()).toEqual(["student", "teacher"]);
  expect((await find("page=99")).data).toEqual([]);
  expect(JSON.stringify(await find("q=ngoc"))).not.toMatch(/password|hash/i);
  expect((await as(teacher, "GET /admin/users")).status).toBe(403);
});

test("khoá tài khoản: đăng xuất ngay, mở lại phải đăng nhập lại, có lý do trong nhật ký", async () => {
  const quan = await signUp("Quân");
  const status = (who: Person, id: string, value: string, reason = "Spam bình luận") =>
    as(who, `PUT /admin/users/${id}/status`, { status: value, reason });
  expect((await status(helper, quan.id, "suspended")).status).toBe(403);
  expect((await status(boss, quan.id, "suspended", "")).status).toBe(422);
  expect((await status(boss, quan.id, "deleted")).status).toBe(422);
  expect((await status(boss, boss.id, "suspended")).body.error.code).toBe("OWN_ACCOUNT");

  const locked = adminUserResponseSchema.parse((await status(boss, quan.id, "suspended")).body);
  expect(locked.data).toMatchObject({ status: "suspended" });
  expect(locked.data.actions).toEqual(["restore", "roles", "adjust_xp"]);
  expect((await as(quan, "GET /me")).status).not.toBe(200);
  const mail = await as(helper, `POST /admin/users/${quan.id}/reset-mail`);
  expect(mail.body.error.code).toBe("ACCOUNT_SUSPENDED");

  await status(boss, quan.id, "active", "Đã nhắc nhở xong");
  await status(boss, quan.id, "active", "Bấm hai lần");
  expect((await as(quan, "GET /me")).status).toBe(401);
  const refresh = await api.call("POST /auth/refresh", {
    cookie: quan.cookie,
    origin: "http://localhost:5173",
  });
  expect(refresh.status).toBe(401);

  const logs = auditListResponseSchema.parse(
    (await as(boss, `GET /admin/audit-logs?group=user&user=${quan.id}`)).body,
  );
  expect(logs.data.map((l) => [l.action, l.actor?.displayName, l.resourceName])).toEqual([
    ["user.restore", "Quản Trị", "Quân"],
    ["user.suspend", "Quản Trị", "Quân"],
  ]);
  expect(logs.data[1]?.after).toEqual({ status: "suspended", reason: "Spam bình luận" });
  expect((await as(helper, "GET /admin/audit-logs")).status).toBe(403);
});

test("đổi vai trò có hiệu lực ngay, không tự đổi vai trò của mình", async () => {
  const thu = await signUp("Thu");
  const set = (who: Person, id: string, list: string[]) =>
    as(who, `PUT /admin/users/${id}/roles`, { roles: list });
  expect((await as(thu, "GET /teacher/courses")).status).toBe(403);
  expect((await set(helper, thu.id, ["admin"])).status).toBe(403);
  expect((await set(boss, boss.id, ["student"])).body.error.code).toBe("OWN_ACCOUNT");
  expect((await set(boss, thu.id, [])).status).toBe(422);
  expect((await set(boss, thu.id, ["sieu-nhan"])).status).toBe(422);

  const reply = await set(boss, thu.id, ["teacher", "student", "teacher"]);
  expect(reply.body.data.roles).toEqual(["student", "teacher"]);
  expect((await as(thu, "GET /teacher/courses")).status).toBe(200);
  await set(boss, thu.id, ["student"]);
  expect((await as(thu, "GET /teacher/courses")).status).toBe(403);
  const { data } = (await as(boss, `GET /admin/audit-logs?user=${thu.id}`)).body;
  expect(data.map((l: { after: unknown }) => l.after)).toEqual([
    { roles: ["student"] },
    { roles: ["student", "teacher"] },
  ]);
});

test("hỗ trợ gửi được thư đặt lại mật khẩu và gỡ biệt danh, không thấy liên kết", async () => {
  const vy = await signUp("Vy");
  await show(vy, "Biệt Danh Xấu");
  await api.mails();
  const sent = await as(helper, `POST /admin/users/${vy.id}/reset-mail`);
  expect(sent.status).toBe(202);
  expect(JSON.stringify(sent.body)).not.toContain("token");
  const [mail] = await api.mails();
  expect(mail?.to).toBe(vy.email);
  expect(mail?.text).toContain("#token=");

  const cleared = await as(helper, `DELETE /admin/users/${vy.id}/nickname`);
  expect(cleared.body.data.student).toMatchObject({
    publicNickname: null,
    showOnLeaderboard: false,
  });
  expect(cleared.body.data.actions).toEqual(["send_reset"]);
});

test("điều chỉnh XP: chỉ admin, có lý do, gửi lại không cộng hai lần", async () => {
  const bao = await signUp("Bảo");
  const adjust = (who: Person, body: object) => as(who, `POST /admin/users/${bao.id}/xp`, body);
  const change = { points: -15, reason: "Thu hồi bài chép", clientRequestId: crypto.randomUUID() };
  await award(bao, 20);
  expect((await adjust(helper, change)).status).toBe(403);
  expect((await adjust(boss, { ...change, points: 0 })).status).toBe(422);
  expect((await adjust(boss, { ...change, reason: "" })).status).toBe(422);
  expect((await adjust(boss, change)).body.data.xp).toBe(5);
  expect((await adjust(boss, change)).body.data.xp).toBe(5);
  const mine = (await as(bao, "GET /me/achievements")).body.data;
  expect(mine.recent[0]).toMatchObject({
    source: "adjustment",
    points: -15,
    reason: "Thu hồi bài chép",
  });
  const logs = eq(schema.auditLogs.resourceId, bao.id);
  expect(await api.db.$count(schema.auditLogs, logs)).toBe(1);
});

test("tài khoản đã xoá thì chỉ xem được", async () => {
  const cu = await signUp("Cũ");
  await api.db.update(users).set({ status: "deleted" }).where(eq(users.id, cu.id));
  expect((await as(boss, `GET /admin/users/${cu.id}`)).body.data.actions).toEqual([]);
  const reply = await as(boss, `PUT /admin/users/${cu.id}/roles`, { roles: ["admin"] });
  expect(reply.body.error.code).toBe("ACCOUNT_DELETED");
  expect((await as(boss, `GET /admin/users/${crypto.randomUUID()}`)).status).toBe(404);
});
