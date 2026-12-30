import { z } from "zod";
import { blockSchema, difficultySchema } from "./courses.ts";
import { text, whole } from "./fields.ts";
import { codeLanguageSchema } from "./judge.ts";
import { solutionSchema, statementSchema, testGroupSchema } from "./problems.ts";
import { questionsSchema } from "./quizzes.ts";
import { criterionSchema } from "./scratch.ts";
import { DEFAULT_SUBJECT, subjectSchema } from "./subjects.ts";

/** AI soạn nháp cho kho nội dung. Kết quả chỉ trả về màn soạn, chưa lưu ở đâu. */
export const MAX_BRIEF = 2000;
export const MAX_DRAFT_QUESTIONS = 20;
export const MAX_DRAFT_MODULES = 8;
/** Gồm cả lúc máy chấm chạy lời giải mẫu để lấy đáp án. */
export const DRAFT_TIMEOUT_MS = 160_000;

export const draftLevelSchema = z.enum(["primary", "lower", "upper"]);
export type DraftLevel = z.infer<typeof draftLevelSchema>;

const base = {
  /** Thầy cô muốn soạn gì. */
  brief: text(MAX_BRIEF).min(10, "Tả thêm một chút, ít nhất 10 ký tự"),
  /** Tên bài đang mở. */
  title: text(120),
  level: draftLevelSchema,
};
/** Trắc nghiệm, khoá học và bài học soạn được cho mọi môn. Bài code và Scratch luôn là Tin học. */
const subject = subjectSchema.default(DEFAULT_SUBJECT);
export const draftBodySchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("quiz"),
    ...base,
    subject,
    count: whole(1, MAX_DRAFT_QUESTIONS, "câu"),
  }),
  z.object({
    kind: z.literal("problem"),
    ...base,
    difficulty: difficultySchema,
    language: codeLanguageSchema,
  }),
  z.object({ kind: z.literal("scratch"), ...base, difficulty: difficultySchema }),
  z.object({
    kind: z.literal("course"),
    ...base,
    subject,
    modules: whole(1, MAX_DRAFT_MODULES, "chương"),
  }),
  z.object({ kind: z.literal("lesson"), ...base, subject }),
]);
export type DraftBody = z.input<typeof draftBodySchema>;
export type DraftRequest = z.output<typeof draftBodySchema>;
export type DraftKind = DraftBody["kind"];

const quizDraft = z.object({ questions: questionsSchema });
const problemDraft = z.object({
  statement: statementSchema,
  solution: solutionSchema,
  groups: z.array(testGroupSchema),
  /** Đáp án của ví dụ và test có phải do máy chấm chạy ra không. */
  ran: z.boolean(),
  /** Những chỗ thầy cô phải tự xem lại. */
  warnings: z.array(z.string()),
});
const scratchDraft = z.object({
  goal: z.string(),
  steps: z.array(z.string()),
  criteria: z.array(criterionSchema),
});
const courseDraft = z.object({
  summary: z.string(),
  description: z.string(),
  outcomes: z.array(z.string()),
  modules: z.array(z.object({ title: z.string(), lessons: z.array(z.string()) })),
});
/** Chỉ có chữ và code: AI hay bịa đường dẫn nên không nhận video, liên kết hay ảnh. */
const lessonDraft = z.object({
  blocks: z.array(blockSchema),
});

const reply = <S extends z.ZodType>(draft: S) =>
  z.object({ data: z.object({ draft, remaining: z.number().int() }) });
export const draftResponseSchemas = {
  quiz: reply(quizDraft),
  problem: reply(problemDraft),
  scratch: reply(scratchDraft),
  course: reply(courseDraft),
  lesson: reply(lessonDraft),
};
export interface Drafts {
  quiz: z.output<typeof quizDraft>;
  problem: z.output<typeof problemDraft>;
  scratch: z.output<typeof scratchDraft>;
  course: z.output<typeof courseDraft>;
  lesson: z.output<typeof lessonDraft>;
}
