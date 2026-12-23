import {
  JUDGE_ONLINE_KEY,
  RUN_JOB_OPTIONS,
  RUN_QUEUE,
  RUN_TTL_SECONDS,
  runKey,
  type RunRecord,
  runRecordSchema,
  SUBMISSION_JOB_OPTIONS,
  SUBMISSION_QUEUE,
} from "@thayquyt/contracts";
import { Queue } from "bullmq";
import type { Redis } from "ioredis";

/** Quá thời gian này mà lượt cũ chưa xong thì coi như kẹt, cho chạy lượt mới. */
const ACTIVE_RUN_SECONDS = 60;

/** Mọi thứ API cần ở hàng đợi chấm. Test dùng bản giả. */
export interface JudgeGateway {
  online(): Promise<boolean>;
  enqueueSubmission(id: string): Promise<void>;
  /** Trả lượt cũ nếu trùng clientRequestId; null khi người này đang có lượt chưa xong. */
  startRun(record: RunRecord, clientRequestId: string): Promise<RunRecord | null>;
  getRun(id: string): Promise<RunRecord | null>;
}

export function redisJudgeGateway(redis: Redis): JudgeGateway & { close(): Promise<void> } {
  const submissions = new Queue(SUBMISSION_QUEUE, { connection: redis });
  const runs = new Queue(RUN_QUEUE, { connection: redis });
  // Lỗi kết nối đã được ghi ở chính kết nối Redis.
  for (const queue of [submissions, runs]) queue.on("error", () => undefined);

  async function getRun(id: string) {
    const raw = await redis.get(runKey(id));
    return raw === null ? null : runRecordSchema.parse(JSON.parse(raw));
  }

  return {
    online: async () => (await redis.exists(JUDGE_ONLINE_KEY)) === 1,
    async enqueueSubmission(submissionId) {
      await submissions.add(
        "submission",
        { submissionId },
        { ...SUBMISSION_JOB_OPTIONS, jobId: submissionId },
      );
    },
    async startRun(record, clientRequestId) {
      const { runId, userId } = record;
      const requestKey = `run-request:${userId}:${clientRequestId}`;
      const activeKey = `run-active:${userId}`;
      if (!(await redis.set(requestKey, runId, "EX", RUN_TTL_SECONDS, "NX"))) {
        const known = await redis.get(requestKey);
        return known ? getRun(known) : null;
      }
      if (!(await redis.set(activeKey, runId, "EX", ACTIVE_RUN_SECONDS, "NX"))) {
        const active = await redis.get(activeKey);
        const current = active ? await getRun(active) : null;
        if (current && current.status !== "FINAL") {
          await redis.del(requestKey);
          return null;
        }
        await redis.set(activeKey, runId, "EX", ACTIVE_RUN_SECONDS);
      }
      await redis.set(runKey(runId), JSON.stringify(record), "EX", RUN_TTL_SECONDS);
      await runs.add("run", { runId }, { ...RUN_JOB_OPTIONS, jobId: runId });
      return record;
    },
    getRun,
    async close() {
      await Promise.all([submissions.close(), runs.close()]);
    },
  };
}
