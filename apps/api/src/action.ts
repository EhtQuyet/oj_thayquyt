import type { RoleCode } from "@thayquyt/contracts";
import type { Readable } from "node:stream";
import type { ActionSchema, Context } from "moleculer";
import { z } from "zod";
import type { Dependencies } from "./app.ts";
import { accessTokens } from "./auth/access-token.ts";
import { type AuthUser, loadAuthUser } from "./auth/sessions.ts";
import { AppError } from "./errors.ts";

/** Thông tin gateway rút ra từ request. Không có gì ở đây là đã được xác thực. */
export interface ClientInfo {
  ip: string;
  origin: string | null;
  accessToken: string | null;
  refreshToken: string | null;
}

export interface Meta {
  client: ClientInfo;
  $statusCode?: number;
  $responseType?: string;
  $responseHeaders?: Record<string, unknown>;
}

/**
 * "public": ai cũng gọi được. "anyone": cũng vậy, nhưng đã đăng nhập thì biết là ai. "user": đã đăng nhập. Mảng: có ít nhất một vai trò trong danh sách.
 * Vai trò admin luôn qua được, kể cả khi không có tên trong mảng.
 */
export type Access = "public" | "anyone" | "user" | RoleCode[];

type Viewer<A extends Access> = A extends "public"
  ? null
  : A extends "anyone"
    ? AuthUser | null
    : AuthUser;

interface Definition<A extends Access, S extends z.ZodType> {
  access: A;
  /** Gọi được cả khi chưa đổi mật khẩu tạm. */
  allowTemporary?: boolean;
  /** Mặc định 10 giây. */
  timeout?: number;
  input?: S;
  handler(args: {
    input: z.output<S>;
    user: Viewer<A>;
    client: ClientInfo;
    meta: Meta;
    /** Thân request chưa đọc, chỉ có ở route nhận tệp. */
    stream: Readable | undefined;
  }): Promise<unknown>;
}

/** Mã môn nằm ở nhiều bảng; khoá ngoại là chỗ kiểm tra chung cho tất cả. */
function unknownSubject(error: unknown) {
  const root = error instanceof Error ? (error.cause ?? error) : null;
  const constraint = root && typeof root === "object" && "constraint" in root && root.constraint;
  return typeof constraint === "string" && constraint.endsWith("_subject_subjects_code_fk")
    ? new AppError(422, "VALIDATION_ERROR", "Dữ liệu không hợp lệ", [
        { path: "subject", message: "Môn này không còn nữa, chọn môn khác" },
      ])
    : null;
}

/** Action tạo bằng defineAction có đánh dấu này; test kiểm tra mọi endpoint đều có. */
export const GUARDED = "guarded";

/**
 * Cách duy nhất để tạo action mở ra ngoài: bắt buộc khai báo quyền, và kiểm tra quyền trước dữ liệu
 * để người lạ không dò được cấu trúc đầu vào.
 */
export function actionFactory({ config, db }: Pick<Dependencies, "config" | "db">) {
  const tokens = accessTokens(config.AUTH_TOKEN_SECRET);

  return function defineAction<const A extends Access, S extends z.ZodType = z.ZodUnknown>(
    definition: Definition<A, S>,
  ): ActionSchema {
    const { access, input } = definition;
    return {
      [GUARDED]: true,
      ...(definition.timeout && { timeout: definition.timeout }),
      async handler(ctx: Context<unknown, Meta>) {
        const { client } = ctx.meta;
        let user: AuthUser | null = null;
        // Khách không gửi token. Token hỏng thì vẫn báo 401, để web xin token mới rồi hỏi lại.
        if (access !== "public" && !(access === "anyone" && client.accessToken === null)) {
          const claims = client.accessToken ? await tokens.verify(client.accessToken) : null;
          user = claims && (await loadAuthUser(db, claims));
          if (!user) throw new AppError(401, "UNAUTHENTICATED", "Bạn cần đăng nhập");
          if (user.mustChangePassword && !definition.allowTemporary) {
            throw new AppError(403, "PASSWORD_CHANGE_REQUIRED", "Đặt mật khẩu mới trước đã nhé");
          }
          const roles = user.roles;
          if (
            Array.isArray(access) &&
            ![...access, "admin" as const].some((role) => roles.includes(role))
          ) {
            throw new AppError(403, "FORBIDDEN", "Bạn không có quyền thực hiện việc này");
          }
        }
        const parsed = (input ?? z.unknown()).safeParse(ctx.params);
        if (!parsed.success) {
          const details = parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          }));
          throw new AppError(422, "VALIDATION_ERROR", "Dữ liệu không hợp lệ", details);
        }
        const work = definition.handler({
          input: parsed.data as z.output<S>,
          user: user as Viewer<A>,
          client,
          meta: ctx.meta,
          stream: (ctx as unknown as { stream?: Readable }).stream,
        });
        return work.catch((error: unknown) => {
          throw unknownSubject(error) ?? error;
        });
      },
    } as ActionSchema;
  };
}
