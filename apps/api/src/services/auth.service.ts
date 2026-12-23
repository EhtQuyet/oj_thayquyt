import {
  emailInputSchema,
  loginInputSchema,
  registerInputSchema,
  resetPasswordInputSchema,
  tokenInputSchema,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, eq, gt, isNull } from "drizzle-orm";
import type { ServiceSchema } from "moleculer";
import { actionFactory, type ClientInfo, type Meta } from "../action.ts";
import type { Dependencies } from "../app.ts";
import { accessTokens } from "../auth/access-token.ts";
import { enqueueMail } from "../auth/account-mail.ts";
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

const { refreshSessions, roles, studentProfiles, userActionTokens, userRoles, users } = schema;

const MINUTE = 60;
const HOUR = 60 * MINUTE;
// Cả phòng máy của trường thường ra mạng bằng một IP, nên hạn mức theo IP phải rộng.
const PER_IP = { login: 300, register: 150, mail: 150, token: 300 };

export const REFRESH_COOKIE = "tq_refresh";

export function authService(deps: Dependencies): ServiceSchema {
  const { config, db, limiter } = deps;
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
      loadMe(db, session.userId),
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

  const activate = (tx: Database, userId: string) =>
    tx
      .update(users)
      .set({ status: "active", emailVerifiedAt: new Date() })
      .where(and(eq(users.id, userId), eq(users.status, "pending_verification")));

  const findByEmail = async (email: string) =>
    (await db.select().from(users).where(eq(users.email, email)))[0];

  return {
    name: "auth",
    actions: {
      /** Luôn trả lời giống nhau, dù email đã có tài khoản hay chưa. */
      register: defineAction({
        access: "public",
        input: registerInputSchema,
        async handler({ input, client, meta }) {
          if (!config.REGISTRATION_ENABLED) {
            throw new AppError(403, "REGISTRATION_CLOSED", "ThayQuyt chưa mở đăng ký");
          }
          await enforceLimit(limiter, `register:ip:${client.ip}`, PER_IP.register, HOUR);
          await enforceLimit(limiter, `mail:${input.email.toLowerCase()}`, 5, HOUR);
          const levelId = await educationLevelId(db, input.educationLevel);
          const passwordHash = await hashPassword(input.password);

          await db.transaction(async (tx) => {
            const { email, displayName } = input;
            const [created] = await tx
              .insert(users)
              .values({ email, displayName, passwordHash })
              .onConflictDoNothing({ target: users.email })
              .returning({ id: users.id });
            if (created) {
              await tx
                .insert(studentProfiles)
                .values({ userId: created.id, educationLevelId: levelId });
              const [role] = await tx.select().from(roles).where(eq(roles.code, "student"));
              if (!role) throw new Error("Chưa seed vai trò student");
              await tx.insert(userRoles).values({ userId: created.id, roleId: role.id });
              await enqueueMail(tx, created.id, "user.verify_email");
              return;
            }
            // Tài khoản chưa xác minh thì chưa thuộc về ai: lần đăng ký sau thay lần trước.
            const [pending] = await tx
              .update(users)
              .set({ displayName, passwordHash })
              .where(and(eq(users.email, email), eq(users.status, "pending_verification")))
              .returning({ id: users.id });
            if (pending) {
              await tx
                .update(studentProfiles)
                .set({ educationLevelId: levelId })
                .where(eq(studentProfiles.userId, pending.id));
              await enqueueMail(tx, pending.id, "user.verify_email");
              return;
            }
            const [active] = await tx
              .select({ id: users.id })
              .from(users)
              .where(and(eq(users.email, email), eq(users.status, "active")));
            if (active) await enqueueMail(tx, active.id, "user.already_registered");
          });
          meta.$statusCode = 202;
          return { data: { status: "VERIFICATION_SENT" } };
        },
      }),

      resendVerification: defineAction({
        access: "public",
        input: emailInputSchema,
        async handler({ input, client, meta }) {
          await enforceLimit(limiter, `mail:ip:${client.ip}`, PER_IP.mail, HOUR);
          await enforceLimit(limiter, `mail:${input.email.toLowerCase()}`, 5, HOUR);
          const user = await findByEmail(input.email);
          if (user?.status === "pending_verification") {
            await enqueueMail(db, user.id, "user.verify_email");
          }
          meta.$statusCode = 202;
          return { data: { status: "VERIFICATION_SENT" } };
        },
      }),

      verifyEmail: defineAction({
        access: "public",
        input: tokenInputSchema,
        async handler({ input, client }) {
          await enforceLimit(limiter, `token:ip:${client.ip}`, PER_IP.token, HOUR);
          await db.transaction(async (tx) => {
            await activate(tx, await consumeToken(tx, input.token, "verify_email"));
          });
          return { data: { status: "VERIFIED" } };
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
          const user = await findByEmail(input.email);
          const matches = await verifyPassword(
            input.password,
            user?.passwordHash ?? (await dummyHash),
          );
          if (!user || !matches || user.status === "deleted") {
            throw new AppError(401, "INVALID_CREDENTIALS", "Email hoặc mật khẩu chưa đúng");
          }
          // Chỉ nói trạng thái tài khoản cho người biết đúng mật khẩu.
          if (user.status === "pending_verification") {
            throw new AppError(403, "EMAIL_NOT_VERIFIED", "Email chưa được xác minh");
          }
          if (user.status !== "active") {
            throw new AppError(403, "ACCOUNT_SUSPENDED", "Tài khoản đang bị khoá");
          }
          const session = await createSession(db, user.id);
          await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
          setCookie(meta, session.refreshToken, REFRESH_TTL_SECONDS);
          return sessionBody(session);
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
            await tx.update(users).set({ passwordHash }).where(eq(users.id, userId));
            // Mở được thư đặt lại mật khẩu cũng chứng minh sở hữu email.
            await activate(tx, userId);
            await tx
              .update(refreshSessions)
              .set({ revokedAt: new Date() })
              .where(and(eq(refreshSessions.userId, userId), isNull(refreshSessions.revokedAt)));
          });
          return { data: { status: "PASSWORD_CHANGED" } };
        },
      }),
    },
  };
}
