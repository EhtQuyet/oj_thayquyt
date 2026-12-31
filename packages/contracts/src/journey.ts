import { z } from "zod";
import { badgeCodeSchema } from "./achievements.ts";
import { id as key, text } from "./fields.ts";
import { shareStatusSchema } from "./library.ts";
import { answersSchema, publicQuestionSchema, questionSchema } from "./quizzes.ts";
import { subjectSchema } from "./subjects.ts";

/** Hành trình: mỗi chặng là vài ải nối nhau, cuối chặng là Thần Hộ Môn. */
export const JOURNEY_QUESTIONS = 5;
/** Sai chừng này lần trong một lần gặp thì hiện lời giải, câu đó quay lại ở cuối ải. */
export const JOURNEY_TRIES = 2;
export const JOURNEY_XP = { normal: 20, boss: 50 } as const;
export const MAX_STARS = 3;
/** Xu cho mỗi sao mới, và cho lần đầu lấy tinh thể. Chơi lại mà không hơn sao cũ thì không thêm. */
export const JOURNEY_COINS = { star: 10, crystal: 50 } as const;

export const journeyKindSchema = z.enum(["normal", "boss"]);
export type JourneyKind = z.infer<typeof journeyKindSchema>;

/** Qua ải là một sao, đúng ngay từ lần đầu 80% là hai, đúng hết là ba. */
export const starsOf = (firstTry: number, total: number) =>
  firstTry >= total ? 3 : firstTry >= total * 0.8 ? 2 : 1;

const stars = z.number().int().min(0).max(MAX_STARS);
export const journeyLevelSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  goal: z.string(),
  kind: journeyKindSchema,
  /** Lần tốt nhất; 0 là chưa qua. Không bao giờ giảm. */
  stars,
  /** Chưa tới lượt. Thần Hộ Môn mở khi đã qua mọi ải khác. */
  locked: z.boolean(),
  /** Số câu đã xong của lượt đang dở; null khi không có lượt nào dở. */
  resume: z.number().int().nullable(),
});
export type JourneyLevel = z.infer<typeof journeyLevelSchema>;

export const journeyChapterSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  grade: z.number().int(),
  summary: z.string(),
  /** Mở cho cả trang, hoặc thầy cô giao cho lớp em. Không thì là chơi thử, không có XP. */
  open: z.boolean(),
  /** Bài giao gần hạn nhất có chặng này. */
  assigned: z.object({ id: z.uuid(), title: z.string(), dueAt: z.string().nullable() }).nullable(),
  levels: z.array(journeyLevelSchema),
});
export type JourneyChapter = z.infer<typeof journeyChapterSchema>;
export const journeyResponseSchema = z.object({ data: z.array(journeyChapterSchema) });

export const journeyQuerySchema = z.object({ subject: subjectSchema });

/** Sáu vùng của bản đồ thế giới. Môn gần nhau ở chung một vùng. */
export const JOURNEY_REGIONS = [
  { code: "math", name: "Rừng Hình Khối", guardian: "Golem", subjects: ["math"] },
  {
    code: "literature",
    name: "Thư viện Ngôn Từ",
    guardian: "Cú Học Giả",
    subjects: ["literature"],
  },
  { code: "english", name: "Thành phố Giao Tiếp", guardian: "Cáo La Bàn", subjects: ["english"] },
  {
    code: "science",
    name: "Thung lũng Khám Phá",
    guardian: "Mầm Tinh Thể",
    subjects: ["science", "physics", "chemistry"],
  },
  {
    code: "history",
    name: "Miền Dấu Ấn",
    guardian: "Rùa Di Sản",
    subjects: ["history-geography", "dia-li", "civics"],
  },
  {
    code: "coding",
    name: "Thành phố Dữ Liệu",
    guardian: "Robot Dữ Liệu",
    subjects: ["informatics", "technology"],
  },
] as const;
export type JourneyRegion = (typeof JOURNEY_REGIONS)[number];
export type JourneyRegionCode = JourneyRegion["code"];
/** Môn thêm sau chưa có vùng riêng thì đi cùng vùng khám phá. */
export const regionOf = (subject: string): JourneyRegion =>
  JOURNEY_REGIONS.find((r) => (r.subjects as readonly string[]).includes(subject)) ??
  JOURNEY_REGIONS[3];

