import { z } from "zod";
import { id, moment, text, whole } from "./fields.ts";
import {
  durationSchema,
  questionImagesSchema,
  questionsSchema,
  revealSchema,
  shuffleSchema,
} from "./quizzes.ts";
import { subjectShown } from "./subjects.ts";

export const MAX_EXAM_PROBLEMS = 10;

/** Các bài code lấy từ kho để đưa vào kỳ thi hoặc contest, kèm điểm từng bài. */
export const pickedProblemsSchema = z
  .array(z.object({ id, points: whole(1, 100, "điểm") }))
  .max(MAX_EXAM_PROBLEMS, `Tối đa ${MAX_EXAM_PROBLEMS} bài`)
  .refine((l) => new Set(l.map((p) => p.id)).size === l.length, "Một bài chỉ thêm một lần");

const title = text(120).min(1, "Nhập tên kỳ thi");
export const createExamInputSchema = z.object({ id, title });

export const saveExamBodySchema = z
  .object({
    title,
    instructions: text(3000),
    startsAt: moment.nullable(),
    endsAt: moment.nullable(),
    durationMinutes: durationSchema,
    reveal: revealSchema,
    shuffle: shuffleSchema,
    questions: questionsSchema,
    problems: pickedProblemsSchema,
  })
  .refine((v) => !v.startsAt || !v.endsAt || Date.parse(v.endsAt) > Date.parse(v.startsAt), {
    path: ["endsAt"],
    message: "Giờ đóng phải sau giờ mở",
  });
export type SaveExamBody = z.input<typeof saveExamBodySchema>;
export type ExamContent = z.output<typeof saveExamBodySchema>;
export const saveExamInputSchema = z.intersection(z.object({ id }), saveExamBodySchema);

/** Những chỗ còn thiếu trước khi mở kỳ thi. API quyết định theo hàm này. */
export function examGaps(
  exam: Pick<ExamContent, "startsAt" | "endsAt" | "questions" | "problems">,
  now: number,
): string[] {
  const gaps: string[] = [];
  if (!exam.startsAt || !exam.endsAt) gaps.push("Chọn giờ mở và giờ đóng.");
  else if (Date.parse(exam.endsAt) <= now) gaps.push("Giờ đóng đã qua.");
  if (exam.questions.length + exam.problems.length === 0) {
    gaps.push("Thêm ít nhất một câu hỏi hoặc một bài code.");
  }
  return gaps;
}

export const examActionSchema = z.enum(["publish", "withdraw"]);
export type ExamAction = z.infer<typeof examActionSchema>;
export const examTransitionInputSchema = z.object({ id, action: examActionSchema });

export const examSummarySchema = z.object({
  id,
  title: z.string(),
  startsAt: z.string().nullable(),
  endsAt: z.string().nullable(),
  durationMinutes: z.number().int(),
  /** Lượt làm của chính người đang xem. */
  attempt: z.object({ id, status: z.enum(["IN_PROGRESS", "SUBMITTED"]) }).nullable(),
});
export type ExamSummary = z.infer<typeof examSummarySchema>;

/** Trang trước khi vào thi: chưa có câu hỏi nào. */
export const examLobbySchema = examSummarySchema.extend({
  classroom: z.object({ id, name: z.string() }),
  instructions: z.string(),
  questionCount: z.number().int(),
  problemCount: z.number().int(),
  points: z.number(),
  reveal: revealSchema,
  shuffle: z.boolean(),
  serverNow: z.string(),
});
export type ExamLobby = z.infer<typeof examLobbySchema>;
export const examLobbyResponseSchema = z.object({ data: examLobbySchema });

export const examRowSchema = z.object({
  userId: id,
  student: z.string(),
  attemptId: id.nullable(),
  status: z.enum(["NOT_STARTED", "IN_PROGRESS", "SUBMITTED"]),
  startedAt: z.string().nullable(),
  submittedAt: z.string().nullable(),
  score: z.number().nullable(),
  judging: z.boolean(),
  /** Số câu tự luận chưa chấm. */
  waiting: z.number().int(),
});
export type ExamRow = z.infer<typeof examRowSchema>;
export const teacherExamSchema = z.object({
  id,
  classroom: z.object({ id, name: z.string(), ...subjectShown }),
  status: z.enum(["draft", "published"]),
  ...saveExamBodySchema.shape,
  problems: z.array(z.object({ id, title: z.string(), points: z.number().int() })),
  points: z.number(),
  images: questionImagesSchema,
  rows: z.array(examRowSchema),
  serverNow: z.string(),
});
export type TeacherExam = z.output<typeof teacherExamSchema>;
export const teacherExamResponseSchema = z.object({ data: teacherExamSchema });
