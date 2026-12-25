import { z } from "zod";

/** Mã ngôn ngữ nội bộ. Client không bao giờ gửi Judge0 language ID. */
export const codeLanguageSchema = z.enum(["cpp17", "python3"]);
/** Ngôn ngữ gõ bằng chữ, chạy trên Judge0 hoặc go-judge. */
export type CodeLanguage = z.infer<typeof codeLanguageSchema>;
/** Scratch nộp bằng tệp .sb3; `sourceCode` là phần khối lệnh lấy ra từ tệp, dạng JSON (docs/05 mục 10.1). */
export const languageCodeSchema = z.enum([...codeLanguageSchema.options, "scratch3"]);
export type LanguageCode = z.infer<typeof languageCodeSchema>;

/** Mỗi lần dự án Scratch hỏi thì nhận một từ (hoặc một số), hay nguyên một dòng. */
export const scratchAskSchema = z.enum(["word", "line"]);
export type ScratchAsk = z.infer<typeof scratchAskSchema>;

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
  scratchAsk: scratchAskSchema.optional(),
  timeLimitMs: z.number().int().positive(),
  memoryLimitMb: z.number().int().positive(),
  status: z.enum(["QUEUED", "RUNNING", "FINAL"]),
  result: runResultSchema.nullable(),
});
export type RunRecord = z.infer<typeof runRecordSchema>;

/** Job chỉ mang ID để mã nguồn học sinh không nằm lại trong queue. */
export const runJobSchema = z.object({ runId: z.uuid() });
export type RunJob = z.infer<typeof runJobSchema>;

export const SUBMISSION_QUEUE = "judge-submissions";
/** Mã job trùng mã bài nộp nên xếp hàng lại nhiều lần vẫn chỉ có một job. */
export const submissionJobSchema = z.object({ submissionId: z.uuid() });
export type SubmissionJob = z.infer<typeof submissionJobSchema>;
const retry = (attempts: number, delay: number) => ({
  attempts,
  backoff: { type: "exponential", delay },
  removeOnComplete: true,
  removeOnFail: true,
});
export const SUBMISSION_JOB_OPTIONS = retry(5, 3000);
export const RUN_JOB_OPTIONS = retry(3, 1000);

/** Worker giữ khoá này sống khi gọi được Judge0. Mất khoá nghĩa là máy chấm đang nghỉ. */
export const JUDGE_ONLINE_KEY = "judge:online";
