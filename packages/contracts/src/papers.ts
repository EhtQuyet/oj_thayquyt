import { z } from "zod";
import { contestCellSchema } from "./contests.ts";
import { difficultySchema } from "./courses.ts";
import { examActionSchema, pickedProblemsSchema } from "./exams.ts";
import { id, text } from "./fields.ts";
import { durationSchema } from "./quizzes.ts";

/** Loại đề, xếp theo thứ tự hiện trên trang Đề thi. */
export const paperKindSchema = z.enum([
  "thcs",
  "chuyen",
  "thpt",
  "quocgia",
  "tre",
  "olympic",
  "khac",
]);
export type PaperKind = z.infer<typeof paperKindSchema>;

export const FIRST_PAPER_YEAR = 1990;
const head = {
  title: text(120).min(1, "Nhập tên đề"),
  kind: paperKindSchema,
  /** Năm thi. */
  year: z.coerce
    .number<string | number>("Nhập năm thi")
    .int("Nhập năm thi")
    .min(FIRST_PAPER_YEAR, `Từ năm ${FIRST_PAPER_YEAR} trở đi`)
    .max(2100, "Năm chưa đúng"),
};
export const createPaperInputSchema = z.object(head);
export type CreatePaperInput = z.input<typeof createPaperInputSchema>;

export const savePaperBodySchema = z.object({
  ...head,
  /** Nơi ra đề, ví dụ "Sở GD&ĐT Hà Nội". */
  place: text(120),
  durationMinutes: durationSchema,
  instructions: text(3000),
  problems: pickedProblemsSchema,
});
export type SavePaperBody = z.input<typeof savePaperBodySchema>;
export type PaperContent = z.output<typeof savePaperBodySchema>;
export const savePaperInputSchema = savePaperBodySchema.extend({ id });
export const paperTransitionInputSchema = z.object({ id, action: examActionSchema });

const paperSchema = z.object({
  id,
  title: z.string(),
  kind: paperKindSchema,
  year: z.number().int(),
  place: z.string(),
  durationMinutes: z.number().int(),
  problemCount: z.number().int(),
});

export const paperSummarySchema = paperSchema.extend({
  /** Bao nhiêu bạn đã thi thử đề này. */
  playerCount: z.number().int(),
  /** Phần của người xem, null khi chưa đăng nhập. */
  mine: z
    .object({
      /** Số bài trong đề đã giải đúng, ở bất kỳ đâu trừ phòng thi. */
      solved: z.number().int(),
      trials: z.number().int(),
    })
    .nullable(),
});
export type PaperSummary = z.infer<typeof paperSummarySchema>;

/** Lượt thi thử còn giờ của người xem. */
export const runningTrialSchema = z.object({
  id,
  paperId: id,
  title: z.string(),
  deadlineAt: z.string(),
});
export type RunningTrial = z.infer<typeof runningTrialSchema>;

export const papersResponseSchema = z.object({
  data: z.object({
    items: z.array(paperSummarySchema),
    running: runningTrialSchema.nullable(),
    serverNow: z.string(),
  }),
});

const trialSummarySchema = z.object({
  id,
  startedAt: z.string(),
  /** Lúc nộp hoặc hết giờ, null khi còn đang thi. */
  endedAt: z.string().nullable(),
  score: z.number(),
  /** Tổng điểm của đề lúc bắt đầu thi. */
  total: z.number().int(),
});
export type TrialSummary = z.infer<typeof trialSummarySchema>;

export const paperDetailSchema = paperSummarySchema.extend({
  instructions: z.string(),
  problems: z.array(
    z.object({
      id,
      slug: z.string(),
      title: z.string(),
      points: z.number().int(),
      /** null khi bài đã cất. */
      difficulty: difficultySchema.nullable(),
      solved: z.boolean(),
      /** Điểm cao nhất trên 100, null khi chưa nộp. */
      best: z.number().int().nullable(),
    }),
  ),
  /** Các lượt của người xem, mới nhất trước. */
  trials: z.array(trialSummarySchema),
  running: runningTrialSchema.nullable(),
  serverNow: z.string(),
});
export type PaperDetail = z.infer<typeof paperDetailSchema>;
export const paperResponseSchema = z.object({ data: paperDetailSchema });

export const trialSchema = trialSummarySchema.extend({
  paper: z.object({ id, title: z.string(), open: z.boolean() }),
  deadlineAt: z.string(),
  instructions: z.string(),
  problems: z.array(
    z.object({
      id,
      slug: z.string(),
      title: z.string(),
      points: z.number().int(),
      open: z.boolean(),
      cell: contestCellSchema,
    }),
  ),
  serverNow: z.string(),
});
export type Trial = z.infer<typeof trialSchema>;
export const trialResponseSchema = z.object({ data: trialSchema });

const statusSchema = z.enum(["draft", "published"]);
export const teacherPaperSummarySchema = paperSchema.extend({
  status: statusSchema,
  trialCount: z.number().int(),
});
export type TeacherPaperSummary = z.infer<typeof teacherPaperSummarySchema>;
export const teacherPapersResponseSchema = z.object({ data: z.array(teacherPaperSummarySchema) });

export const teacherPaperSchema = z.object({
  id,
  status: statusSchema,
  ...savePaperBodySchema.shape,
  problems: z.array(
    z.object({ id, title: z.string(), points: z.number().int(), open: z.boolean() }),
  ),
});
export type TeacherPaper = z.output<typeof teacherPaperSchema>;
export const teacherPaperResponseSchema = z.object({ data: teacherPaperSchema });
