import { meSchema, type RoleCode } from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { eq } from "drizzle-orm";
import type { IncomingMessage } from "node:http";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { actionFactory, GUARDED, type Meta } from "./action.ts";
import { hashPassword, verifyPassword } from "./auth/crypto.ts";
import { ALIASES, clientIp } from "./services/gateway.service.ts";
import { startTestApi, TEST_ENV, type TestApi, WEB_ORIGIN } from "./testing.ts";
import { loadConfig } from "./config.ts";

const { refreshSessions, roles, userActionTokens, userRoles, users, outboxEvents } = schema;
const PASSWORD = "mat-khau-thu-1";
const NEW_PASSWORD = "mat-khau-moi-2";

let api: TestApi;
let n = 0;
beforeAll(async () => {
  api = await startTestApi();
});
afterAll(() => api.stop());
beforeEach(() => api.counts.clear());

const newEmail = () => `hs${++n}@example.test`;
const tokenIn = (text = "") => /#token=([\w-]+)/.exec(text)?.[1] ?? "";

const register = (email: string, password = PASSWORD) =>
  api.call("POST /auth/register", {
    body: { email, password, displayName: "Bạn Thử", educationLevel: "thcs" },
  });
async function activeUser() {
  const email = newEmail();
  expect((await register(email)).status).toBe(201);
  return email;
}
async function resetToken(email: string) {
  await api.call("POST /auth/forgot-password", { body: { email } });
  return tokenIn((await api.mails())[0]?.text);
}
const login = (email: string, password = PASSWORD) =>
  api.call("POST /auth/login", { body: { email, password } });
async function signedIn() {
  const email = await activeUser();
  const reply = await login(email);
  expect(reply.status).toBe(200);
  const { accessToken: token, user } = reply.body.data;
  return { email, token: token as string, id: user.id as string, cookie: reply.cookie };
}

test("đăng ký xong vào học luôn, xem và sửa hồ sơ", async () => {
  const email = newEmail();
  const reply = await register(email);
  expect(reply.status).toBe(201);
  expect(reply.setCookie).toMatch(/HttpOnly; SameSite=Strict/);
  expect(await api.mails()).toHaveLength(0);

  const auth = { token: reply.body.data.accessToken };
  const me = meSchema.parse((await api.call("GET /me", auth)).body.data);
  expect(me).toMatchObject({ email, roles: ["student"], student: { grade: null } });
  expect((await login(email.toUpperCase())).status).toBe(200);

  const changed = await api.call("PATCH /me", {
    ...auth,
    body: { displayName: "Tên Mới", grade: 8, publicNickname: "  ", roles: ["admin"], id: "x" },
  });
  expect(changed.body.data).toMatchObject({
    id: me.id,
    displayName: "Tên Mới",
    roles: ["student"],
    student: { grade: 8, publicNickname: null },
  });
});

test("email đã có tài khoản thì báo tại ô email và không đổi mật khẩu", async () => {
  const email = await activeUser();
  const reply = await register(email.toUpperCase(), NEW_PASSWORD);
  expect([reply.status, reply.body.error.code, reply.cookie]).toEqual([409, "EMAIL_TAKEN", null]);
  expect(reply.body.error.details[0].path).toBe("email");
  expect((await login(email, NEW_PASSWORD)).status).toBe(401);
  expect((await login(email)).status).toBe(200);
});

test("hai lượt đăng ký cùng email cùng lúc chỉ một lượt thành công", async () => {
  const email = newEmail();
  const both = await Promise.all([register(email), register(email.toUpperCase())]);
  expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
});

test("database không giữ token hay mật khẩu dạng đọc được", async () => {
  const token = await resetToken(await activeUser());
  expect(token.length).toBeGreaterThan(30);
  const dump = JSON.stringify([
    await api.db.select().from(userActionTokens),
    await api.db.select().from(outboxEvents),
    await api.db.select().from(users),
  ]);
  expect(dump).not.toContain(token);
  expect(dump).not.toContain(PASSWORD);
});

test("email lạ và mật khẩu sai nhận cùng một lỗi", async () => {
  const email = await activeUser();
  const [wrong, unknown] = [await login(email, "sai-mat-khau"), await login(newEmail())];
  expect(wrong.status).toBe(401);
  expect({ ...wrong.body.error, requestId: "" }).toEqual({ ...unknown.body.error, requestId: "" });
});

