import { z } from "zod";
import { languageCodeSchema, MAX_STREAM_BYTES, runResultSchema, verdictSchema } from "./judge.ts";

export const MAX_SOURCE_BYTES = 64 * 1024;
export const SUBMISSIONS_PER_MINUTE = 6;
export const RUNS_PER_MINUTE = 10;

const bytes = (text: string) => new TextEncoder().encode(text).length;
const limited = (max: number, message: string) =>
  z
    .string()
    .refine((v) => bytes(v) <= max, message)
    .refine((v) => !v.includes("\0"), "Có ký tự lạ không gửi được");

const id = z.uuid();
const programSchema = z.object({
  languageCode: languageCodeSchema,
  sourceCode: limited(MAX_SOURCE_BYTES, "Code dài quá 64 KB").refine(
    (v) => v.trim() !== "",
    "Chưa có code để gửi",
  ),
  /** Bấm gửi lại sau khi rớt mạng dùng cùng mã này nên không tạo bài thứ hai. */
  clientRequestId: id,
});

export const submitBodySchema = programSchema.extend({
  /** Nộp cho một mục của bài giao. */
  assignmentItemId: id.optional(),
  /** Nộp trong một lượt thi. */
  examAttemptId: id.optional(),
});
export type SubmitBody = z.infer<typeof submitBodySchema>;
export const submitInputSchema = submitBodySchema.extend({ problemId: id });

export const runBodySchema = programSchema.extend({
  stdin: limited(MAX_STREAM_BYTES, "Dữ liệu vào dài quá 64 KB"),
});
export type RunBody = z.infer<typeof runBodySchema>;
export const runInputSchema = runBodySchema.extend({ problemId: id });

const progressSchema = z.enum(["QUEUED", "RUNNING", "FINAL"]);

/** Kết quả một nhóm test. */
export const groupResultSchema = z.object({
  name: z.string(),
  points: z.number().int(),
  earned: z.number().int(),
  /** null khi chưa chấm tới nhóm này. */
  verdict: verdictSchema.nullable(),
});
export type GroupResult = z.infer<typeof groupResultSchema>;

/**
 * Kết quả một test, không kèm dữ liệu test. verdict là null khi test chưa chạy: đang chờ, hoặc nhóm
 * đã hỏng ở một test trước đó nên máy không chạy tiếp.
 */
export const testOutcomeSchema = z.object({
  verdict: verdictSchema.nullable(),
  executionTimeMs: z.number().int().nullable(),
  memoryKb: z.number().int().nullable(),
});
export type TestOutcome = z.infer<typeof testOutcomeSchema>;

export const submissionSummarySchema = z.object({
  id,
  problem: z.object({ slug: z.string(), title: z.string() }),
  languageCode: languageCodeSchema,
  status: progressSchema,
  verdict: verdictSchema.nullable(),
  score: z.number().int().nullable(),
  executionTimeMs: z.number().int().nullable(),
  memoryKb: z.number().int().nullable(),
  submittedAt: z.string(),
});
export type SubmissionSummary = z.infer<typeof submissionSummarySchema>;

export const submissionSchema = submissionSummarySchema.extend({
  sourceCode: z.string(),
  compileOutput: z.string().nullable(),
  groups: z.array(groupResultSchema),
  /** Kết quả từng test, xếp theo nhóm như `groups`. */
  tests: z.array(z.array(testOutcomeSchema)),
  /** Bài thi chưa tới lúc công bố: đã nhận, còn kết quả thì để trống. */
  hidden: z.boolean(),
});
export type Submission = z.infer<typeof submissionSchema>;
export const submissionResponseSchema = z.object({ data: submissionSchema });

export const submissionListQuerySchema = z.object({
  /** Đường dẫn của bài tập, để xem riêng các lần nộp một bài. */
  problem: z.string().max(100).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});
export const submissionListResponseSchema = z.object({
  data: z.array(submissionSummarySchema),
  meta: z.object({ page: z.number(), pageSize: z.number(), total: z.number() }),
});

// ---- Giáo viên và quản trị xem bài nộp ----

/** Ô dữ liệu test dài hơn chừng này thì cắt bớt khi xem. */
export const SHOWN_TEST_CHARS = 2000;
export const submissionSourceSchema = z.enum(["practice", "assignment", "exam"]);
export type SubmissionSource = z.infer<typeof submissionSourceSchema>;

export const reviewListQuerySchema = submissionListQuerySchema.extend({
  /** Tên học sinh hoặc tên bài. */
  q: z.string().trim().max(100).optional(),
  verdict: verdictSchema.optional(),
  source: submissionSourceSchema.optional(),
  student: id.optional(),
});
const reviewExtra = {
  student: z.object({ id, displayName: z.string() }),
  source: submissionSourceSchema,
  /** Lớp của bài giao hoặc kỳ thi, null khi luyện tập tự do. */
  classroom: z.string().nullable(),
};
export const reviewSummarySchema = submissionSummarySchema.extend(reviewExtra);
export type ReviewSummary = z.infer<typeof reviewSummarySchema>;
export const reviewListResponseSchema = z.object({
  data: z.array(reviewSummarySchema),
  meta: z.object({ page: z.number(), pageSize: z.number(), total: z.number() }),
});

const shownText = z.object({ text: z.string(), cut: z.boolean() });
export const reviewDetailSchema = submissionSchema.extend({
  ...reviewExtra,
  /** Dữ liệu từng test, xếp như `tests`. null khi người xem không được đọc test của bài này. */
  cases: z.array(z.array(z.object({ input: shownText, output: shownText }))).nullable(),
});
export type ReviewDetail = z.infer<typeof reviewDetailSchema>;
export const reviewDetailResponseSchema = z.object({ data: reviewDetailSchema });

export const runSchema = z.object({
  runId: id,
  status: progressSchema,
  result: runResultSchema.nullable(),
});
export type Run = z.infer<typeof runSchema>;
export const runResponseSchema = z.object({ data: runSchema });

export const judgeStatusResponseSchema = z.object({ data: z.object({ online: z.boolean() }) });
