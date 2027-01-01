import {
  achievementsResponseSchema,
  adminUserResponseSchema,
  auditListResponseSchema,
  leaderboardResponseSchema,
  platformReportResponseSchema,
  type RoleCode,
  userListResponseSchema,
} from "@thayquyt/contracts";
import { awardXp, cleanExpired, schema } from "@thayquyt/db";
import { eq, sql } from "drizzle-orm";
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
  // Không để An lẫn vào bảng xếp hạng ở các bài test sau.
  await as(an, "PATCH /me", { showOnLeaderboard: false });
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

test("màu quýt: chưa chọn thì cố định theo tài khoản, chọn rồi thì hiện trên bảng; hạng kế tiếp tính đúng", async () => {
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
  expect(mine.me).toEqual({ rank: 3, score: 20, next: { rank: 2, score: 50 } });
  expect(mine.rows.find((r) => r.me)?.bugColor).toBe("tim");
  expect((await board(ly, "?level=tieu-hoc")).me?.next).toBeNull();
  // Ẩn đi để không lẫn vào các bài test sau.
  for (const who of [bi, tu, ly]) await as(who, "PATCH /me", { showOnLeaderboard: false });
});

test("bảng xếp hạng: có biệt danh thì không lộ tên thật, em tự ẩn thì không có tên", async () => {
  const [mai, nam, kin] = [await signUp("Lê Thị Mai"), await signUp("Nam"), await signUp("Kín")];
  await award(mai, 40);
  await award(nam, 40);
  await award(kin, 500);
  const old = new Date(Date.now() - 60 * 86_400_000);
  await award(mai, 100, old);
  await as(kin, "PATCH /me", { showOnLeaderboard: false });
  expect((await show(mai, "Mèo Code")).status).toBe(200);
  await show(nam, "Bọ Cạp");

  const week = await board(mai);
  expect(week.since).not.toBeNull();
  expect(week.rows.map((r) => [r.rank, r.nickname, r.xp, r.me])).toEqual([
    [1, "Bọ Cạp", 40, false],
    [1, "Mèo Code", 40, true],
  ]);
  expect(week.me).toMatchObject({ rank: 1, score: 40, next: null });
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

test("mặc định có tên trên bảng; chưa có biệt danh thì hiện tên, trùng tên thì coi như chưa đặt", async () => {
  const hoa = await signUp("Trần Hoa", undefined, "tieu-hoc");
  await award(hoa, 30);
  const names = async () => (await board(hoa, "?level=tieu-hoc")).rows.map((r) => r.nickname);
  expect(await names()).toEqual(["Trần Hoa"]);
  await as(hoa, "PATCH /me", { publicNickname: "Hoa Mặt Trời" });
  expect(await names()).toEqual(["Hoa Mặt Trời"]);
  const same = await as(hoa, "PATCH /me", { publicNickname: "  tran   HOA " });
  expect(same.body.data.student).toMatchObject({ publicNickname: null, showOnLeaderboard: true });
  expect(await names()).toEqual(["Trần Hoa"]);
  await as(hoa, "PATCH /me", { showOnLeaderboard: false });
  expect(await names()).toEqual([]);
  // Sửa thứ khác thì lựa chọn ẩn vẫn giữ nguyên.
  const kept = await as(hoa, "PATCH /me", { publicNickname: "Hoa Mặt Trời" });
  expect(kept.body.data.student.showOnLeaderboard).toBe(false);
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
  expect(locked.data.actions).toEqual(["restore", "roles", "adjust_xp", "erase"]);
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

test("số liệu nền tảng: chỉ đếm học sinh, so với kỳ trước, chỉ quản trị viên xem được", async () => {
  const read = async (days: number) =>
    platformReportResponseSchema.parse((await as(boss, `GET /admin/report?days=${days}`)).body)
      .data;
  const before = await read(7);
  const old = await signUp("Em Cũ");
  await api.db
    .update(users)
    .set({ createdAt: new Date(Date.now() - 10 * 86_400_000) })
    .where(eq(users.id, old.id));
  await signUp("Em Mới");
  await signUp("Cô Mới", "teacher");
  const after = await read(7);
  expect(after.current.newStudents).toBe(before.current.newStudents + 1);
  expect(after.previous.newStudents).toBe(before.previous.newStudents + 1);
  expect(after.current).toMatchObject({ submissions: 0, typicalSeconds: null, examSeats: 0 });
  // Đủ bảy ngày tới hôm nay theo giờ Việt Nam, ngày trống vẫn có dòng.
  expect(after.daily).toHaveLength(7);
  const today = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
  expect(after.daily.at(-1)?.day).toBe(today);
  const news = (report: typeof after) => report.daily.reduce((sum, d) => sum + d.newStudents, 0);
  expect(news(after)).toBe(news(before) + 1);
  expect((await as(helper, "GET /admin/report")).status).toBe(403);
  expect((await as(boss, "GET /admin/report?days=8")).status).toBe(422);
});

/** Mọi cột trong database trỏ tới tài khoản, đọc từ chính database nên bảng mới thêm cũng thấy. */
async function userColumns() {
  const { rows: columns } = (await api.db.execute(sql`
    select c.conrelid::regclass::text as "table", a.attname as "column"
    from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid = 'users'::regclass
  `)) as unknown as { rows: { table: string; column: string }[] };
  return columns;
}
async function tracesOf(userId: string) {
  const found: string[] = [];
  for (const { table, column } of await userColumns()) {
    const { rows } = (await api.db.execute(
      sql`select 1 from ${sql.raw(table)} where ${sql.identifier(column)} = ${userId} limit 1`,
    )) as unknown as { rows: unknown[] };
    if (rows.length > 0) found.push(`${table}.${column}`);
  }
  return found.sort();
}

test("tải dữ liệu của mình: có đủ phần của mình, giới hạn số lần, không có của người khác", async () => {
  const an = await signUp("Em An");
  await award(an, 5);
  const { status, body } = await as(an, "GET /me/data");
  expect(status).toBe(200);
  expect(body.data).toMatchObject({
    account: { email: an.email, displayName: "Em An" },
    xp: [{ points: 5 }],
  });
  expect(JSON.stringify(body)).not.toMatch(/hash|@example\.test.*@example\.test/i);
  for (let i = 0; i < 4; i++) await as(an, "GET /me/data");
  expect((await as(an, "GET /me/data")).status).toBe(429);
});

test("bảng nào giữ dữ liệu của một người thì eraseUser phải xoá", async () => {
  const owned = (await userColumns()).filter((c) => c.column === "user_id").map((c) => c.table);
  // Test này đỏ nghĩa là có bảng mới: thêm vào eraseUser và personalData, rồi mới sửa danh sách.
  expect(owned.sort()).toEqual([
    "assignment_answers",
    "assignment_grades",
    "assistant_usage",
    "attempts",
    "attendance",
    "classroom_members",
    "coin_transactions",
    "comment_reports",
    "comments",
    "contest_participants",
    "enrollments",
    "game_rounds",
    "journey_runs",
    "lesson_progress",
    "notifications",
    "pet_items",
    "pets",
    "post_likes",
    "question_awards",
    "question_checks",
    "question_reviews",
    "rating_changes",
    "refresh_sessions",
    "scratch_submissions",
    "slip_comments",
    "student_profiles",
    "submissions",
    "teacher_profiles",
    "trials",
    "user_action_tokens",
    "user_roles",
    "xp_transactions",
  ]);
});

test("xoá tài khoản: gõ đúng email, sạch mọi bảng, nhật ký vẫn còn, email dùng lại được", async () => {
  const nam = await signUp("Trần Nam");
  await award(nam, 5);
  await show(nam, "Mèo Code");
  await as(boss, `DELETE /admin/users/${nam.id}/nickname`);
  const { notifications } = schema;
  await api.db
    .insert(notifications)
    .values({ userId: nam.id, type: "grade", title: "Có điểm", body: "", link: "/" });
  const erase = (who: Person, id: string, email: string) =>
    as(who, `POST /admin/users/${id}/erase`, { email, reason: "Phụ huynh yêu cầu" });

  expect((await erase(helper, nam.id, nam.email)).status).toBe(403);
  expect((await erase(boss, nam.id, "nham@example.test")).body.error.details[0].path).toBe("email");
  expect((await erase(boss, boss.id, boss.email)).body.error.code).toBe("OWN_ACCOUNT");
  expect((await erase(boss, teacher.id, teacher.email)).body.error.code).toBe("HAS_ROLES");
  expect(await tracesOf(nam.id)).toContain("xp_transactions.user_id");

  const done = await erase(boss, nam.id, nam.email.toUpperCase());
  const { data } = adminUserResponseSchema.parse(done.body);
  expect(data).toMatchObject({ status: "deleted", student: null, xp: 0, actions: [] });
  expect(await tracesOf(nam.id)).toEqual([]);
  expect((await as(nam, "GET /me")).status).toBe(401);
  const log = await as(boss, `GET /admin/audit-logs?user=${nam.id}`);
  expect(log.body.data.map((l: { action: string }) => l.action)).toEqual([
    "user.erase",
    "user.clear_nickname",
  ]);
  expect(JSON.stringify([done.body, log.body])).not.toMatch(/Trần Nam|Mèo Code/);
  expect(JSON.stringify([done.body, log.body])).not.toContain(nam.email);
  const again = await api.call("POST /auth/register", {
    body: {
      email: nam.email,
      password: "mat-khau-thu-1",
      displayName: "Nam",
      educationLevel: "thcs",
    },
  });
  expect(again.status).toBe(201);
});

test("dọn phiên hết hạn: chỉ xoá thứ đã quá hạn từ lâu", async () => {
  const { refreshSessions } = schema;
  const lan = await signUp("Em Lan");
  const day = 86_400_000;
  const old = new Date(Date.now() - 31 * day);
  await api.db.insert(refreshSessions).values([
    { userId: lan.id, tokenHash: "cu", expiresAt: old },
    { userId: lan.id, tokenHash: "vua-het", expiresAt: new Date(Date.now() - day) },
    { userId: lan.id, tokenHash: "thu-hoi", expiresAt: new Date(Date.now() + day), revokedAt: old },
  ]);
  expect((await cleanExpired(api.db)).sessions).toBe(2);
  expect((await as(lan, "GET /me")).status).toBe(200);
});
