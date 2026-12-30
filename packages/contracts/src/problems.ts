import { z } from "zod";
import {
  courseActionSchema,
  courseStatusSchema,
  difficultySchema,
  youtubeLinkSchema,
} from "./courses.ts";
import { languageCodeSchema, scratchAskSchema } from "./judge.ts";
import { MAX_TOPICS, topicSchema } from "./topics.ts";

/** Test nằm trong database nên phải nhỏ. Test lớn chờ có kho file (docs/04 mục 5). */
export const MAX_TEST_CHARS = 20_000;
export const MAX_SAMPLES = 5;
export const MAX_VIDEOS = 3;
export const MAX_GROUPS = 20;
export const MAX_TESTS_PER_GROUP = 50;
/** Tổng chữ của mọi test ẩn trong một bài; gateway nhận request tới 1 MB. */
export const MAX_TOTAL_CHARS = 300_000;
export const TOTAL_POINTS = 100;

// PostgreSQL không lưu được ký tự NUL.
const NO_NUL = /^[^\0]*$/;
const NUL_MESSAGE = "Có ký tự lạ không lưu được";
const longText = (max: number) =>
  z.string().trim().max(max, `Dài tối đa ${max} ký tự`).regex(NO_NUL, NUL_MESSAGE);
/** Giữ nguyên khoảng trắng vì nó là dữ liệu; chỉ thống nhất ký tự xuống dòng. */
const data = z
  .string()
  .max(MAX_TEST_CHARS, `Mỗi ô dài tối đa ${MAX_TEST_CHARS} ký tự`)
  .regex(NO_NUL, NUL_MESSAGE)
  .transform((v) => v.replace(/\r\n?/g, "\n"));
const title = z.string().trim().min(1, "Nhập tên bài").max(120, "Dài tối đa 120 ký tự");

export const testCaseSchema = z.object({ input: data, output: data });
export type TestCase = z.output<typeof testCaseSchema>;

/** Video giảng kiến thức cần cho bài. Hiện ngay từ đầu nên không phải chỗ để video chữa bài. */
export const reviewVideoSchema = z.object({
  title: z.string().trim().min(1, "Nhập tên video").max(150, "Dài tối đa 150 ký tự"),
  link: youtubeLinkSchema,
});
export type ReviewVideo = z.output<typeof reviewVideoSchema>;

export const statementSchema = z.object({
  story: longText(10_000),
  inputFormat: longText(2000),
  outputFormat: longText(2000),
  constraints: longText(2000),
  samples: z
    .array(testCaseSchema.extend({ note: longText(1000) }))
    .max(MAX_SAMPLES, `Tối đa ${MAX_SAMPLES} ví dụ`),
  /** Không ghi thì là "word". */
  scratchAsk: scratchAskSchema.optional(),
  videos: z.array(reviewVideoSchema).max(MAX_VIDEOS, `Tối đa ${MAX_VIDEOS} video`).optional(),
});
/** Chỉ đọc cách hỏi, không bắt cả đề phải đủ. */
export const scratchAskOf = (statement: unknown) =>
  statementSchema.pick({ scratchAsk: true }).parse(statement).scratchAsk;
export type Statement = z.output<typeof statementSchema>;

/** Nhóm test ẩn, tức là một subtask. Đúng hết các test trong nhóm mới được điểm của nhóm. */
export const testGroupSchema = z.object({
  name: z.string().trim().min(1, "Nhập tên nhóm").max(100, "Dài tối đa 100 ký tự"),
  points: z.coerce
    .number<string | number>("Nhập số điểm")
    .int("Nhập số nguyên")
    .min(1, "Từ 1 tới 100 điểm")
    .max(TOTAL_POINTS, "Từ 1 tới 100 điểm"),
  tests: z
    .array(testCaseSchema)
    .max(MAX_TESTS_PER_GROUP, `Một nhóm có tối đa ${MAX_TESTS_PER_GROUP} test`),
});
export type TestGroup = z.output<typeof testGroupSchema>;

/** Cách so thứ in ra với đáp án. Không bao giờ chạy code so do người dùng gửi lên. */
export const checkerSchema = z.object({
  mode: z.enum(["exact", "real", "nocase", "lines", "words"]),
  /** Chỉ dùng cho số thực: lệch tối đa 10 mũ trừ `digits`. */
  digits: z.coerce.number<string | number>().int().min(1).max(9),
});
export type Checker = z.output<typeof checkerSchema>;
export const EXACT: Checker = { mode: "exact", digits: 6 };

