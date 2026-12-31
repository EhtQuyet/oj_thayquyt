import { z } from "zod";
import { id, text, whole } from "./fields.ts";
import {
  MAX_QUESTIONS,
  questionImagesSchema,
  questionLevelSchema,
  questionSchema,
  questionTypeSchema,
  topicNameSchema,
} from "./quizzes.ts";
import { gradeSchema, subjectSchema } from "./subjects.ts";

/**
 * Ngân hàng câu hỏi là cách nhìn khác của các bộ trắc nghiệm: mỗi câu vẫn nằm trong bộ của nó,
 * không có bản thứ hai nào phải giữ cho khớp.
 */
export const BANK_PAGE = 20;
/** Số câu gửi AI gắn chủ đề trong một lượt. */
export const MAX_SUGGEST = 20;
export const MAX_DRAW_ROWS = 20;

const flag = z.enum(["1"]).optional();
export const bankQuerySchema = z.object({
  subject: subjectSchema,
  grade: z.coerce.number().int().min(1).max(12).optional(),
  topic: topicNameSchema.optional(),
  level: questionLevelSchema.optional(),
  type: questionTypeSchema.optional(),
  q: text(100).optional(),
  /** Chỉ câu trong bộ của mình. */
  mine: flag,
  /** Chỉ câu mình sửa được mà còn thiếu chủ đề hoặc mức độ. */
  untagged: flag,
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

export const bankItemSchema = z.object({
  question: questionSchema,
  quiz: z.object({ id, title: z.string() }),
  grade: z.number().int().nullable(),
  author: z.string(),
  /** Bộ chứa câu này đang mở cho học sinh tự luyện, nên các em có thể đã gặp. */
  open: z.boolean(),
  /** Người xem mở và sửa được bộ chứa câu này. */
  editable: z.boolean(),
});
export type BankItem = z.output<typeof bankItemSchema>;

const topicCountSchema = z.object({
  topic: z.string(),
  recall: z.number().int(),
  understand: z.number().int(),
  apply: z.number().int(),
  /** Có chủ đề mà chưa có mức độ. */
  unknown: z.number().int(),
});
export type BankTopic = z.infer<typeof topicCountSchema>;
export const bankResponseSchema = z.object({
  data: z.object({
    items: z.array(bankItemSchema),
    images: questionImagesSchema,
    /** Đếm theo môn, lớp và nguồn đang chọn, không theo các bộ lọc khác. */
    topics: z.array(topicCountSchema),
    untagged: z.number().int(),
  }),
  meta: z.object({ page: z.number(), pageSize: z.number(), total: z.number() }),
});
export type Bank = z.output<typeof bankResponseSchema>;

const ids = z.array(id).max(MAX_QUESTIONS);
export const drawBodySchema = z.object({
  subject: subjectSchema,
  grade: gradeSchema,
  mine: z.boolean(),
  /** Bỏ các câu trong bộ đang mở cho học sinh tự luyện. */
  unseen: z.boolean(),
  rows: z
    .array(
      z.object({
        topic: topicNameSchema.nullable(),
        level: questionLevelSchema.nullable(),
        type: questionTypeSchema.nullable(),
        count: whole(1, MAX_QUESTIONS, "câu"),
      }),
    )
    .min(1, "Thêm ít nhất một dòng")
    .max(MAX_DRAW_ROWS),
  /** Các câu đã có trong đề, không bốc lại. */
  taken: ids,
});
export type DrawBody = z.input<typeof drawBodySchema>;
export const drawResponseSchema = z.object({
  data: z.object({
    items: z.array(bankItemSchema),
    images: questionImagesSchema,
    /** Số câu còn thiếu của từng dòng, theo đúng thứ tự các dòng đã gửi. */
    missing: z.array(z.number().int()),
  }),
});

export const quizFromBankBodySchema = z.object({
  title: text(120).min(1, "Nhập tên"),
  subject: subjectSchema,
  grade: gradeSchema,
  questionIds: ids
    .min(1, "Chọn ít nhất một câu")
    .refine((list) => new Set(list).size === list.length, "Có câu bị chọn hai lần"),
});
export type QuizFromBankBody = z.input<typeof quizFromBankBodySchema>;

const tagSchema = z.object({
  id,
  topic: topicNameSchema,
  level: questionLevelSchema.nullable(),
});
export type QuestionTag = z.infer<typeof tagSchema>;
export const tagBodySchema = z.object({ tags: z.array(tagSchema).min(1).max(MAX_QUESTIONS) });
export const tagsResponseSchema = z.object({ data: z.array(tagSchema) });

export const suggestTagsBodySchema = z.object({
  subject: subjectSchema,
  questionIds: z.array(id).min(1).max(MAX_SUGGEST),
});
