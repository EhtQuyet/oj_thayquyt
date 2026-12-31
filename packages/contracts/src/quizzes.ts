import { z } from "zod";
import { id, text, whole } from "./fields.ts";
import { shareStatusSchema } from "./library.ts";
import { newSubjectFields, subjectFields, subjectSchema, subjectShown } from "./subjects.ts";

export const MAX_QUESTIONS = 60;
export const MAX_OPTIONS = 8;
/** Câu đúng/sai của đề tốt nghiệp THPT: một phần dẫn và đúng bốn ý, em xét từng ý. */
export const STATEMENT_COUNT = 4;
/** Phần điểm theo số ý trả lời đúng, theo Quyết định 764/QĐ-BGDĐT năm 2024. */
export const STATEMENT_SHARES = [0, 0.1, 0.25, 0.5, 1] as const;
export const MAX_ACCEPTED = 10;
export const MAX_ANSWER_LENGTH = 200;

export const questionTypeSchema = z.enum([
  "single",
  "multiple",
  "true_false",
  "statements",
  "short",
]);
export type QuestionType = z.infer<typeof questionTypeSchema>;

/** Mức độ của câu, theo cách chia trong ma trận đề kiểm tra. */
export const questionLevelSchema = z.enum(["recall", "understand", "apply"]);
export type QuestionLevel = z.infer<typeof questionLevelSchema>;
/** Tên chủ đề do thầy cô đặt. Thừa dấu cách thì vẫn là một chủ đề. */
export const topicNameSchema = text(60).transform((v) => v.normalize("NFC").replace(/\s+/g, " "));

const key = z.string().min(1).max(40);
const optionSchema = z.object({
  id: key,
  text: text(500).min(1, "Nhập đáp án"),
  /** Đáp án đúng. Với câu bốn ý thì là ý này đúng hay sai. */
  correct: z.boolean(),
});
export type QuestionOption = z.infer<typeof optionSchema>;

/** Hình đi kèm câu hỏi: hình vẽ, đồ thị, sơ đồ thí nghiệm. */
export const questionImageSchema = z.object({
  fileId: z.uuid("Chọn ảnh"),
  alt: text(300).min(1, "Tả ngắn trong ảnh có gì"),
});
/** Link xem ảnh theo mã tệp. Link ngắn hạn nên không lưu cùng câu hỏi, và không kèm tên tệp gốc. */
export const questionImagesSchema = z.record(z.string(), z.string());
export type QuestionImages = z.infer<typeof questionImagesSchema>;

/** Câu hỏi đầy đủ, có đáp án đúng. Chỉ trả cho người soạn, hoặc khi đã tới lúc công bố. */
export const questionSchema = z
  .object({
    id,
    type: questionTypeSchema,
    prompt: text(3000).min(1, "Nhập câu hỏi"),
    /** Đoạn code đi kèm câu hỏi. Không trim vì khoảng trắng đầu dòng là một phần của code. */
    code: z
      .string()
      .max(4000, "Dài tối đa 4000 ký tự")
      .regex(/^[^\0]*$/, "Có ký tự lạ"),
    image: questionImageSchema.optional(),
    options: z.array(optionSchema).max(MAX_OPTIONS, `Tối đa ${MAX_OPTIONS} đáp án`),
    /** Các cách viết được tính là đúng của câu trả lời ngắn. */
    accepted: z
      .array(text(MAX_ANSWER_LENGTH).min(1, "Nhập đáp án"))
      .max(MAX_ACCEPTED, `Tối đa ${MAX_ACCEPTED} cách viết`),
    points: whole(1, 100, "điểm"),
    explanation: text(2000),
    /** Để tìm và bốc câu trong ngân hàng. Câu soạn từ trước thì chưa có. */
    topic: topicNameSchema.optional(),
    level: questionLevelSchema.nullable().optional(),
  })
  .superRefine(({ type, options, accepted }, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });
    if (type === "short") {
      if (accepted.length === 0) issue("accepted", "Ghi ít nhất một đáp án đúng");
      return;
    }
    const correct = options.filter((o) => o.correct).length;
    if (type === "statements") {
      if (options.length !== STATEMENT_COUNT) issue("options", `Cần đúng ${STATEMENT_COUNT} ý`);
      else if (new Set(options.map((o) => o.id)).size < options.length) {
        issue("options", "Hai ý trùng mã");
      }
      return;
    }
    if (options.length < 2) issue("options", "Cần ít nhất hai đáp án");
    else if (new Set(options.map((o) => o.id)).size < options.length) {
      issue("options", "Hai đáp án trùng mã");
    } else if (correct === 0) issue("options", "Đánh dấu đáp án đúng");
    else if (type !== "multiple" && correct > 1) issue("options", "Chỉ một đáp án đúng");
  });
export type Question = z.output<typeof questionSchema>;

