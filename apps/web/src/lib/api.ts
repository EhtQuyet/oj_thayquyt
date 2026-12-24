import {
  acceptedResponseSchema,
  apiErrorSchema,
  courseDetailResponseSchema,
  courseListResponseSchema,
  educationLevelsResponseSchema,
  fieldIssueSchema,
  signInOptionsResponseSchema,
} from "@thayquyt/contracts";
import type { z } from "zod";

interface Issue {
  path: string;
  message: string;
}

/** Lỗi kèm mã công khai của API để giao diện chọn câu chữ phù hợp. */
export class ApiRequestError extends Error {
  readonly code: string;
  readonly requestId: string | null;
  /** Lỗi theo từng ô nhập, khi code là VALIDATION_ERROR. */
  readonly fields: Record<string, string>;
  readonly issues: Issue[];

  constructor(
    code: string,
    message: string,
    requestId: string | null = null,
    issues: Issue[] = [],
  ) {
    super(message);
    this.code = code;
    this.requestId = requestId;
    this.issues = issues;
    this.fields = fieldErrors(issues);
  }
}

/** Giữ lỗi đầu tiên của mỗi ô. */
export function fieldErrors(issues: Issue[]): Record<string, string> {
  return Object.fromEntries(issues.toReversed().map((i) => [i.path, i.message]));
}

export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface Options {
  method?: Method;
  body?: unknown;
  token?: string;
  signal?: AbortSignal;
  /** Hạn chờ riêng của việc lâu hơn bình thường. */
  timeoutMs?: number;
}

/** Máy chủ treo thì sau chừng này báo lỗi, không để nút "Đang gửi" đứng mãi. */
const TIMEOUT_MS = 20_000;
/** Tệp 10 MB qua mạng trường yếu cần lâu hơn nhiều. */
const UPLOAD_TIMEOUT_MS = 180_000;

export async function request<T>(
  path: string,
  schema: z.ZodType<T>,
  { method = "GET", body, token, signal, timeoutMs }: Options = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const isFile = body instanceof Blob;
  if (body !== undefined) {
    headers["Content-Type"] = isFile ? "application/octet-stream" : "application/json";
  }
  if (token) headers.Authorization = `Bearer ${token}`;
  const limit = AbortSignal.timeout(timeoutMs ?? (isFile ? UPLOAD_TIMEOUT_MS : TIMEOUT_MS));
  const response = await fetch(`/api/v1${path}`, {
    method,
    headers,
    signal: signal ? AbortSignal.any([signal, limit]) : limit,
    body: body === undefined || isFile ? body : JSON.stringify(body),
  });
  const reply: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = apiErrorSchema.safeParse(reply);
    if (!parsed.success) throw new ApiRequestError("BAD_RESPONSE", "Máy chủ chưa phản hồi đúng");
    const { code, message, requestId, details } = parsed.data.error;
    const issues = fieldIssueSchema.array().safeParse(details);
    throw new ApiRequestError(code, message, requestId, issues.data ?? []);
  }
  return schema.parse(reply);
}

/** Đổi lỗi "không tìm thấy" thành null để trang hiện lời nhắn riêng. */
export async function orNull<T>(reply: Promise<T>): Promise<T | null> {
  try {
    return await reply;
  } catch (error) {
    if (error instanceof ApiRequestError && error.code === "NOT_FOUND") return null;
    throw error;
  }
}

const post = (path: string) => (body: unknown) =>
  request(path, acceptedResponseSchema, { method: "POST", body });

export const api = {
  educationLevels: async (signal?: AbortSignal) =>
    (await request("/catalog/education-levels", educationLevelsResponseSchema, { signal })).data,
  courses: (query: URLSearchParams, signal?: AbortSignal) =>
    request(`/catalog/courses?${query}`, courseListResponseSchema, { signal }),
  /** null khi khoá không tồn tại hoặc chưa xuất bản. */
  course: async (slug: string, signal?: AbortSignal) => {
    const path = `/catalog/courses/${encodeURIComponent(slug)}`;
    return (await orNull(request(path, courseDetailResponseSchema, { signal })))?.data ?? null;
  },
  googleClientId: async (signal?: AbortSignal) =>
    (await request("/auth/options", signInOptionsResponseSchema, { signal })).data.googleClientId,
  verifyEmail: post("/auth/verify-email"),
  forgotPassword: post("/auth/forgot-password"),
  resetPassword: post("/auth/reset-password"),
};
