import { type NewAccount, newAccountsResponseSchema, type RoleCode } from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { usernameBase } from "./classes/accounts.ts";
import { startTestApi, type TestApi } from "./testing.ts";

let api: TestApi;
let teacher: string;
let other: string;
let admin: string;
let room: string;
let n = 0;

async function signUp(role: RoleCode) {
  const email = `gv${++n}@example.test`;
  const reply = await api.call("POST /auth/register", {
    body: { email, password: "mat-khau-thu-1", displayName: "Cô An", educationLevel: "thcs" },
  });
  const [row] = await api.db.select().from(schema.roles).where(eq(schema.roles.code, role));
  const userId = reply.body.data.user.id;
  await api.db.insert(schema.userRoles).values({ userId, roleId: row?.id ?? "" });
  return reply.body.data.accessToken as string;
}
const send = (token: string, route: string, body?: unknown) => api.call(route, { token, body });
const login = (email: string, password: string) =>
  api.call("POST /auth/login", { body: { email, password } });
async function create(...names: string[]): Promise<NewAccount[]> {
  const reply = await send(teacher, `POST /teacher/classrooms/${room}/accounts`, {
    names,
    educationLevel: "tieu-hoc",
    grade: 4,
  });
  expect(reply.status).toBe(201);
  return newAccountsResponseSchema.parse(reply.body).data;
}
async function one(name: string) {
  const [account] = await create(name);
  if (!account) throw new Error("Không tạo được");
  return account;
}

beforeAll(async () => {
  api = await startTestApi();
  teacher = await signUp("teacher");
  other = await signUp("teacher");
  admin = await signUp("admin");
}, 60_000);
beforeEach(async () => {
  api.counts.clear();
  room = (await send(teacher, "POST /teacher/classrooms", { name: "Lớp 4A" })).body.data.id;
});
afterAll(() => api.stop());

test("tên tài khoản: bỏ dấu, tên gọi rồi chữ đầu họ đệm", () => {
  expect(usernameBase("Nguyễn Văn An")).toBe("annv");
  expect(usernameBase("Đỗ Thị Hồng Đào")).toBe("daodth");
  expect(usernameBase("An")).toBe("an");
  expect(usernameBase("O'Neil, J.")).toBe("jo");
  expect(usernameBase("李小龙")).toBe("hs");
});

test("tạo cả lớp: trùng tên thì thêm số, vào lớp luôn, đổi mật khẩu xong mới học được", async () => {
  const made = await create("Lê Minh Khôi", "Lê Mỹ Khôi", "Trần Thị Bình");
  expect(made.map((a) => a.username)).toEqual(["khoilm", "khoilm2", "binhtt"]);
  expect(new Set(made.map((a) => a.password)).size).toBe(3);
  const view = await send(teacher, `GET /teacher/classrooms/${room}`);
  expect(view.body.data.members.map((m: { username: string }) => m.username).sort()).toEqual([
    "binhtt",
    "khoilm",
    "khoilm2",
  ]);
  expect(JSON.stringify(view.body)).not.toContain(made[0]?.password);

  const [khoi] = made;
  const first = await login("KhoiLM", khoi?.password ?? "");
  expect(first.status).toBe(200);
  const { accessToken, user } = first.body.data;
  expect(user).toMatchObject({
    email: null,
    username: "khoilm",
    mustChangePassword: true,
    student: { grade: 4, educationLevel: { code: "tieu-hoc" } },
  });
  expect((await send(accessToken, "GET /me")).status).toBe(200);
  for (const route of ["GET /me/classrooms", "GET /me/data", "PATCH /me"]) {
    expect(
      (await send(accessToken, route, route.startsWith("GET") ? undefined : {})).body.error.code,
    ).toBe("PASSWORD_CHANGE_REQUIRED");
  }
  // Giữ nguyên mật khẩu trên phiếu thì coi như chưa đổi.
  const kept = await send(accessToken, "POST /me/password", { password: khoi?.password });
  expect(kept.status).toBe(422);
  const changed = await send(accessToken, "POST /me/password", { password: "meo-cua-khoi" });
  expect(changed.body.data.user.mustChangePassword).toBe(false);
  expect(changed.setCookie).toContain("tq_refresh=");
  expect((await send(accessToken, "GET /me")).status).toBe(401);
  const now = changed.body.data.accessToken;
  expect((await send(now, "GET /me/classrooms")).body.data).toHaveLength(1);
  expect((await login("khoilm", khoi?.password ?? "")).status).toBe(401);
  expect((await login("khoilm", "meo-cua-khoi")).status).toBe(200);

  // Từ lần sau thì phải gõ mật khẩu đang dùng.
  for (const currentPassword of [undefined, "sai-bet"]) {
    const reply = await send(now, "POST /me/password", { currentPassword, password: "mat-khau-9" });
    expect(reply.body.error.details[0].path).toBe("currentPassword");
  }
  // Không có email thì không có gì để gửi tới.
  expect((await send(now, "POST /me/verify-email")).body.error.code).toBe("NO_EMAIL");
});