export const MAX_SOLUTION_CODE = 20_000;
const solutionCode = z
  .string()
  .max(MAX_SOLUTION_CODE, `Dài tối đa ${MAX_SOLUTION_CODE} ký tự`)
  .regex(NO_NUL, NUL_MESSAGE)
  .transform((v) => v.replace(/\r\n?/g, "\n").trimEnd());
/** Lời giải của người ra đề. Ô nào trống thì học sinh không thấy ô đó. */
export const solutionSchema = z.object({
  text: longText(10_000),
  cpp17: solutionCode,
  python3: solutionCode,
  /** Video chữa bài, mở cùng lúc với phần còn lại của lời giải. */
  video: z.literal("").or(youtubeLinkSchema).optional(),
});
export type Solution = z.output<typeof solutionSchema>;
export const NO_SOLUTION: Solution = { text: "", cpp17: "", python3: "" };
export const hasSolution = (solution: Solution) => Object.values(solution).some(Boolean);

const limits = {
  timeLimitMs: z.coerce
    .number<string | number>("Nhập thời gian")
    .int("Nhập số nguyên")
    .min(100, "Từ 100 tới 10000 ms")
    .max(10_000, "Từ 100 tới 10000 ms"),
  memoryLimitMb: z.coerce
    .number<string | number>("Nhập bộ nhớ")
    .int("Nhập số nguyên")
    .min(16, "Từ 16 tới 512 MB")
    .max(512, "Từ 16 tới 512 MB"),
};
const languages = z
  .array(languageCodeSchema)
  .refine((v) => new Set(v).size === v.length, "Ngôn ngữ bị lặp");

const topics = z
  .array(topicSchema)
  .max(MAX_TOPICS, `Chọn tối đa ${MAX_TOPICS} chủ đề`)
  .refine((v) => new Set(v).size === v.length, "Chủ đề bị lặp");

const id = z.uuid();
export const createProblemInputSchema = z.object({ title, difficulty: difficultySchema });
export type CreateProblemInput = z.input<typeof createProblemInputSchema>;

/** Lưu cả bài một lần. Bài chưa đủ vẫn lưu được; đủ hay chưa thì xem problemGaps. */
export const saveProblemBodySchema = z.object({
  title,
  difficulty: difficultySchema,
  topics,
  languages,
  ...limits,
  allowCustomRun: z.boolean(),
  checker: checkerSchema,
  statement: statementSchema,
  solution: solutionSchema,
  groups: z
    .array(testGroupSchema)
    .max(MAX_GROUPS, `Tối đa ${MAX_GROUPS} nhóm test`)
    .refine(
      (groups) =>
        groups
          .flatMap((g) => g.tests)
          .reduce((sum, t) => sum + t.input.length + t.output.length, 0) <= MAX_TOTAL_CHARS,
      `Bộ test quá lớn. Tổng cộng tối đa ${MAX_TOTAL_CHARS} ký tự`,
    ),
});
export type SaveProblemBody = z.input<typeof saveProblemBodySchema>;
export type ProblemContent = z.output<typeof saveProblemBodySchema>;
export const saveProblemInputSchema = saveProblemBodySchema.extend({ id });

export interface ProblemGap {
  part: "statement" | "samples" | "languages" | "tests" | "points";
  message: string;
}

/** Những chỗ còn thiếu trước khi gửi duyệt. API quyết định theo hàm này, giao diện dùng để báo sớm. */
export function problemGaps({ statement, languages, groups }: ProblemContent): ProblemGap[] {
  const gaps: ProblemGap[] = [];
  const need = (ok: boolean, part: ProblemGap["part"], message: string) => {
    if (!ok) gaps.push({ part, message });
  };
  need(statement.story !== "", "statement", "Viết đề bài.");
  need(statement.inputFormat !== "", "statement", "Ghi dữ liệu vào có dạng gì.");
  need(statement.outputFormat !== "", "statement", "Ghi cần in ra gì.");
  need(statement.samples.length > 0, "samples", "Thêm ít nhất một ví dụ.");
  need(
    statement.samples.every((s) => s.output.trim() !== ""),
    "samples",
    "Có ví dụ chưa ghi kết quả.",
  );
  need(languages.length > 0, "languages", "Chọn ít nhất một ngôn ngữ.");
  need(groups.length > 0, "tests", "Thêm nhóm test đầu tiên.");
  for (const g of groups) {
    need(g.tests.length > 0, "tests", `Nhóm "${g.name}" chưa có test.`);
    need(
      g.tests.every((t) => t.output.trim() !== ""),
      "tests",
      `Nhóm "${g.name}" có test chưa ghi đáp án.`,
    );
  }
  const total = groups.reduce((sum, g) => sum + g.points, 0);
  need(total === TOTAL_POINTS, "points", `Tổng điểm đang là ${total}, cần đúng ${TOTAL_POINTS}.`);
  return gaps;
}