/** Tóm tắt mọi chặng em thấy, cho bản đồ thế giới và bộ tinh thể. */
export const journeyWorldSchema = z.array(
  z.object({
    id: z.uuid(),
    subject: subjectSchema,
    title: z.string(),
    grade: z.number().int(),
    levels: z.number().int(),
    passed: z.number().int(),
    stars: z.number().int(),
    /** Đã thắng Thần Hộ Môn nên có tinh thể của chặng. */
    won: z.boolean(),
    /** Chưa mở thì chỉ người soạn và người duyệt nhận được, để chơi thử. */
    open: z.boolean(),
  }),
);
export type JourneyWorld = z.infer<typeof journeyWorldSchema>;
export const journeyWorldResponseSchema = z.object({ data: journeyWorldSchema });

/** Những gì em đang có, cho thanh trên của game. */
export const journeyWalletSchema = z.object({
  xp: z.number().int(),
  stars: z.number().int(),
  coins: z.number().int(),
});
export type JourneyWallet = z.infer<typeof journeyWalletSchema>;
export const journeyWalletResponseSchema = z.object({ data: journeyWalletSchema });

export const journeyResultSchema = z.object({
  stars,
  firstTry: z.number().int(),
  /** XP vừa cộng; 0 khi ải này đã được cộng rồi. */
  xp: z.number().int(),
  /** Xu vừa cộng. */
  coins: z.number().int(),
  /** Huy hiệu vừa mở được. */
  badge: badgeCodeSchema.nullable(),
  /** Ải nên đi tiếp; null khi đã hết chặng. */
  next: z.object({ id: z.uuid(), title: z.string(), kind: journeyKindSchema }).nullable(),
});
export type JourneyResult = z.infer<typeof journeyResultSchema>;

export const journeyRunSchema = z.object({
  id: z.uuid(),
  subject: subjectSchema,
  chapter: z.object({
    id: z.uuid(),
    title: z.string(),
    grade: z.number().int(),
    open: z.boolean(),
  }),
  level: z.object({ id: z.uuid(), title: z.string(), goal: z.string(), kind: journeyKindSchema }),
  /** Từng câu của ải: đã xong chưa, và có đúng ngay lần đầu không. */
  marks: z.array(z.object({ id: z.uuid(), done: z.boolean(), first: z.boolean() })),
  /** Số lần đã trả lời; gửi kèm câu trả lời để một lần bấm đúp không bị tính hai lần. */
  turn: z.number().int(),
  /** Câu đang hỏi; null khi đã xong ải. */
  question: publicQuestionSchema.nullable(),
  /** Em đã sai câu này một lần, đây là lần thử cuối trước khi hiện lời giải. */
  retry: z.boolean(),
  hints: z.array(z.string()),
  images: z.record(z.string(), z.string()),
  result: journeyResultSchema.nullable(),
});
export type JourneyRun = z.infer<typeof journeyRunSchema>;
export const journeyRunResponseSchema = z.object({ data: journeyRunSchema });

export const answerJourneyBodySchema = z.object({
  turn: z.number().int().min(0),
  /** Mảng rỗng: em xin xem lời giải. */
  answer: answersSchema.valueType,
});
export type AnswerJourneyBody = z.infer<typeof answerJourneyBodySchema>;
export const answerJourneyInputSchema = answerJourneyBodySchema.extend({ id: z.uuid() });

export const journeyAnsweredSchema = z.object({
  correct: z.boolean(),
  /** Câu kèm đáp án và lời giải; null khi em còn được thử lại. */
  solution: questionSchema.nullable(),
  run: journeyRunSchema,
});
export type JourneyAnswered = z.infer<typeof journeyAnsweredSchema>;
export const journeyAnsweredResponseSchema = z.object({ data: journeyAnsweredSchema });

// ---- Dựng chặng ----

export const MAX_LEVELS = 8;
export const MIN_LEVELS = 3;

