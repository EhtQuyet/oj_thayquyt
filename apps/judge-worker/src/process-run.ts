import {
  MAX_STREAM_BYTES,
  type RunRecord,
  type RunResult,
  runKey,
  runRecordSchema,
} from "@thayquyt/contracts";
import type { ExecutionRequest, ExecutionResult } from "./judge0.ts";
import { classify, toRunOutcome, truncate } from "./normalize.ts";

export interface RunStore {
  get(key: string): Promise<string | null>;
  /** Ghi đè và giữ nguyên hạn; không tạo lại bản ghi đã hết hạn. */
  update(key: string, value: string): Promise<void>;
}

interface Context {
  store: RunStore;
  execute: (request: ExecutionRequest) => Promise<ExecutionResult>;
  memoryLimitRatio: number;
}

const SYSTEM_ERROR: RunResult = {
  outcome: "SYSTEM_ERROR",
  stdout: "",
  stderr: "",
  compileOutput: null,
  stdoutTruncated: false,
  stderrTruncated: false,
  executionTimeMs: null,
  memoryKb: null,
};

async function read(store: RunStore, runId: string): Promise<RunRecord | null> {
  const raw = await store.get(runKey(runId));
  return raw === null ? null : runRecordSchema.parse(JSON.parse(raw));
}

const save = (store: RunStore, record: RunRecord) =>
  store.update(runKey(record.runId), JSON.stringify(record));

/** Idempotent: job lặp lại sau khi đã có kết quả thì bỏ qua. Lỗi hạ tầng được ném ra để queue thử lại. */
export async function processRun(runId: string, ctx: Context): Promise<void> {
  const record = await read(ctx.store, runId);
  if (!record || record.status === "FINAL") return;
  await save(ctx.store, { ...record, status: "RUNNING" });

  const raw = await ctx.execute(record);
  const stdout = truncate(raw.stdout, MAX_STREAM_BYTES);
  const stderr = truncate(raw.stderr, MAX_STREAM_BYTES);
  await save(ctx.store, {
    ...record,
    status: "FINAL",
    result: {
      outcome: toRunOutcome(classify(raw, record.memoryLimitMb, ctx.memoryLimitRatio)),
      stdout: stdout.text,
      stderr: stderr.text,
      compileOutput:
        raw.compileOutput === null ? null : truncate(raw.compileOutput, MAX_STREAM_BYTES).text,
      stdoutTruncated: stdout.truncated,
      stderrTruncated: stderr.truncated,
      executionTimeMs: raw.timeMs,
      memoryKb: raw.memoryKb,
    },
  });
}

/** Gọi khi đã hết lượt thử lại. */
export async function failRun(runId: string, store: RunStore): Promise<void> {
  const record = await read(store, runId);
  if (!record || record.status === "FINAL") return;
  await save(store, { ...record, status: "FINAL", result: SYSTEM_ERROR });
}