test("quên mật khẩu: không lộ email, liên kết dùng một lần, mọi phiên bị thu hồi", async () => {
  const user = await signedIn();
  const forgot = (email: string) => api.call("POST /auth/forgot-password", { body: { email } });
  expect((await forgot(newEmail())).body).toEqual((await forgot(user.email)).body);
  const mails = await api.mails();
  expect(mails).toHaveLength(1);

  const body = { token: tokenIn(mails[0]?.text), password: NEW_PASSWORD };
  const both = await Promise.all([
    api.call("POST /auth/reset-password", { body }),
    api.call("POST /auth/reset-password", { body }),
  ]);
  expect(both.map((r) => r.status).sort()).toEqual([200, 400]);

  expect((await api.call("GET /me", user)).status).toBe(401);
  expect((await api.call("POST /auth/refresh", { cookie: user.cookie })).status).toBe(401);
  expect((await login(user.email)).status).toBe(401);
  expect((await login(user.email, NEW_PASSWORD)).status).toBe(200);
});

test("liên kết hết hạn bị từ chối", async () => {
  const token = await resetToken(await activeUser());
  await api.db.update(userActionTokens).set({ expiresAt: new Date(Date.now() - 1000) });
  const body = { token, password: NEW_PASSWORD };
  expect((await api.call("POST /auth/reset-password", { body })).status).toBe(400);
});

test("refresh xoay token; dùng lại token cũ thì thu hồi cả phiên", async () => {
  const user = await signedIn();
  const first = await api.call("POST /auth/refresh", { cookie: user.cookie });
  expect(first.status).toBe(200);
  expect(first.cookie).not.toBe(user.cookie);

  // Hai tab cùng làm mới: tab chậm vẫn vào được nhưng không nhận cookie.
  const slow = await api.call("POST /auth/refresh", { cookie: user.cookie });
  expect([slow.status, slow.cookie]).toEqual([200, null]);

  const long = new Date(Date.now() - 60_000);
  await api.db
    .update(refreshSessions)
    .set({ rotatedAt: long })
    .where(eq(refreshSessions.userId, user.id));
  expect((await api.call("POST /auth/refresh", { cookie: user.cookie })).status).toBe(401);
  expect((await api.call("POST /auth/refresh", { cookie: first.cookie })).status).toBe(401);
  expect((await api.call("GET /me", user)).status).toBe(401);
});

test("đăng xuất có hiệu lực ngay với access token", async () => {
  const user = await signedIn();
  const out = await api.call("POST /auth/logout", { cookie: user.cookie });
  expect(out.setCookie).toContain("Max-Age=0");
  expect((await api.call("GET /me", user)).status).toBe(401);
});

test("khoá tài khoản có hiệu lực ngay", async () => {
  const user = await signedIn();
  await api.db.update(users).set({ status: "suspended" }).where(eq(users.id, user.id));
  expect((await api.call("GET /me", user)).status).toBe(401);
  expect((await api.call("POST /auth/refresh", { cookie: user.cookie })).status).toBe(401);
  expect((await login(user.email)).body.error.code).toBe("ACCOUNT_SUSPENDED");
});

test("endpoint dùng cookie từ chối origin lạ", async () => {
  const user = await signedIn();
  const evil = { cookie: user.cookie, origin: "https://la.example" };
  expect((await api.call("POST /auth/refresh", evil)).status).toBe(403);
  expect((await api.call("POST /auth/logout", evil)).status).toBe(403);
  const ok = await api.call("POST /auth/refresh", { ...evil, origin: WEB_ORIGIN });
  expect(ok.status).toBe(200);
});

test("dò mật khẩu bị chặn", async () => {
  const email = await activeUser();
  for (let i = 0; i < 10; i++) await login(email, "sai-mat-khau");
  const blocked = await login(email);
  expect([blocked.status, blocked.body.error.code]).toEqual([429, "RATE_LIMITED"]);
});

test("dữ liệu sai trả lỗi theo từng ô", async () => {
  const body = { email: "sai", password: "ngan", displayName: " ", educationLevel: "thcs" };
  const { status, body: reply } = await api.call("POST /auth/register", { body });
  expect(status).toBe(422);
  const paths = reply.error.details.map((d: { path: string }) => d.path);
  expect(new Set(paths)).toEqual(new Set(["email", "password", "displayName"]));
  const level = await api.call("POST /auth/register", {
    body: { email: newEmail(), password: PASSWORD, displayName: "Thử", educationLevel: "dai-hoc" },
  });
  expect(level.body.error.details[0].path).toBe("educationLevel");
});

test("đóng đăng ký thì không tạo tài khoản", async () => {
  const closed = await startTestApi({ REGISTRATION_ENABLED: "false" }, api.db);
  const before = await api.db.$count(users);
  const body = {
    email: newEmail(),
    password: PASSWORD,
    displayName: "Thử",
    educationLevel: "thcs",
  };
  const reply = await closed.call("POST /auth/register", { body });
  expect(reply.body.error.code).toBe("REGISTRATION_CLOSED");
  expect(await api.db.$count(users)).toBe(before);
  await closed.stop();
});

