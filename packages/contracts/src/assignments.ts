import { z } from "zod";
import { subjectSchema } from "./subjects.ts";
import { fileRefSchema } from "./files.ts";
import { httpsUrl, id, moment, text, whole } from "./fields.ts";
import { languageCodeSchema, verdictSchema } from "./judge.ts";
import { attemptSchema } from "./quizzes.ts";

export const MAX_ITEMS = 20;
export const ANSWERS_PER_MINUTE = 10;

export const itemTypeSchema = z.enum([
  "problem",
  "scratch",
  "quiz",
  "journey",
  "text",
  "url",
  "file",
]);
export type ItemType = z.infer<typeof itemTypeSchema>;
/** Mục lấy từ kho; các loại còn lại chỉ có đề do giáo viên gõ. */
export const LIBRARY_TYPES = ["problem", "scratch", "quiz", "journey"] as const;
export type LibraryType = (typeof LIBRARY_TYPES)[number];
export const isLibraryType = (type: ItemType): type is LibraryType =>
  (LIBRARY_TYPES as readonly string[]).includes(type);

export const latePolicySchema = z.enum(["block", "accept"]);
export type LatePolicy = z.infer<typeof latePolicySchema>;
export const scoringPolicySchema = z.enum(["best", "last"]);
export type ScoringPolicy = z.infer<typeof scoringPolicySchema>;
export const assignmentStatusSchema = z.enum(["draft", "published", "archived"]);
export type AssignmentStatus = z.infer<typeof assignmentStatusSchema>;

const title = text(120).min(1, "Nhập tên bài giao");
export const createAssignmentInputSchema = z.object({ id, title });

const itemInputSchema = z
  .object({
    /** Không có khi là mục mới thêm. */
    id: id.optional(),
    type: itemTypeSchema,
    /** Mã bài trong kho, với bài code, Scratch và trắc nghiệm. */
    refId: id.nullable(),
    prompt: text(3000),
    points: whole(1, 100, "điểm"),
  })
  .superRefine(({ type, refId, prompt }, ctx) => {
    if (isLibraryType(type)) {
      if (!refId) ctx.addIssue({ code: "custom", path: ["refId"], message: "Chọn bài" });
    } else if (prompt === "") {
      ctx.addIssue({ code: "custom", path: ["prompt"], message: "Ghi việc học sinh cần làm" });
    }
  });
export const saveAssignmentBodySchema = z
  .object({
    title,
    instructions: text(3000),
    /** null: mở ngay khi giao. */
    opensAt: moment.nullable(),
    dueAt: moment.nullable(),
    latePolicy: latePolicySchema,
    /** null: không giới hạn. */
    maxAttempts: whole(1, 50, "lần").nullable(),
    scoringPolicy: scoringPolicySchema,
    items: z.array(itemInputSchema).max(MAX_ITEMS, `Tối đa ${MAX_ITEMS} mục`),
  })
  .refine((v) => !v.opensAt || !v.dueAt || Date.parse(v.dueAt) > Date.parse(v.opensAt), {
    path: ["dueAt"],
    message: "Hạn nộp phải sau giờ mở",
  });
export type SaveAssignmentBody = z.input<typeof saveAssignmentBodySchema>;
export type AssignmentContent = z.output<typeof saveAssignmentBodySchema>;
export const saveAssignmentInputSchema = z.intersection(z.object({ id }), saveAssignmentBodySchema);
export const assignmentActionSchema = z.enum(["publish", "archive"]);
export type AssignmentAction = z.infer<typeof assignmentActionSchema>;
export const assignmentTransitionInputSchema = z.object({ id, action: assignmentActionSchema });

export const libraryQuerySchema = z.object({
  type: z.enum(LIBRARY_TYPES),
  q: z.string().trim().max(100).default(""),
});
export const libraryResponseSchema = z.object({
  data: z.array(z.object({ id, title: z.string() })),
});
export type LibraryEntry = z.infer<typeof libraryResponseSchema>["data"][number];

/** none: chưa nộp. doing: đang làm trắc nghiệm. judging: máy đang chấm. waiting: chờ giáo viên. */
export const workStateSchema = z.enum(["none", "doing", "judging", "waiting", "done"]);
export type WorkState = z.infer<typeof workStateSchema>;
export const workSchema = z.object({
  state: workStateSchema,
  /** Tính theo điểm của mục. null khi chưa có, hoặc học sinh chưa được xem. */
  score: z.number().nullable(),
  /** Lần nộp được tính điểm là nộp sau hạn. */
  late: z.boolean(),
  attempts: z.number().int(),
});
export type Work = z.infer<typeof workSchema>;

// ---- Học sinh ----

export const assignmentSummarySchema = z.object({
  id,
  title: z.string(),
  classroom: z.object({ id, name: z.string(), subject: subjectSchema }),
  opensAt: z.string().nullable(),
  dueAt: z.string().nullable(),
  /** Còn nhận bài không, theo giờ máy chủ và chính sách nộp trễ. */
  open: z.boolean(),
  itemCount: z.number().int(),
  doneCount: z.number().int(),
  /** null khi còn mục chưa có điểm. */
  score: z.number().nullable(),
  points: z.number().int(),
});
export type AssignmentSummary = z.infer<typeof assignmentSummarySchema>;
export const assignmentListResponseSchema = z.object({ data: z.array(assignmentSummarySchema) });

