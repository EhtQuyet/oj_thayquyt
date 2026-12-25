import {
  changePasswordInputSchema,
  emailInputSchema,
  googleLoginInputSchema,
  loginInputSchema,
  registerInputSchema,
  resetPasswordInputSchema,
  verifyEmailInputSchema,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, eq, gt, isNull } from "drizzle-orm";
import type { ServiceSchema } from "moleculer";
import { actionFactory, type ClientInfo, type Meta } from "../action.ts";
import type { Dependencies } from "../app.ts";
import { accessTokens } from "../auth/access-token.ts";
import { enqueueMail } from "../auth/account-mail.ts";
import { createStudent, enterWithGoogle, revokeAllSessions } from "../auth/accounts.ts";
import { GoogleFailure } from "../auth/google.ts";
import { hashPassword, hashToken, verifyPassword } from "../auth/crypto.ts";
import { educationLevelId, loadMe } from "../auth/me.ts";
import {
  createSession,
  loadAuthUser,
  REFRESH_TTL_SECONDS,
  revokeSession,
  rotateSession,
} from "../auth/sessions.ts";
import { AppError } from "../errors.ts";
import { enforceLimit } from "../rate-limit.ts";

const { userActionTokens, users } = schema;

const MINUTE = 60;
const HOUR = 60 * MINUTE;
// Cả phòng máy của trường thường ra mạng bằng một IP, nên hạn mức theo IP phải rộng.
const PER_IP = { login: 300, register: 150, mail: 150, token: 300 };

export const REFRESH_COOKIE = "tq_refresh";

