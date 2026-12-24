import { schema } from "@thayquyt/db";
import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { googleClient } from "./auth/google.ts";
import { notify } from "./classes/shared.ts";
import { loadConfig } from "./config.ts";
import { smtpAddress } from "./mailer.ts";
import { startTestApi, TEST_ENV, type TestApi } from "./testing.ts";

const { notifications, users } = schema;
const PASSWORD = "mat-khau-thu-1";
const codeVerifier = "v".repeat(43);

let api: TestApi;
let n = 0;
beforeAll(async () => {
  api = await startTestApi();
});
afterAll(() => api.stop());
beforeEach(() => api.counts.clear());
afterEach(() => vi.unstubAllGlobals());

const newEmail = () => `gg${++n}@example.test`;
const enter = (email: string, subject: string, name = "Lê  An", on = api) => {
  on.google.set("ma", { subject, email, name });
  return on.call("POST /auth/google", { body: { code: "ma", codeVerifier } });
};
const register = (email: string) =>
  api.call("POST /auth/register", {
    body: { email, password: PASSWORD, displayName: "Bạn Thử", educationLevel: "thpt" },
  });
const login = (email: string, password = PASSWORD) =>
  api.call("POST /auth/login", { body: { email, password } });
const row = async (email: string) =>
  (await api.db.select().from(users).where(eq(users.email, email)))[0];
const tokenIn = (text = "") => /#token=([\w-]+)/.exec(text)?.[1] ?? "";

test("lần đầu vào bằng Google thì có tài khoản học sinh, lần sau vào đúng tài khoản đó", async () => {
  const email = newEmail();
  const first = await enter(email, "s1");
  expect(first.status).toBe(200);
  expect(first.setCookie).toMatch(/HttpOnly; SameSite=Strict/);
  expect(first.body.data).toMatchObject({
    created: true,
    user: { email, displayName: "Lê An", emailVerified: true, roles: ["student"] },
  });
  // Google đổi email thì vẫn nhận ra nhờ mã cố định, và không đổi email đang dùng ở đây.
  const again = await enter(newEmail(), "s1");
  expect(again.body.data).toMatchObject({ created: false, user: { email } });
});

test("tài khoản chỉ có Google không mở được bằng mật khẩu nào, cho tới khi tự đặt", async () => {
  const email = newEmail();
  await enter(email, "s2");
  for (const guess of ["khong-phai-mat-khau-cua-ai", "null", PASSWORD]) {
    expect((await login(email, guess)).status).toBe(401);
  }
  await api.call("POST /auth/forgot-password", { body: { email } });
  const token = tokenIn((await api.mails())[0]?.text);
  await api.call("POST /auth/reset-password", { body: { token, password: PASSWORD } });
  expect((await login(email)).status).toBe(200);
});

test("email đăng ký hộ chưa xác nhận: chủ email vào bằng Google thì mật khẩu và phiên cũ bị tắt", async () => {
  const email = newEmail();
  const squatter = await register(email);
  const owner = await enter(email.toUpperCase(), "s3");
  expect(owner.body.data).toMatchObject({ created: false, user: { emailVerified: true } });
  expect((await login(email)).status).toBe(401);
  const old = { token: squatter.body.data.accessToken as string };
  expect((await api.call("GET /me", old)).status).toBe(401);
  const mine = { token: owner.body.data.accessToken as string };
  const notes = await api.call("GET /me/notifications", mine);
  expect(notes.body.data[0].title).toBe("Từ giờ bạn vào bằng Google");
});

test("email đã xác nhận thì nối Google mà giữ nguyên mật khẩu", async () => {
  const email = newEmail();
  await register(email);
  await api.db.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.email, email));
  expect((await enter(email, "s4")).body.data.created).toBe(false);
  expect((await login(email)).status).toBe(200);
  // Một tài khoản Google khác mang cùng email thì không được vào thay.
  expect((await enter(email, "s4-khac")).body.error.code).toBe("GOOGLE_MISMATCH");
});

test("từ chối: mã hỏng, tài khoản khoá, origin lạ, chưa mở đăng ký, chưa cấu hình", async () => {
  const bad = await api.call("POST /auth/google", { body: { code: "la", codeVerifier } });
  expect([bad.status, bad.body.error.code]).toEqual([400, "GOOGLE_EXPIRED"]);

  const email = newEmail();
  await enter(email, "s5");
  await api.db.update(users).set({ status: "suspended" }).where(eq(users.email, email));
  expect((await enter(email, "s5")).body.error.code).toBe("ACCOUNT_SUSPENDED");

  const body = { code: "ma", codeVerifier };
  const foreign = await api.call("POST /auth/google", { body, origin: "https://la.test" });
  expect(foreign.status).toBe(403);

  const closed = await startTestApi({ REGISTRATION_ENABLED: "false" }, api.db);
  const stranger = newEmail();
  expect((await enter(stranger, "s6", "An", closed)).body.error.code).toBe("REGISTRATION_CLOSED");
  expect(await row(stranger)).toBeUndefined();
  await closed.stop();

  const off = await startTestApi({ GOOGLE_CLIENT_ID: "", GOOGLE_CLIENT_SECRET: "" }, api.db);
  expect((await off.call("GET /auth/options")).body.data).toEqual({ googleClientId: null });
  expect((await off.call("POST /auth/google", { body })).status).toBe(404);
  await off.stop();
  expect((await api.call("GET /auth/options")).body.data.googleClientId).toBe("id-trong-test");
});

test("hai lượt tạo cùng lúc chỉ ra một tài khoản", async () => {
  const email = newEmail();
  const replies = await Promise.all([enter(email, "s7"), enter(email, "s7")]);
  expect(replies.map((r) => r.status)).toEqual([200, 200]);
  expect(await api.db.$count(users, eq(users.email, email))).toBe(1);
});

