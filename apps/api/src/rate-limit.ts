import type { Redis } from "ioredis";
import { AppError } from "./errors.ts";

export interface RateLimiter {
  /** Đếm một lượt, trả số lượt trong cửa sổ hiện tại và số giây còn lại. */
  hit(key: string, windowSeconds: number): Promise<{ count: number; retryAfter: number }>;
}

export function redisRateLimiter(redis: Redis): RateLimiter {
  return {
    async hit(key, windowSeconds) {
      const name = `rl:${key}`;
      const replies = await redis
        .multi()
        .set(name, 0, "EX", windowSeconds, "NX")
        .incr(name)
        .ttl(name)
        .exec()
        // Không đếm được thì từ chối, thay vì để dò mật khẩu không giới hạn.
        .catch(() => null);
      const [count, ttl] = [replies?.[1]?.[1], replies?.[2]?.[1]];
      if (typeof count !== "number" || typeof ttl !== "number") {
        throw new AppError(503, "SERVICE_UNAVAILABLE", "Hệ thống tạm thời chưa sẵn sàng");
      }
      return { count, retryAfter: Math.max(ttl, 1) };
    },
  };
}

export async function enforceLimit(
  limiter: RateLimiter,
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<void> {
  const { count, retryAfter } = await limiter.hit(key, windowSeconds);
  if (count <= limit) return;
  const minutes = Math.ceil(retryAfter / 60);
  throw new AppError(
    429,
    "RATE_LIMITED",
    `Thử quá nhiều lần. Đợi khoảng ${minutes} phút rồi thử lại.`,
  );
}
