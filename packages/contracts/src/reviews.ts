import { z } from "zod";
import { id } from "./fields.ts";
import {
  MAX_ANSWER_LENGTH,
  MAX_OPTIONS,
  publicQuestionSchema,
  questionImagesSchema,
  questionSchema,
} from "./quizzes.ts";
import { subjectSchema } from "./subjects.ts";

/** Số ngày chờ trước mỗi lần ôn. Trả lời đúng đủ chừng này lần liền thì câu đó coi như đã nhớ. */
export const REVIEW_DAYS = [1, 3, 7] as const;
export const REVIEW_STEPS = REVIEW_DAYS.length;
/** Mỗi lượt ôn đưa ra chừng này câu, ôn xong muốn thêm thì lấy tiếp. */
export const REVIEW_BATCH = 10;

export const reviewQuerySchema = z.object({ subject: subjectSchema });
const step = z.number().int().min(0).max(REVIEW_STEPS);
export const reviewItemSchema = z.object({
  question: publicQuestionSchema,
  /** Số lần đã trả lời đúng liền nhau. */
  step,
});
export type ReviewItem = z.infer<typeof reviewItemSchema>;
export const questionReviewSchema = z.object({
  /** Số câu tới hạn ôn, tính cả hôm nay. */
  due: z.number().int(),
  /** Số câu chưa tới hạn. */
  waiting: z.number().int(),
  /** Số câu đã nhớ. */
  known: z.number().int(),
  /** Ngày có câu tới hạn gần nhất, dạng 2026-12-31. */
  nextOn: z.string().nullable(),
  items: z.array(reviewItemSchema),
  images: questionImagesSchema,
});
export type QuestionReview = z.infer<typeof questionReviewSchema>;
export const questionReviewResponseSchema = z.object({ data: questionReviewSchema });

export const answerReviewBodySchema = z.object({
  /** Để trống khi em không nhớ; tính là chưa đúng. */
  answer: z
    .array(
      z
        .string()
        .max(MAX_ANSWER_LENGTH)
        .regex(/^[^\0]*$/),
    )
    .max(MAX_OPTIONS),
});
export const answerReviewInputSchema = answerReviewBodySchema.extend({ id });
export const reviewedSchema = z.object({
  correct: z.boolean(),
  step,
  /** Ngày gặp lại; null khi đã nhớ. */
  dueOn: z.string().nullable(),
  /** Câu đầy đủ, có đáp án và lời giải. */
  question: questionSchema,
});
export type Reviewed = z.infer<typeof reviewedSchema>;
export const reviewedResponseSchema = z.object({ data: reviewedSchema });
