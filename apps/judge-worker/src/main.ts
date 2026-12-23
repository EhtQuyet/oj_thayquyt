import { RUN_QUEUE, runJobSchema } from "@thayquyt/contracts";
import { Worker } from "bullmq";
import { Redis } from "ioredis";
import { pino } from "pino";
import { loadConfig } from "./config.ts";
import { Judge0Client } from "./judge0.ts";
import { failRun, processRun, type RunStore } from "./process-run.ts";

const config = loadConfig(process.env);
const log = pino({ level: config.logLevel });
const redis = new Redis(config.redisUrl, { maxRetriesPerRequest: null });
redis.on("error", (err: Error) => log.error({ err }, "Mất kết nối Redis"));

const judge0 = new Judge0Client(config.judge0);
const store: RunStore = {
  get: (key) => redis.get(key),
  update: async (key, value) => {
    await redis.set(key, value, "KEEPTTL", "XX");
  },
};

const worker = new Worker(
  RUN_QUEUE,
  (job) =>
    processRun(runJobSchema.parse(job.data).runId, {
      store,
      execute: (request) => judge0.execute(request),
      memoryLimitRatio: config.judge0.memoryLimitRatio,
    }),
  { connection: redis, concurrency: config.concurrency },
);

worker.on("ready", () => log.info("Judge worker sẵn sàng"));
worker.on("error", (err) => log.error({ err }, "Lỗi worker"));
worker.on("failed", (job, err) => {
  if (!job) return;
  log.warn({ jobId: job.id, attempt: job.attemptsMade, reason: err.message }, "Chạy thử thất bại");
  const job_ = runJobSchema.safeParse(job.data);
  if (job_.success && job.attemptsMade >= (job.opts.attempts ?? 1)) {
    failRun(job_.data.runId, store).catch((e: unknown) =>
      log.error({ err: e }, "Không ghi được kết quả"),
    );
  }
});

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  await worker.close();
  redis.disconnect();
}
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());