export const questionsSchema = z
  .array(questionSchema)
  .max(MAX_QUESTIONS, `Tối đa ${MAX_QUESTIONS} câu`)
  .refine((list) => new Set(list.map((q) => q.id)).size === list.length, "Hai câu trùng mã");

export const publicQuestionSchema = z.object({
  id,
  type: questionTypeSchema,
  prompt: z.string(),
  code: z.string(),
  image: questionImageSchema.optional(),
  options: z.array(z.object({ id: key, text: z.string() })),
  points: z.number().int(),
});
export type PublicQuestion = z.infer<typeof publicQuestionSchema>;
/** Bỏ đáp án đúng và lời giải. Cách duy nhất để đưa câu hỏi cho người đang làm bài. */
export const publicQuestion = (q: Question): PublicQuestion => publicQuestionSchema.parse(q);

/**
 * Câu trả lời theo mã câu hỏi: mã các đáp án đã chọn, một chuỗi với câu trả lời ngắn,
 * hoặc với câu bốn ý là "+mã" cho ý em chọn Đúng và "-mã" cho ý em chọn Sai.
 */
export const answersSchema = z.record(
  id,
  z
    .array(
      z
        .string()
        .max(MAX_ANSWER_LENGTH)
        .regex(/^[^\0]*$/),
    )
    .max(MAX_OPTIONS),
);
export type Answers = z.infer<typeof answersSchema>;

const tidy = (value: string) =>
  value.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("vi");
/**
 * Số viết kiểu nào cũng như nhau: 1,5 với 1.5, 0,50 với 0,5, dấu trừ dài với dấu trừ thường.
 * Đúng ba chữ số sau dấu thì giữ nguyên, vì 1.000 có thể là một nghìn.
 */
const plainNumber = (value: string) => {
  const number = value.replace(/^[−–]/, "-").replace(/^\+/, "");
  if (!/^-?\d+([.,]\d+)?$/.test(number)) return value;
  const [whole = "", part = ""] = number.split(/[.,]/);
  const kept = part.length === 3 ? part : part.replace(/0+$/, "");
  return kept ? `${whole}.${kept}` : whole;
};
const written = (value: string) => plainNumber(tidy(value));

export const isAnswered = (answer: string[] | undefined) =>
  answer !== undefined && answer.some((v) => v.trim() !== "");

/** Em chọn Đúng hay Sai cho một ý; null khi chưa chọn. */
export const saidOf = (answer: string[] | undefined, optionId: string): boolean | null =>
  answer?.includes(`+${optionId}`) ? true : answer?.includes(`-${optionId}`) ? false : null;
export const say = (answer: string[], optionId: string, value: boolean): string[] => [
  ...answer.filter((v) => v.slice(1) !== optionId),
  `${value ? "+" : "-"}${optionId}`,
];
/** Đã trả lời đủ; câu bốn ý phải chọn cho mọi ý. */
export const isComplete = (
  { type, options }: Pick<PublicQuestion, "type" | "options">,
  answer: string[] | undefined,
) =>
  type === "statements" ? options.every((o) => saidOf(answer, o.id) !== null) : isAnswered(answer);
/** Số ý trả lời đúng của câu bốn ý. */
export const rightStatements = ({ options }: Question, answer: string[] | undefined) =>
  options.filter((o) => saidOf(answer, o.id) === o.correct).length;

/** Phần điểm được hưởng, từ 0 tới 1. Chỉ câu bốn ý mới có điểm từng phần. */
export const shareOf = (question: Question, answer: string[] | undefined): number =>
  question.type === "statements"
    ? (STATEMENT_SHARES[rightStatements(question, answer)] ?? 0)
    : isCorrect(question, answer)
      ? 1
      : 0;

/** Đúng trọn câu, kể cả câu chọn nhiều đáp án. */
export function isCorrect(question: Question, answer: string[] | undefined): boolean {
  if (!isAnswered(answer)) return false;
  if (question.type === "short") {
    const given = written(answer?.[0] ?? "");
    return question.accepted.some((a) => written(a) === given);
  }
  if (question.type === "statements") {
    return rightStatements(question, answer) === question.options.length;
  }
  const chosen = new Set(answer);
  return question.options.every((o) => o.correct === chosen.has(o.id));
}

export const totalPoints = (items: { points: number }[]) =>
  items.reduce((sum, { points }) => sum + points, 0);
export const earnedPoints = (questions: Question[], answers: Answers) =>
  // Làm tròn từng câu tới hai số lẻ để tổng không dính sai số của số thực.
  questions.reduce((sum, q) => sum + Math.round(q.points * shareOf(q, answers[q.id]) * 100), 0) /
  100;

/** Khi nào học sinh xem được điểm và đáp án. "closed": sau hạn nộp, hoặc sau giờ kết thúc kỳ thi. */
export const revealSchema = z.enum(["submit", "closed", "never"]);
export type Reveal = z.infer<typeof revealSchema>;

