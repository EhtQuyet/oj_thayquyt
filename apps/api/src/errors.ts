import type { ApiError } from "@thayquyt/contracts";
import { Errors } from "moleculer";

/** Lỗi có chủ ý: code, message và details được trả nguyên cho client. */
export class AppError extends Errors.MoleculerError {
  readonly details: unknown[];

  constructor(status: number, code: string, message: string, details: unknown[] = []) {
    super(message, status, code);
    this.details = details;
  }
}

/**
 * Thông tin lỗi được phép ghi log. Drizzle gắn tham số truy vấn vào message và PostgreSQL gắn
 * giá trị cột vào `detail`; cả hai có thể chứa email học sinh nên chỉ lấy các trường an toàn.
 */
export function toLogError(error: unknown) {
  const root = error instanceof Error && error.cause instanceof Error ? error.cause : error;
  if (!(root instanceof Error)) return { type: typeof root };
  const code = "code" in root ? root.code : undefined;
  return { type: root.name, message: root.message, code, stack: root.stack };
}

const MESSAGES: Record<number, [code: string, message: string]> = {
  400: ["BAD_REQUEST", "Yêu cầu không hợp lệ"],
  401: ["UNAUTHENTICATED", "Bạn cần đăng nhập"],
  403: ["FORBIDDEN", "Bạn không có quyền thực hiện việc này"],
  404: ["NOT_FOUND", "Không tìm thấy nội dung này"],
  413: ["PAYLOAD_TOO_LARGE", "Dữ liệu gửi lên quá lớn"],
  422: ["VALIDATION_ERROR", "Dữ liệu không hợp lệ"],
  429: ["RATE_LIMITED", "Bạn thao tác hơi nhanh, thử lại sau ít phút"],
  503: ["SERVICE_UNAVAILABLE", "Hệ thống tạm thời chưa sẵn sàng"],
};
const INTERNAL: [string, string] = ["INTERNAL_ERROR", "Máy chủ gặp lỗi, thử lại sau"];

/** Đổi lỗi nội bộ sang khung lỗi công khai. Không để lộ message gốc, stack hay SQL. */
export function toApiError(error: unknown, requestId: string): { status: number; body: ApiError } {
  if (error instanceof AppError) {
    const { type, message, details } = error;
    return { status: error.code, body: { error: { code: type, message, details, requestId } } };
  }
  const raw = error instanceof Error && "code" in error ? error.code : undefined;
  const known = typeof raw === "number" ? MESSAGES[raw] : undefined;
  const [code, message] = known ?? INTERNAL;
  return {
    status: known ? (raw as number) : 500,
    body: { error: { code, message, details: [], requestId } },
  };
}
