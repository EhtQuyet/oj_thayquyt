import { z } from "zod";
import { submissionHintSchema } from "./error-notebook.ts";
import { languageCodeSchema, MAX_STREAM_BYTES, runResultSchema, verdictSchema } from "./judge.ts";

export const MAX_SOURCE_BYTES = 64 * 1024;
/** Khối lệnh Scratch viết dạng JSON nên dài hơn code gõ tay nhiều. */
export const MAX_SCRATCH_BYTES = 512 * 1024;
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
  sourceCode: limited(MAX_SCRATCH_BYTES, "Dự án có quá nhiều khối lệnh").refine(
    (v) => v.trim() !== "",
    "Chưa có code để gửi",
  ),
  /** Bấm gửi lại sau khi rớt mạng dùng cùng mã này nên không tạo bài thứ hai. */
  clientRequestId: id,
});

/** Giới hạn tuỳ ngôn ngữ. Đặt ở cuối vì schema có refine thì không extend được nữa. */
const fits = <S extends z.ZodType<{ languageCode: string; sourceCode: string }>>(schema: S) =>
  schema.refine((v) => v.languageCode === "scratch3" || bytes(v.sourceCode) <= MAX_SOURCE_BYTES, {
    path: ["sourceCode"],
    message: "Code dài quá 64 KB",
  });

const submitFields = programSchema.extend({
  /** Nộp cho một mục của bài giao. */
  assignmentItemId: id.optional(),
  /** Nộp trong một lượt thi. */
  examAttemptId: id.optional(),
  /** Nộp trong một contest. */
  contestId: id.optional(),
  /** Nộp trong một lượt thi thử. */
  trialId: id.optional(),
});
export type SubmitBody = z.infer<typeof submitFields>;
export const submitInputSchema = fits(submitFields.extend({ problemId: id }));

const runFields = programSchema.extend({
  stdin: limited(MAX_STREAM_BYTES, "Dữ liệu vào dài quá 64 KB"),
});
export type RunBody = z.infer<typeof runFields>;
export const runInputSchema = fits(runFields.extend({ problemId: id }));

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
  /** Được xem gợi ý sửa lỗi cho bài luyện tự do của chính mình. */
  canGetHints: z.boolean().optional(),
  /** Các gợi ý đã mở, theo thứ tự bước. */
  hints: z.array(submissionHintSchema).optional(),
});
export type Submission = z.infer<typeof submissionSchema>;
export const submissionResponseSchema = z.object({ data: submissionSchema });

/** Ô dữ liệu test dài hơn chừng này thì cắt bớt khi xem. */
export const SHOWN_TEST_CHARS = 2000;
export const submissionSourceSchema = z.enum([
  "practice",
  "assignment",
  "exam",
  "contest",
  "trial",
]);
export type SubmissionSource = z.infer<typeof submissionSourceSchema>;
/** Xem bài của ai: mọi người, của mình, hay những bài mình được chấm và xem code. */
export const submissionScopeSchema = z.enum(["all", "mine", "review"]);
export type SubmissionScope = z.infer<typeof submissionScopeSchema>;

export const submissionListQuerySchema = z.object({
  scope: submissionScopeSchema.default("all"),
  /** Tên bài hoặc tên người nộp. Tên thật chỉ dò được ở những bài người tìm có quyền xem. */
  q: z.string().trim().max(100).optional(),
  verdict: verdictSchema.optional(),
  source: submissionSourceSchema.optional(),
  /** Chỉ có tác dụng trên những bài người tìm có quyền xem. */
  student: id.optional(),
  /** Đường dẫn của bài tập. */
  problem: z.string().max(100).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});

export const listedSubmissionSchema = submissionSummarySchema.extend({
  mine: z.boolean(),
  /** Người xem mở được code của bài này. */
  canView: z.boolean(),
  /** Đề đang có trong kho luyện tập nên mở ra xem được. */
  problemOpen: z.boolean(),
  /**
   * Người nộp. Có quyền xem thì là tên thật kèm mã tài khoản; không thì là biệt danh của người đã chọn
   * hiện công khai, còn lại để trống.
   */
  student: z.object({ id: id.nullable(), name: z.string().nullable() }),
  source: submissionSourceSchema,
  /** Lớp của bài giao hoặc kỳ thi, null khi nộp nơi khác hoặc không có quyền xem. */
  classroom: z.string().nullable(),
});
export type ListedSubmission = z.infer<typeof listedSubmissionSchema>;
export const submissionListResponseSchema = z.object({
  data: z.array(listedSubmissionSchema),
  meta: z.object({ page: z.number(), pageSize: z.number(), total: z.number() }),
});

// ---- Giáo viên và quản trị xem một bài nộp ----

const shownText = z.object({ text: z.string(), cut: z.boolean() });
export const reviewDetailSchema = submissionSchema.extend({
  student: z.object({ id, displayName: z.string() }),
  source: submissionSourceSchema,
  classroom: z.string().nullable(),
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