test("gửi thư lỗi thì giữ lại để thử tiếp", async () => {
  const email = await activeUser();
  await api.call("POST /auth/forgot-password", { body: { email } });
  const failing = () => Promise.reject(new Error("SMTP hỏng"));
  expect(await api.mails(failing)).toHaveLength(0);
  expect(await api.mails()).toHaveLength(0);
  await api.db.update(outboxEvents).set({ availableAt: new Date() });
  expect(await api.mails()).toHaveLength(1);
});

test("mọi endpoint đều khai báo quyền, và endpoint riêng tư từ chối người lạ", async () => {
  const guarded = new Set(
    api.broker.services.flatMap((s) =>
      Object.entries(s.schema.actions ?? {})
        .filter(([, a]) => typeof a === "object" && a && GUARDED in a)
        .map(([name]) => `${s.name}.${name}`),
    ),
  );
  expect(
    Object.values(ALIASES).filter((name) => !guarded.has(name.replace("stream:", ""))),
  ).toEqual([]);

  const open =
    /^((GET health|GET catalog|POST auth)\/|POST client-errors$|GET (posts|papers)(\/:id)?$|GET (problems|scratch\/activities)(\/:slug)?$|GET (judge\/status|auth\/options)$)/;
  // Bảng tin mở cho khách, nhưng token hỏng thì vẫn báo hết phiên chứ không coi là khách.
  expect((await api.call("GET /posts", { token: "rac" })).status).toBe(401);
  const closed = Object.keys(ALIASES).filter((route) => !open.test(route));
  expect(closed.length).toBeGreaterThan(0);
  for (const route of closed) {
    const path = route.replace(" ", " /").replace(/:\w+/g, crypto.randomUUID());
    for (const token of [undefined, "rac", "eyJhbGciOiJub25lIn0.eyJzdWIiOiJ4In0."]) {
      const reply = await api.call(path, { token, body: route.startsWith("GET") ? undefined : {} });
      expect([route, reply.status]).toEqual([route, 401]);
    }
  }
});

test("action giới hạn vai trò chỉ mở cho vai trò đó", async () => {
  const user = await signedIn();
  const defineAction = actionFactory({
    config: loadConfig(TEST_ENV),
    db: api.db,
  });
  const action = defineAction({
    access: ["teacher", "admin"],
    handler: async ({ user: { roles: owned } }) => owned satisfies RoleCode[],
  });
  const run = action.handler as (ctx: { params: unknown; meta: Meta }) => Promise<unknown>;
  const client = { ip: "", origin: null, refreshToken: null, accessToken: user.token };
  const call = () => run({ params: {}, meta: { client } });

  await expect(call()).rejects.toMatchObject({ code: 403 });
  const [teacher] = await api.db.select().from(roles).where(eq(roles.code, "teacher"));
  await api.db.insert(userRoles).values({ userId: user.id, roleId: teacher?.id ?? "" });
  await expect(call()).resolves.toContain("teacher");
});

test("admin qua được cả action không nhắc tới admin", async () => {
  const user = await signedIn();
  const defineAction = actionFactory({
    config: loadConfig(TEST_ENV),
    db: api.db,
  });
  const action = defineAction({ access: ["exam_manager"], handler: async () => "ok" });
  const run = action.handler as (ctx: { params: unknown; meta: Meta }) => Promise<unknown>;
  const client = { ip: "", origin: null, refreshToken: null, accessToken: user.token };
  const call = () => run({ params: {}, meta: { client } });

  await expect(call()).rejects.toMatchObject({ code: 403 });
  const [admin] = await api.db.select().from(roles).where(eq(roles.code, "admin"));
  await api.db.insert(userRoles).values({ userId: user.id, roleId: admin?.id ?? "" });
  await expect(call()).resolves.toBe("ok");
});

test("mật khẩu có dấu khớp dù bàn phím gửi dạng tổ hợp hay dựng sẵn", async () => {
  const hash = await hashPassword("mật khẩu".normalize("NFD"));
  expect(await verifyPassword("mật khẩu".normalize("NFC"), hash)).toBe(true);
  expect(await verifyPassword("mat khau", hash)).toBe(false);
});

test("IP lấy từ proxy tin cậy, không tin phần client tự đặt", () => {
  const req = {
    socket: { remoteAddress: "10.0.0.1" },
    headers: { "x-forwarded-for": "1.1.1.1, 2.2.2.2" },
  } as unknown as IncomingMessage;
  expect(clientIp(req, 0)).toBe("10.0.0.1");
  expect(clientIp(req, 1)).toBe("2.2.2.2");
  expect(clientIp(req, 5)).toBe("10.0.0.1");
});