test("chỉ nhận id_token đúng nơi cấp, đúng ứng dụng, còn hạn và email đã xác nhận", async () => {
  const good = {
    iss: "https://accounts.google.com",
    aud: "ung-dung",
    exp: Date.now() / 1000 + 60,
    sub: "1",
    email: "an@example.test",
    email_verified: true,
    name: "An",
  };
  const client = googleClient({
    clientId: "ung-dung",
    clientSecret: "bi-mat",
    redirectUri: "http://localhost:5173/dang-nhap/google",
  });
  const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const asked = vi.fn();
  const ask = (claims: object) => {
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      asked(url, Object.fromEntries(init.body as URLSearchParams));
      return Response.json({ id_token: `${part({ alg: "RS256" })}.${part(claims)}.x` });
    });
    return client.identify({ code: "ma", codeVerifier });
  };
  await expect(ask(good)).resolves.toEqual({ subject: "1", email: "an@example.test", name: "An" });
  expect(asked).toHaveBeenCalledWith(
    "https://oauth2.googleapis.com/token",
    expect.objectContaining({ code: "ma", code_verifier: codeVerifier, client_secret: "bi-mat" }),
  );
  await expect(ask({ ...good, email_verified: false })).rejects.toMatchObject({ kind: "email" });
  for (const wrong of [{ iss: "https://la.test" }, { aud: "khac" }, { exp: 1 }]) {
    await expect(ask({ ...good, ...wrong })).rejects.toMatchObject({ kind: "down" });
  }
  vi.stubGlobal("fetch", async () => Response.json({ error: "invalid_grant" }, { status: 400 }));
  await expect(client.identify({ code: "x", codeVerifier })).rejects.toMatchObject({
    kind: "code",
  });
});

test("thông báo của lớp chỉ gửi thư cho người đã xác nhận email và chưa tắt", async () => {
  const verified = newEmail();
  const token = (await enter(verified, "s8")).body.data.accessToken as string;
  const plain = newEmail();
  const other = (await register(plain)).body.data.accessToken as string;
  const ids = [(await row(verified))?.id ?? "", (await row(plain))?.id ?? ""];
  const message = {
    type: "assignment" as const,
    title: "Bài mới: <b>Mảng</b>",
    body: "Hạn nộp ngày mai.",
    link: "/lop",
  };
  const send = async () => {
    await api.db.transaction((tx) => notify(tx, ids, message));
    return api.mails();
  };
  const [mail, ...rest] = await send();
  expect(rest).toHaveLength(0);
  expect(mail).toMatchObject({ to: verified, subject: message.title });
  expect(mail?.text).toContain("http://localhost:5173/lop");
  expect(mail?.html).toContain("&lt;b&gt;Mảng");
  expect(mail?.html).not.toContain("<b>Mảng");

  // Đọc trên trang trước khi thư kịp đi thì thôi không gửi.
  await api.db.transaction((tx) => notify(tx, ids, message));
  await api.call("POST /me/notifications/read", { token });
  expect(await api.mails()).toHaveLength(0);

  await api.call("PATCH /me", { token, body: { emailNotices: false } });
  expect(await send()).toHaveLength(0);
  expect(await api.db.$count(notifications, eq(notifications.userId, ids[0] ?? ""))).toBe(3);

  // Em kia xác nhận email xong thì bắt đầu nhận được thư.
  expect((await api.call("POST /me/verify-email", { token: other })).status).toBe(202);
  const link = tokenIn((await api.mails())[0]?.text);
  const verify = () => api.call("POST /auth/verify-email", { body: { token: link } });
  expect((await verify()).status).toBe(200);
  expect((await verify()).body.error.code).toBe("TOKEN_INVALID");
  expect((await api.call("GET /me", { token: other })).body.data.emailVerified).toBe(true);
  expect((await send()).map((m) => m.to)).toEqual([plain]);
});

test("thư đặt lại mật khẩu đi trước loạt thư báo của lớp", async () => {
  const email = newEmail();
  await enter(email, "s9");
  const id = (await row(email))?.id ?? "";
  const message = { type: "grade" as const, title: "Có điểm", body: "", link: "/lop" };
  await api.db.transaction((tx) => notify(tx, [id, id], message));
  await api.call("POST /auth/forgot-password", { body: { email } });
  expect((await api.mails()).map((m) => m.subject)).toEqual([
    "Đặt lại mật khẩu ThayQuyt",
    "Có điểm",
    "Có điểm",
  ]);
});

test("cấu hình: tài khoản SMTP có ký tự lạ vẫn đúng, Google thiếu một nửa thì báo tên biến", () => {
  const url = new URL(
    smtpAddress({
      SMTP_URL: "smtps://smtp.gmail.com:465",
      SMTP_USER: "an@gmail.com",
      SMTP_PASSWORD: "abcd efgh ijkl mnop",
      MAIL_FROM: "x",
    }),
  );
  expect([decodeURIComponent(url.username), url.password]).toEqual([
    "an@gmail.com",
    "abcdefghijklmnop",
  ]);
  const odd = { SMTP_URL: "smtp://thu.test:587", SMTP_USER: "u", SMTP_PASSWORD: "a%b:c@ d/" };
  expect(decodeURIComponent(new URL(smtpAddress({ ...odd, MAIL_FROM: "x" })).password)).toBe(
    odd.SMTP_PASSWORD,
  );
  expect(() => loadConfig({ ...TEST_ENV, GOOGLE_CLIENT_SECRET: "" })).toThrow(/GOOGLE_CLIENT_ID/);
});
