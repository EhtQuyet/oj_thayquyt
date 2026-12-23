import { z } from "zod";

/** Mã ngôn ngữ nội bộ. Client không bao giờ gửi Judge0 language ID. */
export const languageCodeSchema = z.enum(["cpp17", "python3"]);
export type LanguageCode = z.infer<typeof languageCodeSchema>;

export const verdictSchema = z.enum([
  "ACCEPTED",
  "WRONG_ANSWER",
  "TIME_LIMIT",
  "MEMORY_LIMIT",
  "RUNTIME_ERROR",
  "COMPILATION_ERROR",
  "SYSTEM_ERROR",
]);
export type Verdict = z.infer<typeof verdictSchema>;

/** Chạy thử không so đáp án nên không có ACCEPTED hay WRONG_ANSWER (docs/05 mục 4.1). */
export const runOutcomeSchema = z.enum([
  "COMPLETED",
  "TIME_LIMIT",
  "MEMORY_LIMIT",
  "RUNTIME_ERROR",
  "COMPILATION_ERROR",
  "SYSTEM_ERROR",
]);
export type RunOutcome = z.infer<typeof runOutcomeSchema>;

export const RUN_TTL_SECONDS = 15 * 60;
export const MAX_STREAM_BYTES = 64 * 1024;
export const RUN_QUEUE = "judge-runs";
export const runKey = (runId: string) => `run:${runId}`;

export const runResultSchema = z.object({
  outcome: runOutcomeSchema,
  stdout: z.string(),
  stderr: z.string(),
  compileOutput: z.string().nullable(),
  stdoutTruncated: z.boolean(),
  stderrTruncated: z.boolean(),
  executionTimeMs: z.number().int().nullable(),
  memoryKb: z.number().int().nullable(),
});
export type RunResult = z.infer<typeof runResultSchema>;

/** Bản ghi nội bộ trong Redis. Không trả nguyên bản ghi này cho client. */
export const runRecordSchema = z.object({
  runId: z.uuid(),
  userId: z.uuid(),
  languageCode: languageCodeSchema,
  sourceCode: z.string(),
  stdin: z.string(),
  timeLimitMs: z.number().int().positive(),
  memoryLimitMb: z.number().int().positive(),
  status: z.enum(["QUEUED", "RUNNING", "FINAL"]),
  result: runResultSchema.nullable(),
});
export type RunRecord = z.infer<typeof runRecordSchema>;

/** Job chỉ mang ID để mã nguồn học sinh không nằm lại trong queue. */
export const runJobSchema = z.object({ runId: z.uuid() });
export type RunJob = z.infer<typeof runJobSchema>;
