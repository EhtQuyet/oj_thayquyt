import { apiErrorSchema, educationLevelsResponseSchema } from "@thayquyt/contracts";
import type { z } from "zod";

/** Lỗi kèm mã công khai của API để giao diện chọn câu chữ phù hợp. */
export class ApiRequestError extends Error {
  readonly code: string;
  readonly requestId: string | null;

  constructor(code: string, message: string, requestId: string | null = null) {
    super(message);
    this.code = code;
    this.requestId = requestId;
  }
}

async function get<T>(path: string, schema: z.ZodType<T>, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api/v1${path}`, {
    signal,
    headers: { Accept: "application/json" },
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = apiErrorSchema.safeParse(body);
    if (!parsed.success) throw new ApiRequestError("BAD_RESPONSE", "Máy chủ chưa phản hồi đúng");
    const { code, message, requestId } = parsed.data.error;
    throw new ApiRequestError(code, message, requestId);
  }
  return schema.parse(body);
}

export const api = {
  educationLevels: async (signal?: AbortSignal) =>
    (await get("/catalog/education-levels", educationLevelsResponseSchema, signal)).data,
};