export const journeySummarySchema = z.object({
  id: key,
  subject: subjectSchema,
  grade: z.number().int(),
  title: z.string(),
  share: shareStatusSchema,
  own: z.boolean(),
  author: z.string(),
  levelCount: z.number().int(),
  /** Số bài giao có chặng này. */
  usedCount: z.number().int(),
});
export type JourneySummary = z.infer<typeof journeySummarySchema>;
export const journeySummariesResponseSchema = z.object({ data: z.array(journeySummarySchema) });

export const teacherJourneySchema = journeySummarySchema.extend({
  summary: z.string(),
  freeOrder: z.boolean(),
  levels: z.array(
    z.object({
      id: key,
      kind: journeyKindSchema,
      title: z.string(),
      goal: z.string(),
      /** null: Thần Hộ Môn trộn câu của các ải khác. */
      quiz: z
        .object({ id: key, title: z.string(), count: z.number().int(), mine: z.boolean() })
        .nullable(),
      /** Đã có học sinh chơi nên không bỏ được. */
      used: z.boolean(),
    }),
  ),
  /** Những việc còn thiếu trước khi giao hoặc mở được. */
  missing: z.array(z.string()),
});
export type TeacherJourney = z.infer<typeof teacherJourneySchema>;
export const teacherJourneyResponseSchema = z.object({ data: teacherJourneySchema });

const chapterTitle = text(80).min(1, "Nhập tên chặng");
const chapterGrade = z.coerce
  .number<string | number>("Chọn lớp")
  .int("Chọn lớp")
  .min(1, "Chọn lớp")
  .max(12, "Chọn lớp");
export const createJourneyInputSchema = z.object({
  title: chapterTitle,
  subject: subjectSchema,
  grade: chapterGrade,
});
export type CreateJourneyBody = z.input<typeof createJourneyInputSchema>;

export const saveJourneyBodySchema = z
  .object({
    title: chapterTitle,
    grade: chapterGrade,
    summary: text(200),
    freeOrder: z.boolean(),
    levels: z
      .array(
        z.object({
          /** Không có khi là ải mới thêm. */
          id: key.optional(),
          kind: journeyKindSchema,
          title: text(60).min(1, "Nhập tên ải"),
          goal: text(120),
          /** null ở ải thường: tạo một bộ câu hỏi trống để soạn. */
          quizId: key.nullable(),
        }),
      )
      .max(MAX_LEVELS, `Tối đa ${MAX_LEVELS} ải`),
  })
  .refine(({ levels }) => levels.every((l, i) => l.kind === "normal" || i === levels.length - 1), {
    path: ["levels"],
    message: "Thần Hộ Môn chỉ có một và đứng cuối chặng",
  });
export type SaveJourneyBody = z.input<typeof saveJourneyBodySchema>;
export type JourneyContent = z.output<typeof saveJourneyBodySchema>;
export const saveJourneyInputSchema = z.intersection(z.object({ id: key }), saveJourneyBodySchema);

// ---- Lớp chơi tới đâu ----

export const journeyReportSchema = z.object({
  title: z.string(),
  levels: z.array(
    z.object({
      id: key,
      title: z.string(),
      kind: journeyKindSchema,
      /** Số em đã qua. */
      passed: z.number().int(),
    }),
  ),
  students: z.array(
    z.object({
      id: key,
      displayName: z.string(),
      /** Sao tốt nhất theo thứ tự ải; null là chưa vào, 0 là đang dở. */
      stars: z.array(z.number().int().nullable()),
      /** Số lần xin xem lời giải hoặc trả lời sai. */
      wrong: z.number().int(),
      opened: z.number().int(),
    }),
  ),
  /** Câu nhiều em sai ngay lần đầu, tệ nhất đứng trước. */
  hard: z.array(
    z.object({
      id: key,
      prompt: z.string(),
      topic: z.string().nullable(),
      level: z.string(),
      met: z.number().int(),
      right: z.number().int(),
    }),
  ),
});
export type JourneyReport = z.infer<typeof journeyReportSchema>;
export const journeyReportResponseSchema = z.object({ data: journeyReportSchema });
