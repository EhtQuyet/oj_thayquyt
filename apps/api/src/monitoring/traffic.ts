import type { IncomingMessage, ServerResponse } from "node:http";

/** Mốc thời gian trả lời, tính bằng giây. Mốc 0.5 là mục tiêu p95 ở docs/02. */
const BUCKETS = [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10];

/** Số đếm từ lúc tiến trình khởi động. Mỗi bản API giữ số riêng, hệ thống theo dõi tự cộng lại. */
export function createTraffic() {
  const statuses = new Map<string, number>();
  const buckets = BUCKETS.map(() => 0);
  let count = 0;
  let sum = 0;
  let clientErrors = 0;

  function record(status: number, seconds: number) {
    const group = `${Math.floor(status / 100)}xx`;
    statuses.set(group, (statuses.get(group) ?? 0) + 1);
    count += 1;
    sum += seconds;
    BUCKETS.forEach((limit, i) => {
      if (seconds <= limit) buckets[i] = (buckets[i] ?? 0) + 1;
    });
  }

  return {
    record,
    clientError: () => void (clientErrors += 1),
    /** Đứng trước mọi route để đếm cả yêu cầu bị từ chối sớm. */
    middleware(req: IncomingMessage, res: ServerResponse, next: () => void) {
      // Hệ thống theo dõi hỏi liên tục; tính vào thì con số thật bị pha loãng.
      if (!/\/api\/v1\/(health|metrics)\b/.test(req.url ?? "")) {
        const started = performance.now();
        res.once("finish", () => record(res.statusCode, (performance.now() - started) / 1000));
      }
      next();
    },
    read: () => ({
      statuses: [...statuses].toSorted(([a], [b]) => a.localeCompare(b)),
      buckets: BUCKETS.map((limit, i) => [limit, buckets[i] ?? 0] as const),
      count,
      sum,
      clientErrors,
    }),
  };
}
export type Traffic = ReturnType<typeof createTraffic>;