test("tạo hỏng giữa chừng thì không còn tài khoản nào sót lại", async () => {
  const before = await api.db.$count(schema.users);
  await api.db.insert(schema.classroomMembers).values(
    (
      await api.db
        .insert(schema.users)
        .values(
          Array.from({ length: 199 }, (_, i) => ({ email: `day${i}@e.test`, displayName: "Đầy" })),
        )
        .returning({ userId: schema.users.id })
    ).map((row) => ({ ...row, classroomId: room })),
  );
  const reply = await send(teacher, `POST /teacher/classrooms/${room}/accounts`, {
    names: ["Vừa Đủ", "Quá Chỗ"],
    educationLevel: "thcs",
    grade: null,
  });
  expect(reply.body.error.code).toBe("CLASS_FULL");
  expect(await api.db.$count(schema.users)).toBe(before + 199);
});

test("giáo viên khác không tạo, không cấp lại được", async () => {
  const an = await one("Phạm Hoài An");
  const body = { names: ["Ai Đó"], educationLevel: "thcs", grade: null };
  expect((await send(other, `POST /teacher/classrooms/${room}/accounts`, body)).status).toBe(404);
  const reset = (id: string) => `POST /teacher/classrooms/${id}/members/${an.id}/password`;
  expect((await send(other, reset(room))).status).toBe(404);

  // Thêm em này vào lớp của mình cũng không chiếm được tài khoản, và không thấy tên tài khoản.
  const mine = (await send(other, "POST /teacher/classrooms", { name: "Lớp khác" })).body.data.id;
  const added = await send(other, `POST /teacher/classrooms/${mine}/members`, {
    email: an.username,
  });
  expect(added.body.data.members).toEqual([
    { id: an.id, displayName: "Phạm Hoài An", username: null },
  ]);
  expect((await send(other, reset(mine))).status).toBe(404);
});

test("cấp lại mật khẩu: phiên cũ mất, phải đổi lại; tài khoản có email thì không cấp được", async () => {
  const an = await one("Vũ Bảo An");
  const token = (await login(an.username, an.password)).body.data.accessToken;
  const mine = (await send(token, "POST /me/password", { password: "cua-rieng-em" })).body.data;
  const route = `POST /teacher/classrooms/${room}/members/${an.id}/password`;
  const { data } = (await send(teacher, route)).body;
  expect(data).toMatchObject({ id: an.id, username: an.username });
  expect((await send(mine.accessToken, "GET /me")).status).toBe(401);
  expect((await login(an.username, "cua-rieng-em")).status).toBe(401);
  const again = await login(an.username, data.password);
  expect(again.body.data.user.mustChangePassword).toBe(true);

  const email = `hs${++n}@example.test`;
  const own = await api.call("POST /auth/register", {
    body: { email, password: "mat-khau-thu-1", displayName: "Em Lan", educationLevel: "thcs" },
  });
  const lan = own.body.data.user.id;
  await send(teacher, `POST /teacher/classrooms/${room}/members`, { email });
  const refused = await send(teacher, `POST /teacher/classrooms/${room}/members/${lan}/password`);
  expect(refused.status).toBe(404);
  expect((await login(email, "mat-khau-thu-1")).status).toBe(200);
});

test("quản trị viên: tìm và xoá bằng tên tài khoản, không gửi thư được", async () => {
  const an = await one("Đinh Gia Phúc");
  const found = await send(admin, `GET /admin/users?q=${an.username}`);
  expect(found.body.data).toMatchObject([{ email: null, username: an.username }]);
  const view = await send(admin, `GET /admin/users/${an.id}`);
  expect(view.body.data.actions).not.toContain("send_reset");
  const path = `POST /admin/users/${an.id}/erase`;
  const wrong = await send(admin, path, { email: "ai-khac", reason: "Phụ huynh yêu cầu" });
  expect(wrong.status).toBe(422);
  const gone = await send(admin, path, { email: an.username, reason: "Phụ huynh yêu cầu" });
  expect(gone.body.data).toMatchObject({ status: "deleted", username: null });
  expect((await login(an.username, an.password)).status).toBe(401);
});