// ---- Danh sách luyện tập ----

export const problemListQuerySchema = z.object({
  difficulty: difficultySchema.optional(),
  topic: topicSchema.optional(),
  language: languageCodeSchema.optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});

export const problemSummarySchema = z.object({
  slug: z.string(),
  title: z.string(),
  difficulty: difficultySchema,
  languages,
});
export type ProblemSummary = z.infer<typeof problemSummarySchema>;
/** Số người đã nộp và số người làm đúng hết. Bài nộp trong phòng thi không tính vào đây. */
export const problemListItemSchema = problemSummarySchema.extend({
  topics,
  triers: z.number().int(),
  solvers: z.number().int(),
});
export type ProblemListItem = z.infer<typeof problemListItemSchema>;
export const problemListResponseSchema = z.object({
  data: z.array(problemListItemSchema),
  meta: z.object({ page: z.number(), pageSize: z.number(), total: z.number() }),
});

/** Các bài người đang đăng nhập đã nộp ít nhất một lần, trừ bài nộp trong phòng thi. */
export const triedProblemsResponseSchema = z.object({
  data: z.array(
    z.object({ slug: z.string(), solved: z.boolean(), best: z.number().nullable(), topics }),
  ),
});
export type TriedProblem = z.infer<typeof triedProblemsResponseSchema>["data"][number];

/** Chủ đề nào có bài đang mở, xếp theo thứ tự nên học. */
export const topicCountsResponseSchema = z.object({
  data: z.array(z.object({ topic: topicSchema, total: z.number().int() })),
});
export type TopicCount = z.infer<typeof topicCountsResponseSchema>["data"][number];

/**
 * Bài nên làm tiếp và vì sao: "unfinished" đang làm dở, "same" cùng chủ đề, "next" sang chủ đề
 * khác, "start" chưa giải bài nào.
 */
export const nextProblemSchema = problemSummarySchema.extend({
  topic: topicSchema.nullable(),
  why: z.enum(["unfinished", "same", "next", "start"]),
});
export type NextProblem = z.infer<typeof nextProblemSchema>;
export const nextProblemInputSchema = z.object({ after: z.string().max(100).optional() });
/** `null` là đã giải hết. */
export const nextProblemResponseSchema = z.object({ data: nextProblemSchema.nullable() });

/** Thứ học sinh thấy. Không có test ẩn, chỉ có tên và điểm của từng nhóm. */
export const problemDetailSchema = problemSummarySchema.extend({
  id,
  timeLimitMs: z.number().int(),
  memoryLimitMb: z.number().int(),
  allowCustomRun: z.boolean(),
  checker: checkerSchema,
  statement: statementSchema,
  /** Đề có lời giải hay không. Nội dung lấy riêng, chỉ khi người xem đủ điều kiện. */
  hasSolution: z.boolean(),
  scoring: z.array(z.object({ name: z.string(), points: z.number().int() })),
});
export type ProblemDetail = z.output<typeof problemDetailSchema>;
export const problemDetailResponseSchema = z.object({ data: problemDetailSchema });

/** `null` là chưa tới lúc xem. */
export const solutionResponseSchema = z.object({ data: solutionSchema.nullable() });

// ---- Soạn bài tập ----

const teacherProblemBase = z.object({
  id,
  slug: z.string(),
  title: z.string(),
  difficulty: difficultySchema,
  status: courseStatusSchema,
  author: z.string(),
  liveVersion: z.number().int().nullable(),
  updatedAt: z.string(),
});
export type TeacherProblemSummary = z.infer<typeof teacherProblemBase>;
export const teacherProblemsResponseSchema = z.object({ data: z.array(teacherProblemBase) });

export const teacherProblemSchema = teacherProblemBase.extend({
  ...saveProblemBodySchema.shape,
  reviewNote: z.string().nullable(),
  actions: z.array(courseActionSchema),
  editable: z.boolean(),
});
export type TeacherProblem = z.output<typeof teacherProblemSchema>;
export const teacherProblemResponseSchema = z.object({ data: teacherProblemSchema });
