import { z } from "zod";
import { languageCodeSchema } from "./judge.ts";

/** Giống từ mức này trở lên thì đưa ra cho giáo viên xem. */
export const SIMILAR_FROM = 60;
export const MAX_SIMILAR_PAIRS = 20;

const id = z.uuid();
const count = z.number().int();

/** Một bên của cặp. `lines` là các dòng trùng với bên kia, tính từ 1. */
const similarSideSchema = z.object({
  submissionId: id,
  student: z.string(),
  submittedAt: z.string(),
  score: count.nullable(),
  sourceCode: z.string(),
  lines: z.array(count),
});
export type SimilarSide = z.infer<typeof similarSideSchema>;

const similarPairSchema = z.object({
  languageCode: languageCodeSchema,
  percent: count,
  /** Giống cả tên biến và con số, chỉ khác khoảng trắng hoặc ghi chú. */
  identical: z.boolean(),
  /** Người nộp trước đứng trước. */
  sides: z.tuple([similarSideSchema, similarSideSchema]),
});
export type SimilarPair = z.infer<typeof similarPairSchema>;

export const similarProblemSchema = z.object({
  id,
  title: z.string(),
  /** Số em đã nộp bài này. */
  students: count,
  /** Số em có bài quá ngắn, hoặc chỉ gồm những đoạn cả lớp đều viết, nên không so được. */
  skipped: count,
  /** Số cặp giống nhau. Có thể nhiều hơn số cặp gửi kèm. */
  total: count,
  /** Giống nhiều đứng trước. */
  pairs: z.array(similarPairSchema).max(MAX_SIMILAR_PAIRS),
});
export type SimilarProblem = z.infer<typeof similarProblemSchema>;
export const similarityResponseSchema = z.object({ data: z.array(similarProblemSchema) });
