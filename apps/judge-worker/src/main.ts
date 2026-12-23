import {
  JUDGE_ONLINE_KEY,
  RUN_QUEUE,
  runJobSchema,
  SUBMISSION_JOB_OPTIONS,
  SUBMISSION_QUEUE,
  submissionJobSchema,
} from "@thayquyt/contracts";
import { connect } from "@thayquyt/db";
import { type Job, Queue, Worker } from "bullmq";
import { Redis } from "ioredis";
import { pino } from "pino";
import { loadConfig } from "./config.ts";
import { Judge0Client, Judge0Rejected } from "./judge0.ts";
import { failRun, processRun, type RunStore } from "./process-run.ts";
import { failSubmission, JudgeFault, processSubmission } from "./process-submission.ts";
import { findWaiting, submissionStore } from "./submission-store.ts";

const CHECK_MS = 15_000;
const ONLINE_SECONDS = 45;
/** Bài đứng yên lâu hơn mức này mà chưa xong thì xếp hàng lại. */
const IDLE_MS = 30_000;

const config = loadConfig(process.env);
const log = pino({ level: config.logLevel });
const { db, close: closeDb } = connect(config.databaseUrl);
const redis = new Redis(config.redisUrl, { maxRetriesPerRequest: null });
redis.on("error", (err: Error) => log.error({ reason: err.message }, "Mất kết nối Redis"));

const judge0 = new Judge0Client(config.judge0);
const execute: Judge0Client["execute"] = (request) => judge0.execute(request);
const { memoryLimitRatio } = config.judge0;
const runs: RunStore = {
  get: (key) => redis.get(key),
  update: async (key, value) => {
    await redis.set(key, value, "KEEPTTL", "XX");
  },
};
const submissions = submissionStore(db);
const queue = new Queue(SUBMISSION_QUEUE, { connection: redis });
queue.on("error", () => undefined);

const outOfAttempts = (job: Job) => job.attemptsMade >= (job.opts.attempts ?? 1);
/** Lỗi của Drizzle kèm cả tham số truy vấn, tức là cả mã nguồn, nên chỉ ghi tên lỗi. */
const reasonOf = (err: Error) => (err.message.startsWith("Failed query") ? err.name : err.message);

const submissionWorker = new Worker(
  SUBMISSION_QUEUE,
  (job) =>
    processSubmission(submissionJobSchema.parse(job.data).submissionId, {
      store: submissions,
      execute,
      memoryLimitRatio,
    }),
  { connection: redis, concurrency: config.concurrency },
);
submissionWorker.on("failed", (job, err) => {
  if (!job) return;
  log.warn({ jobId: job.id, attempt: job.attemptsMade, reason: reasonOf(err) }, "Chấm thất bại");
  const parsed = submissionJobSchema.safeParse(job.data);
  if (!parsed.success || !outOfAttempts(job)) return;
  const id = parsed.data.submissionId;
  // Chỉ chốt khi chính Judge0 báo hỏng với bài này. Mất kết nối thì bài vẫn chờ và được xếp hàng lại.
  const broken = err instanceof JudgeFault || err instanceof Judge0Rejected;
  const settle = broken ? failSubmission(id, submissions) : submissions.requeue(id);
  settle.catch((e: Error) => log.error({ jobId: id, reason: reasonOf(e) }, "Không ghi được"));
});

// Chạy thử ít chỗ hơn để không giành máy của bài nộp.
const runWorker = new Worker(
  RUN_QUEUE,
  (job) =>
    processRun(runJobSchema.parse(job.data).runId, { store: runs, execute, memoryLimitRatio }),
  { connection: redis, concurrency: Math.max(1, Math.floor(config.concurrency / 2)) },
);
runWorker.on("failed", (job, err) => {
  if (!job) return;
  log.warn({ jobId: job.id, attempt: job.attemptsMade, reason: err.message }, "Chạy thử thất bại");
  const parsed = runJobSchema.safeParse(job.data);
  if (!parsed.success || !outOfAttempts(job)) return;
  failRun(parsed.data.runId, runs).catch((e: Error) =>
    log.error({ jobId: job.id, reason: e.message }, "Không ghi được kết quả"),
  );
});
for (const worker of [submissionWorker, runWorker]) {
  worker.on("error", (err) => log.error({ reason: err.message }, "Lỗi worker"));
}

let stopping = false;
let timer: NodeJS.Timeout | undefined;
let online: boolean | undefined;
let checking = Promise.resolve();

/** Báo cho API biết máy chấm còn sống, và nhặt lại bài nộp bị rơi khỏi hàng đợi. */
async function check() {
  try {
    const languages = await judge0.check();
    await redis.set(JUDGE_ONLINE_KEY, "1", "EX", ONLINE_SECONDS);
    if (!online) log.info({ languages }, "Máy chấm sẵn sàng");
    online = true;
  } catch (err) {
    if (online !== false) log.error({ reason: (err as Error).message }, "Chưa gọi được Judge0");
    online = false;
    await redis.del(JUDGE_ONLINE_KEY).catch(() => undefined);
  }
  if (online) {
    try {
      const waiting = await findWaiting(db, IDLE_MS);
      await queue.addBulk(
        waiting.map((submissionId) => ({
          name: "submission",
          data: { submissionId },
          opts: { ...SUBMISSION_JOB_OPTIONS, jobId: submissionId },
        })),
      );
    } catch (err) {
      log.error({ reason: reasonOf(err as Error) }, "Không đọc được bài đang chờ");
    }
  }
  if (!stopping) timer = setTimeout(startCheck, CHECK_MS);
}
function startCheck() {
  checking = check();
}
startCheck();

async function stop() {
  if (stopping) return;
  stopping = true;
  clearTimeout(timer);
  await checking;
  await redis.del(JUDGE_ONLINE_KEY).catch(() => undefined);
  // Đợi các bài đang chấm dở xong rồi mới đóng.
  await Promise.all([submissionWorker.close(), runWorker.close(), queue.close()]);
  redis.disconnect();
  await closeDb();
}
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());