export const answerSchema = z.object({
  id,
  content: z.string(),
  file: fileRefSchema.nullable(),
  submittedAt: z.string(),
});
export const assignmentItemSchema = z.object({
  id,
  type: itemTypeSchema,
  title: z.string(),
  prompt: z.string(),
  points: z.number().int(),
  /** Đường dẫn của bài code hoặc Scratch; null khi bài đã được cất. */
  slug: z.string().nullable(),
  /** Chặng hành trình được giao. */
  journey: z.object({ id, subject: subjectSchema }).nullable().default(null),
  work: workSchema,
  /** Lượt trắc nghiệm gần nhất. */
  attemptId: id.nullable(),
  /** Câu trả lời, liên kết hoặc tệp đã nộp gần nhất. */
  answer: answerSchema.nullable(),
  feedback: z.string().nullable(),
  grader: z.string().nullable(),
});
export type AssignmentItem = z.infer<typeof assignmentItemSchema>;
export const assignmentSchema = assignmentSummarySchema.extend({
  instructions: z.string(),
  latePolicy: latePolicySchema,
  maxAttempts: z.number().int().nullable(),
  scoringPolicy: scoringPolicySchema,
  items: z.array(assignmentItemSchema),
});
export type Assignment = z.infer<typeof assignmentSchema>;
export const assignmentResponseSchema = z.object({ data: assignmentSchema });

export const answerBodySchema = z.object({
  content: text(10_000).min(1, "Chưa có gì để nộp"),
});
/** Mục nộp tệp thì gửi mã tệp đã tải lên. */
export const fileAnswerBodySchema = z.object({ fileId: id });
export const answerInputSchema = z.union([
  answerBodySchema.extend({ id }),
  fileAnswerBodySchema.extend({ id }),
]);
/** Mục nộp liên kết kiểm tra thêm bằng schema này. */
export const urlAnswerSchema = z.object({ content: httpsUrl });

// ---- Giáo viên ----

export const teacherAssignmentSummarySchema = z.object({
  id,
  title: z.string(),
  status: assignmentStatusSchema,
  opensAt: z.string().nullable(),
  dueAt: z.string().nullable(),
  itemCount: z.number().int(),
  points: z.number().int(),
});
export type TeacherAssignmentSummary = z.infer<typeof teacherAssignmentSummarySchema>;

export const teacherItemSchema = z.object({
  id,
  type: itemTypeSchema,
  refId: id.nullable(),
  title: z.string(),
  prompt: z.string(),
  points: z.number().int(),
  /** Đã có học sinh làm nên không bỏ được nữa. */
  used: z.boolean(),
});
export type TeacherItem = z.infer<typeof teacherItemSchema>;
export const teacherAssignmentSchema = teacherAssignmentSummarySchema.extend({
  classroom: z.object({ id, name: z.string() }),
  instructions: z.string(),
  latePolicy: latePolicySchema,
  maxAttempts: z.number().int().nullable(),
  scoringPolicy: scoringPolicySchema,
  items: z.array(teacherItemSchema),
  members: z.array(z.object({ id, displayName: z.string() })),
  cells: z.array(workSchema.extend({ itemId: id, userId: id })),
});
export type TeacherAssignment = z.infer<typeof teacherAssignmentSchema>;
export const teacherAssignmentResponseSchema = z.object({ data: teacherAssignmentSchema });

const workEntrySchema = z.object({
  id,
  submittedAt: z.string(),
  late: z.boolean(),
  /** Điểm gốc: trên 100 với code và Scratch, trên tổng điểm câu hỏi với trắc nghiệm. */
  score: z.number().nullable(),
  total: z.number(),
  verdict: verdictSchema.nullable(),
  languageCode: languageCodeSchema.nullable(),
  /** Mã nguồn, câu trả lời hoặc liên kết. */
  content: z.string().nullable(),
  file: fileRefSchema.nullable().default(null),
});
export type WorkEntry = z.infer<typeof workEntrySchema>;

/** Lượt làm bài dưới mắt giáo viên: kèm code đã nộp trong kỳ thi. */
export const teacherAttemptSchema = attemptSchema.extend({
  submissions: z.array(workEntrySchema.extend({ problemSlug: z.string() })),
  /** Lượt khác của cùng bài còn câu tự luận chưa chấm. */
  nextId: id.nullable(),
});
export type TeacherAttempt = z.output<typeof teacherAttemptSchema>;
export const teacherAttemptResponseSchema = z.object({ data: teacherAttemptSchema });

export const workInputSchema = z.object({ itemId: id, userId: id });
/** Những gì một học sinh đã nộp cho một mục, mới nhất đứng trước. */
export const studentWorkSchema = z.object({
  itemId: id,
  type: itemTypeSchema,
  title: z.string(),
  prompt: z.string(),
  points: z.number().int(),
  student: z.object({ id, displayName: z.string() }),
  work: workSchema,
  /** Điểm giáo viên sửa tay; null khi dùng điểm tự chấm. */
  manualScore: z.number().nullable(),
  feedback: z.string(),
  entries: z.array(workEntrySchema),
});
export type StudentWork = z.infer<typeof studentWorkSchema>;
export const studentWorkResponseSchema = z.object({ data: studentWorkSchema });

export const gradeBodySchema = z.object({
  /** null: dùng điểm tự chấm. */
  score: z.coerce.number<string | number>("Nhập số điểm").min(0, "Từ 0 điểm trở lên").nullable(),
  feedback: text(2000),
});
export type GradeBody = z.input<typeof gradeBodySchema>;
export const gradeInputSchema = z.object({ ...workInputSchema.shape, ...gradeBodySchema.shape });
