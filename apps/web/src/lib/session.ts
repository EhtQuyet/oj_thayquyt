import {
  acceptedResponseSchema,
  type ChangePasswordInput,
  type GoogleLoginInput,
  type LoginInput,
  type Me,
  meResponseSchema,
  personalDataResponseSchema,
  type RegisterInput,
  sessionResponseSchema,
  type UpdateMeInput,
} from "@thayquyt/contracts";
import { useSyncExternalStore } from "react";
import type { z } from "zod";
import { ApiRequestError, type Method, request } from "./api.ts";

/** "error": chưa biết đã đăng nhập hay chưa vì không hỏi được máy chủ. */
export type Session =
  { status: "loading" } | { status: "guest" } | { status: "error" } | { status: "user"; user: Me };

let session: Session = { status: "loading" };
// Access token chỉ nằm trong bộ nhớ; refresh token nằm trong cookie httpOnly mà JavaScript không đọc được.
let accessToken: string | undefined;
let restoring: Promise<void> | null = null;
const listeners = new Set<() => void>();

function set(next: Session, token?: string) {
  session = next;
  accessToken = token;
  for (const notify of listeners) notify();
}

const isUnauthenticated = (error: unknown) =>
  error instanceof ApiRequestError && error.code === "UNAUTHENTICATED";

/** Lấy lại phiên từ cookie. Nhiều nơi gọi cùng lúc vẫn chỉ gửi một request. */
export function restoreSession(): Promise<void> {
  restoring ??= request("/auth/refresh", sessionResponseSchema, { method: "POST" })
    .then(
      ({ data }) => set({ status: "user", user: data.user }, data.accessToken),
      (error: unknown) => set({ status: isUnauthenticated(error) ? "guest" : "error" }),
    )
    .finally(() => {
      restoring = null;
    });
  return restoring;
}

async function start(path: string, body: unknown) {
  // Đợi lần khôi phục đang chạy, để kết quả của nó không đè lên phiên mới.
  await restoring;
  const { data } = await request(path, sessionResponseSchema, { method: "POST", body });
  set({ status: "user", user: data.user }, data.accessToken);
  return data;
}

export const login = (input: LoginInput) => start("/auth/login", input);
/** Trả true khi Google vừa mở tài khoản mới. */
export const loginWithGoogle = async (input: GoogleLoginInput) =>
  (await start("/auth/google", input)).created === true;
/** Đăng ký xong là đã đăng nhập. */
export const register = (input: RegisterInput) => start("/auth/register", input);

export async function logout(): Promise<void> {
  await restoring;
  await request("/auth/logout", acceptedResponseSchema, { method: "POST" });
  set({ status: "guest" });
}

/** Gọi API cần đăng nhập. Access token hết hạn thì làm mới rồi thử lại một lần. */
export async function authorized<T>(
  path: string,
  schema: z.ZodType<T>,
  options: { method: Method; body?: unknown; timeoutMs?: number },
): Promise<T> {
  try {
    return await request(path, schema, { ...options, token: accessToken });
  } catch (error) {
    if (!isUnauthenticated(error)) throw error;
    await restoreSession();
    if (!accessToken) throw error;
    return request(path, schema, { ...options, token: accessToken });
  }
}

export async function updateMe(input: UpdateMeInput): Promise<void> {
  const { data } = await authorized("/me", meResponseSchema, { method: "PATCH", body: input });
  set({ status: "user", user: data }, accessToken);
}

/** Máy chủ thu hồi mọi phiên cũ và mở phiên mới cho máy này. */
export async function changePassword(input: ChangePasswordInput): Promise<void> {
  const { data } = await authorized("/me/password", sessionResponseSchema, {
    method: "POST",
    body: input,
  });
  set({ status: "user", user: data.user }, data.accessToken);
}

/** Gửi thư xác nhận tới email của người đang đăng nhập. */
export const sendVerification = () =>
  authorized("/me/verify-email", acceptedResponseSchema, { method: "POST" });

/** Mọi thứ ThayQuyt giữ về người đang đăng nhập. */
export const myData = async () =>
  (await authorized("/me/data", personalDataResponseSchema, { method: "GET" })).data;

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => void listeners.delete(notify);
}

export const useSession = () => useSyncExternalStore(subscribe, () => session);
