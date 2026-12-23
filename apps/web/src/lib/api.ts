import {
  acceptedResponseSchema,
  apiErrorSchema,
  educationLevelsResponseSchema,
  fieldIssueSchema,
} from "@thayquyt/contracts";
import type { z } from "zod";

/** Lỗi kèm mã công khai của API để giao diện chọn câu chữ phù hợp. */
export class ApiRequestError extends Error {
  readonly code: string;
  readonly requestId: string | null;
  /** Lỗi theo từng ô nhập, khi code là VALIDATION_ERROR. */
  readonly fields: Record<string, string>;

  constructor(
    code: string,
    message: string,
    requestId: string | null = null,
    fields: Record<string, string> = {},
  ) {
    super(message);
    this.code = code;
    this.requestId = requestId;
    this.fields = fields;
  }
}

/** Giữ lỗi đầu tiên của mỗi ô. */
export function fieldErrors(issues: { path: string; message: string }[]): Record<string, string> {
  return Object.fromEntries(issues.toReversed().map((i) => [i.path, i.message]));
}

interface Options {
  method?: "GET" | "POST" | "PATCH";
  body?: unknown;
  token?: string;
  signal?: AbortSignal;
}

export async function request<T>(
  path: string,
  schema: z.ZodType<T>,
  { method = "GET", body, token, signal }: Options = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`/api/v1${path}`, {
    method,
    headers,
    signal,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const reply: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = apiErrorSchema.safeParse(reply);
    if (!parsed.success) throw new ApiRequestError("BAD_RESPONSE", "Máy chủ chưa phản hồi đúng");
    const { code, message, requestId, details } = parsed.data.error;
    const issues = fieldIssueSchema.array().safeParse(details);
    throw new ApiRequestError(code, message, requestId, fieldErrors(issues.data ?? []));
  }
  return schema.parse(reply);
}

const post = (path: string) => (body: unknown) =>
  request(path, acceptedResponseSchema, { method: "POST", body });

export const api = {
  educationLevels: async (signal?: AbortSignal) =>
    (await request("/catalog/education-levels", educationLevelsResponseSchema, { signal })).data,
  register: post("/auth/register"),
  resendVerification: post("/auth/resend-verification"),
  verifyEmail: post("/auth/verify-email"),
  forgotPassword: post("/auth/forgot-password"),
  resetPassword: post("/auth/reset-password"),
};
