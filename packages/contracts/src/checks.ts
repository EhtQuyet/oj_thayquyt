import { z } from "zod";
import { id } from "./fields.ts";
import { shareStatusSchema } from "./library.ts";
import { questionImagesSchema, questionSchema } from "./quizzes.ts";
import { subjectSchema } from "./subjects.ts";

/** Duyệt nhanh: đọc từng câu của một chặng hành trình hoặc một bộ trắc nghiệm trước khi mở. */
export const checkKindSchema = z.enum(["journey", "quiz"]);
export type CheckKind = z.infer<typeof checkKindSchema>;
export const checkInputSchema = z.object({ kind: checkKindSchema, id });

export const checkedQuestionSchema = z.object({
  question: questionSchema,
  /** Dấu vân tay của nội dung câu, gửi lại khi cho đạt để không lỡ duyệt bản vừa bị người khác sửa. */
  stamp: z.string(),
  checked: z.boolean(),
});
export type CheckedQuestion = z.infer<typeof checkedQuestionSchema>;

export const questionCheckSchema = z.object({
  kind: checkKindSchema,
  id,
  title: z.string(),
  subject: subjectSchema,
  grade: z.number().int().nullable(),
  share: shareStatusSchema,
  own: z.boolean(),
  author: z.string(),
  /** Việc còn thiếu ngoài câu hỏi, chỉ có ở chặng. */
  missing: z.array(z.string()),
  /** Mỗi ải một nhóm; bộ trắc nghiệm chỉ có một nhóm. */
  groups: z.array(
    z.object({ quizId: id, title: z.string(), questions: z.array(checkedQuestionSchema) }),
  ),
  images: questionImagesSchema,
});
export type QuestionCheck = z.infer<typeof questionCheckSchema>;
export const questionCheckResponseSchema = z.object({ data: questionCheckSchema });

const stamp = z.string().max(64);
export const markQuestionInputSchema = z.object({
  quizId: id,
  questionId: id,
  stamp,
  checked: z.boolean(),
});
export type MarkQuestionBody = z.input<typeof markQuestionInputSchema>;
/** Sửa một câu ngay lúc duyệt. Người sửa vừa đọc câu đó nên câu được tính là đạt luôn. */
export const fixQuestionInputSchema = z.object({ quizId: id, stamp, question: questionSchema });
export type FixQuestionBody = z.input<typeof fixQuestionInputSchema>;
export const checkedQuestionResponseSchema = z.object({ data: checkedQuestionSchema });