export const durationSchema = whole(1, 300, "phút");

/** Mỗi em thấy thứ tự câu và đáp án khác nhau. */
export const shuffleSchema = z.boolean().default(false);

const title = text(120).min(1, "Nhập tên");
export const createQuizInputSchema = z.object({ title, ...newSubjectFields });
export type CreateQuizBody = z.input<typeof createQuizInputSchema>;
export const saveQuizBodySchema = z.object({
  title,
  ...subjectFields,
  /** null: không giới hạn thời gian. */
  durationMinutes: durationSchema.nullable(),
  reveal: revealSchema,
  shuffle: shuffleSchema,
  questions: questionsSchema,
});
export type SaveQuizBody = z.input<typeof saveQuizBodySchema>;
export const saveQuizInputSchema = saveQuizBodySchema.extend({ id });

/** Mở cho học sinh tự luyện hay chưa, và của ai soạn. */
const shared = { share: shareStatusSchema, own: z.boolean(), author: z.string() };
export const quizSummarySchema = z.object({
  id,
  title: z.string(),
  ...subjectShown,
  questionCount: z.number().int(),
  points: z.number().int(),
  durationMinutes: z.number().int().nullable(),
  /** Số bài giao đang dùng bộ câu hỏi này. */
  usedCount: z.number().int(),
  ...shared,
});
export type QuizSummary = z.infer<typeof quizSummarySchema>;
export const quizListResponseSchema = z.object({ data: z.array(quizSummarySchema) });
export const quizSchema = z.object({
  id,
  usedCount: z.number().int(),
  ...shared,
  images: questionImagesSchema,
  ...saveQuizBodySchema.shape,
});
export type Quiz = z.output<typeof quizSchema>;
export const quizResponseSchema = z.object({ data: quizSchema });

// ---- Lượt làm bài, dùng chung cho trắc nghiệm được giao và kỳ thi ----

/** Bù cho mạng chậm: bài gửi đúng lúc hết giờ vẫn được nhận. */
export const GRACE_SECONDS = 15;

export const saveAnswersBodySchema = z.object({ answers: answersSchema });
export type SaveAnswersBody = z.infer<typeof saveAnswersBodySchema>;
export const saveAnswersInputSchema = saveAnswersBodySchema.extend({ id });
export const savedResponseSchema = z.object({ data: z.object({ savedAt: z.string() }) });

const attemptProblemSchema = z.object({
  slug: z.string(),
  title: z.string(),
  points: z.number().int(),
  /** Số lần đã nộp bài này trong lượt thi. */
  submissionCount: z.number().int(),
  /** Điểm đạt được; null khi chưa công bố hoặc chưa chấm xong. */
  earned: z.number().nullable(),
});
export type AttemptProblem = z.infer<typeof attemptProblemSchema>;

export const attemptSchema = z.object({
  id,
  kind: z.enum(["quiz", "exam", "practice"]),
  title: z.string(),
  /** Môn của bộ tự luyện, để quay về đúng khu. */
  subject: subjectSchema.nullable(),
  student: z.string(),
  /** Bài giao, kỳ thi hoặc bộ tự luyện chứa lượt làm này. */
  parentId: id,
  status: z.enum(["IN_PROGRESS", "SUBMITTED"]),
  startedAt: z.string(),
  /** null: không giới hạn thời gian. */
  deadlineAt: z.string().nullable(),
  submittedAt: z.string().nullable(),
  /** Giờ máy chủ lúc trả lời, để đồng hồ không phụ thuộc giờ máy học sinh. */
  serverNow: z.string(),
  savedAt: z.string().nullable(),
  questions: z.array(publicQuestionSchema),
  /**
   * Số thứ tự em nhìn thấy, theo mã câu. Chỉ có ở trang của giáo viên khi đề được đảo: giáo viên xem
   * theo thứ tự gốc, còn học sinh nói "câu 5" là câu 5 trên đề của em.
   */
  numbers: z.record(id, z.number().int()).nullable(),
  images: questionImagesSchema,
  answers: answersSchema,
  problems: z.array(attemptProblemSchema),
  reveal: revealSchema,
  /** null khi đang làm hoặc chưa tới lúc công bố. */
  result: z
    .object({
      score: z.number(),
      total: z.number(),
      /** Còn bài code đang chờ máy chấm nên điểm có thể tăng. */
      judging: z.boolean(),
      /** XP được cộng nhờ lượt này, chỉ có khi tự luyện. */
      xp: z.number().int(),
      questions: z.array(questionSchema),
    })
    .nullable(),
});
export type Attempt = z.output<typeof attemptSchema>;
export const attemptResponseSchema = z.object({ data: attemptSchema });
export const startedResponseSchema = z.object({ data: z.object({ id }) });