export function authService(deps: Dependencies): ServiceSchema {
  const { config, db, google, limiter, onError } = deps;
  const defineAction = actionFactory(deps);
  const tokens = accessTokens(config.AUTH_TOKEN_SECRET);
  const secure = config.NODE_ENV === "development" || config.NODE_ENV === "test" ? "" : "; Secure";
  // So sánh với hash giả khi email không tồn tại, để thời gian trả lời không tiết lộ điều đó.
  const dummyHash = hashPassword("khong-phai-mat-khau-cua-ai");

  function setCookie(meta: Meta, value: string, maxAge: number) {
    meta.$responseHeaders = {
      "Set-Cookie": `${REFRESH_COOKIE}=${value}; Path=/api/v1/auth; Max-Age=${maxAge}; HttpOnly; SameSite=Strict${secure}`,
    };
  }

  /** SameSite=Strict là lớp chính; đây là lớp thứ hai chống CSRF cho endpoint dùng cookie. */
  function assertSameOrigin({ origin }: ClientInfo) {
    if (origin !== null && origin !== config.WEB_ORIGIN) {
      throw new AppError(403, "FORBIDDEN", "Bạn không có quyền thực hiện việc này");
    }
  }

  async function sessionBody(session: { sessionId: string; userId: string }) {
    const [accessToken, user] = await Promise.all([
      tokens.sign(session),
      loadMe(db, deps.storage, session.userId),
    ]);
    return { data: { accessToken, user } };
  }

  /** Đánh dấu đã dùng và lấy chủ token trong một câu lệnh, nên hai request cùng lúc chỉ một thành công. */
  async function consumeToken(tx: Database, token: string, purpose: string): Promise<string> {
    const [used] = await tx
      .update(userActionTokens)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(userActionTokens.tokenHash, hashToken(token)),
          eq(userActionTokens.purpose, purpose),
          isNull(userActionTokens.usedAt),
          gt(userActionTokens.expiresAt, new Date()),
        ),
      )
      .returning({ userId: userActionTokens.userId });
    if (used) return used.userId;
    throw new AppError(400, "TOKEN_INVALID", "Liên kết đã hết hạn hoặc đã được dùng");
  }

  function googleError(error: unknown): unknown {
    if (!(error instanceof GoogleFailure)) return error;
    if (error.kind === "code") {
      return new AppError(400, "GOOGLE_EXPIRED", "Lượt đăng nhập Google đã hết hạn. Làm lại nhé.");
    }
    if (error.kind === "email") {
      return new AppError(
        403,
        "GOOGLE_EMAIL_UNVERIFIED",
        "Google chưa xác nhận email của tài khoản này, nên chưa dùng để đăng nhập được",
      );
    }
    onError("Đăng nhập Google hỏng", error);
    return new AppError(502, "GOOGLE_FAILED", "Chưa hỏi được Google. Thử lại sau ít phút.");
  }

  const findByLogin = async (name: string) =>
    name.includes("@")
      ? findByEmail(name)
      : (await db.select().from(users).where(eq(users.username, name)))[0];
  const findByEmail = async (email: string) =>
    (await db.select().from(users).where(eq(users.email, email)))[0];

  return {
    name: "auth",
    actions: {
      /** Tạo xong là đăng nhập luôn. Email chưa được chứng minh là của người đăng ký. */
      register: defineAction({
        access: "public",
        input: registerInputSchema,
        async handler({ input, client, meta }) {
          assertSameOrigin(client);
          if (!config.REGISTRATION_ENABLED) {
            throw new AppError(403, "REGISTRATION_CLOSED", "ThayQuyt chưa mở đăng ký");
          }
          await enforceLimit(limiter, `register:ip:${client.ip}`, PER_IP.register, HOUR);
          const { email, displayName, password, educationLevel } = input;
          const levelId = await educationLevelId(db, educationLevel);
          const passwordHash = await hashPassword(password);

          const session = await db.transaction(async (tx) => {
            const userId = await createStudent(tx, { email, displayName, passwordHash }, levelId);
            if (!userId) {
              throw new AppError(409, "EMAIL_TAKEN", "Email này đã có tài khoản", [
                { path: "email", message: "Email này đã có tài khoản" },
              ]);
            }
            return createSession(tx, userId);
          });
          setCookie(meta, session.refreshToken, REFRESH_TTL_SECONDS);
          meta.$statusCode = 201;
          return sessionBody(session);
        },
      }),

      login: defineAction({
        access: "public",
        input: loginInputSchema,
        async handler({ input, client, meta }) {
          assertSameOrigin(client);
          const email = input.email.toLowerCase();
          await enforceLimit(limiter, `login:ip:${client.ip}`, PER_IP.login, 15 * MINUTE);
          // Kèm IP để người lạ không khoá được tài khoản của học sinh từ nơi khác.
          await enforceLimit(limiter, `login:${email}:${client.ip}`, 10, 15 * MINUTE);
          const user = await findByLogin(input.email);
          const hash = user?.passwordHash ?? null;
          const matches = await verifyPassword(input.password, hash ?? (await dummyHash));
          // hash null là tài khoản chỉ vào bằng Google: khớp với hash giả không có nghĩa gì.
          if (!user || hash === null || !matches || user.status === "deleted") {
            throw new AppError(401, "INVALID_CREDENTIALS", "Tên đăng nhập hoặc mật khẩu chưa đúng");
          }
          // Chỉ nói trạng thái tài khoản cho người biết đúng mật khẩu.
          if (user.status !== "active") {
            throw new AppError(403, "ACCOUNT_SUSPENDED", "Tài khoản đang bị khoá");
          }
          const session = await createSession(db, user.id);
          await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
          setCookie(meta, session.refreshToken, REFRESH_TTL_SECONDS);
          return sessionBody(session);
        },
      }),

      options: defineAction({
        access: "public",
        handler: async () => ({
          data: { googleClientId: google ? (config.GOOGLE_CLIENT_ID ?? null) : null },
        }),
      }),

      /** Trang web tự kiểm state; ở đây đổi mã lấy danh tính rồi mở phiên như đăng nhập thường. */
      google: defineAction({
        access: "public",
        input: googleLoginInputSchema,
        async handler({ input, client, meta }) {
          assertSameOrigin(client);
          if (!google) {
            throw new AppError(404, "GOOGLE_DISABLED", "ThayQuyt chưa bật đăng nhập Google");
          }
          await enforceLimit(limiter, `login:ip:${client.ip}`, PER_IP.login, 15 * MINUTE);
          const identity = await google.identify(input).catch((error: unknown) => {
            throw googleError(error);
          });
          const { session, created } = await db.transaction(async (tx) => {
            const entered = await enterWithGoogle(tx, identity, config.REGISTRATION_ENABLED);
            await tx
              .update(users)
              .set({ lastLoginAt: new Date() })
              .where(eq(users.id, entered.userId));
            return {
              session: await createSession(tx, entered.userId),
              created: entered.created,
            };
          });
          setCookie(meta, session.refreshToken, REFRESH_TTL_SECONDS);
          const { data } = await sessionBody(session);
          return { data: { ...data, created } };
        },
      }),

      verifyEmail: defineAction({
        access: "public",
        input: verifyEmailInputSchema,
        async handler({ input, client }) {
          await enforceLimit(limiter, `token:ip:${client.ip}`, PER_IP.token, HOUR);
          await db.transaction(async (tx) => {
            const userId = await consumeToken(tx, input.token, "verify_email");
            await tx.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, userId));
          });
          return { data: { status: "EMAIL_VERIFIED" } };
        },
      }),

      refresh: defineAction({
        access: "public",
        async handler({ client, meta }) {
          assertSameOrigin(client);
          const session = client.refreshToken && (await rotateSession(db, client.refreshToken));
          if (!session || !(await loadAuthUser(db, session))) {
            throw new AppError(401, "UNAUTHENTICATED", "Bạn cần đăng nhập");
          }
          if (session.refreshToken) setCookie(meta, session.refreshToken, REFRESH_TTL_SECONDS);
          return sessionBody(session);
        },
      }),

      /** Đổi xong thì mọi máy khác bị đăng xuất, máy này nhận phiên mới. */
      changePassword: defineAction({
        access: "user",
        allowTemporary: true,
        input: changePasswordInputSchema,
        async handler({ input: { currentPassword, password }, user, client, meta }) {
          assertSameOrigin(client);
          await enforceLimit(limiter, `password:${user.id}`, 10, 15 * MINUTE);
          const [account] = await db.select().from(users).where(eq(users.id, user.id));
          const hash = account?.passwordHash;
          if (!hash) throw new AppError(409, "NO_PASSWORD", "Tài khoản này chưa có mật khẩu");
          const wrong = (path: string, message: string) =>
            new AppError(422, "VALIDATION_ERROR", message, [{ path, message }]);
          if (
            !user.mustChangePassword &&
            !(currentPassword && (await verifyPassword(currentPassword, hash)))
          ) {
            throw wrong("currentPassword", "Mật khẩu đang dùng chưa đúng");
          }
          if (await verifyPassword(password, hash)) {
            throw wrong("password", "Chọn mật khẩu khác với mật khẩu đang dùng");
          }
          const passwordHash = await hashPassword(password);
          const session = await db.transaction(async (tx) => {
            // Thầy cô vừa cấp lại mật khẩu khác thì lượt này không được đè lên.
            const [changed] = await tx
              .update(users)
              .set({ passwordHash, mustChangePassword: false })
              .where(and(eq(users.id, user.id), eq(users.passwordHash, hash)))
              .returning({ id: users.id });
            if (!changed) throw new AppError(409, "CONFLICT", "Mật khẩu vừa được đổi ở nơi khác");
            await revokeAllSessions(tx, user.id);
            return createSession(tx, user.id);
          });
          setCookie(meta, session.refreshToken, REFRESH_TTL_SECONDS);
          return sessionBody(session);
        },
      }),

      logout: defineAction({
        access: "public",
        async handler({ client, meta }) {
          assertSameOrigin(client);
          if (client.refreshToken) await revokeSession(db, client.refreshToken);
          setCookie(meta, "", 0);
          return { data: { status: "LOGGED_OUT" } };
        },
      }),

      forgotPassword: defineAction({
        access: "public",
        input: emailInputSchema,
        async handler({ input, client, meta }) {
          await enforceLimit(limiter, `mail:ip:${client.ip}`, PER_IP.mail, HOUR);
          await enforceLimit(limiter, `mail:${input.email.toLowerCase()}`, 5, HOUR);
          const user = await findByEmail(input.email);
          if (user) await enqueueMail(db, user.id, "user.reset_password");
          meta.$statusCode = 202;
          return { data: { status: "RESET_SENT" } };
        },
      }),

      resetPassword: defineAction({
        access: "public",
        input: resetPasswordInputSchema,
        async handler({ input, client }) {
          await enforceLimit(limiter, `token:ip:${client.ip}`, PER_IP.token, HOUR);
          const passwordHash = await hashPassword(input.password);
          await db.transaction(async (tx) => {
            const userId = await consumeToken(tx, input.token, "reset_password");
            // Mở được thư đặt lại mật khẩu là đã chứng minh sở hữu email.
            await tx
              .update(users)
              .set({ passwordHash, mustChangePassword: false, emailVerifiedAt: new Date() })
              .where(eq(users.id, userId));
            await revokeAllSessions(tx, userId);
          });
          return { data: { status: "PASSWORD_CHANGED" } };
        },
      }),
    },
  };
}
