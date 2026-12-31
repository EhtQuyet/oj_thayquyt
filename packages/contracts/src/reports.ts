import { z } from "zod";
import { quizFromBankBodySchema } from "./bank.ts";
import { fromLocalTime, id, text } from "./fields.ts";
import { questionImagesSchema, questionSchema } from "./quizzes.ts";
import { topicSchema } from "./topics.ts";

// ---- Báo cáo của một lớp ----

/** Khi nào một em được đưa vào danh sách cần giúp. Trang báo cáo nói rõ các mốc này cho giáo viên. */
export const HELP_RULES = { missing: 2, lowPercent: 50, lowNeeds: 2, quietDays: 14 } as const;
export const helpReasonSchema = z.enum(["missing", "low", "quiet"]);
export type HelpReason = z.infer<typeof helpReasonSchema>;

const count = z.number().int();
/** Phần trăm từ 0 tới 100, null khi chưa có điểm nào. */
const percent = z.number().int().nullable();

export const classReportSchema = z.object({
  classroom: z.object({ id, name: z.string() }),
  createdAt: z.string(),
  students: z.array(
    z.object({
      id,
      displayName: z.string(),
      /** Bài đã mở kể từ khi em vào lớp. */
      assigned: count,
      done: count,
      /** Quá hạn mà chưa nộp đủ. */
      missing: count,
      late: count,
      assignmentPercent: percent,
      examPercent: percent,
      /** Kỳ thi đã đóng mà em không vào. */
      examsMissed: count,
      /** Số buổi đã điểm danh em này, trong đó tới lớp (kể cả trễ) và nghỉ không phép. */
      sessions: count,
      attended: count,
      absent: count,
      /** Lần nộp gần nhất trong lớp này. Không tính việc em làm ở nơi khác. */
      lastWorkAt: z.string().nullable(),
      help: z.array(helpReasonSchema),
    }),
  ),
  assignments: z.array(
    z.object({
      id,
      title: z.string(),
      dueAt: z.string().nullable(),
      /** Số em phải làm, số em nộp đủ, số em có điểm. */
      expected: count,
      done: count,
      graded: count,
      percent,
    }),
  ),
  exams: z.array(
    z.object({
      id,
      title: z.string(),
      endsAt: z.string().nullable(),
      expected: count,
      taken: count,
      percent,
    }),
  ),
});
export type ClassReport = z.infer<typeof classReportSchema>;
export const classReportResponseSchema = z.object({ data: classReportSchema });

// ---- Cả lớp làm từng câu hỏi thế nào ----

/** Số câu trả lời ngắn sai được liệt kê cho mỗi câu. */
export const MAX_WRITTEN = 5;
const questionStatSchema = z.object({
  question: questionSchema,
  /** Số em có câu này trong đề đã nộp, trong đó đúng trọn câu và bỏ trống. */
  seen: count,
  right: count,
  blank: count,
  /** Phần điểm trung bình các em được ở câu này. */
  percent: z.number().int(),
  /** Theo mã đáp án: số em chọn. Với câu bốn ý là số em xét đúng ý đó. */
  picks: z.record(z.string(), count),
  /** Câu trả lời ngắn sai, nhiều em viết nhất đứng trước. */
  written: z.array(z.object({ text: z.string(), count })),
  /** Tên các em chưa đúng trọn câu. */
  missed: z.array(z.string()),
});
export type QuestionStat = z.output<typeof questionStatSchema>;
export const questionReportSchema = z.object({
  /** Mỗi bộ trắc nghiệm của bài giao là một phần; kỳ thi chỉ có một phần. */
  sets: z.array(
    z.object({
      id,
      title: z.string(),
      /** Số em đã nộp, tính lượt nộp đầu tiên, và số em của lớp. */
      taken: count,
      members: count,
      questions: z.array(questionStatSchema),
    }),
  ),
  images: questionImagesSchema,
});
export type QuestionReport = z.output<typeof questionReportSchema>;
export const questionReportResponseSchema = z.object({ data: questionReportSchema });
export const reviewQuizBodySchema = quizFromBankBodySchema.pick({ title: true, questionIds: true });
export type ReviewQuizBody = z.input<typeof reviewQuizBodySchema>;
export const reviewQuizInputSchema = reviewQuizBodySchema.extend({ id });

// ---- Phiếu kết quả học tập theo tháng ----

/** Tháng theo giờ Việt Nam, dạng 2026-12. */
export const monthSchema = z.string().regex(/^20\d\d-(0[1-9]|1[0-2])$/, "Chọn tháng");
/** Từ đầu tháng tới đầu tháng sau. */
export function monthRange(month: string): [Date, Date] {
  const [year = 0, number = 0] = month.split("-").map(Number);
  const next = number === 12 ? `${year + 1}-01` : `${year}-${String(number + 1).padStart(2, "0")}`;
  const start = (m: string) => new Date(fromLocalTime(`${m}-01T00:00`));
  return [start(month), start(next)];
}
/** Chủ đề có từ chừng này câu và được dưới chừng này phần trăm điểm thì ghi là cần ôn thêm. */
export const WEAK_RULES = { needs: 2, percent: 60 } as const;
export const MAX_SLIP_COMMENT = 600;

/** Điểm thang 10, một số lẻ; null khi chưa có điểm. */
const outOfTen = z.number().nullable();
const slipWorkSchema = z.object({
  id,
  kind: z.enum(["assignment", "exam"]),
  title: z.string(),
  /** Hạn nộp hoặc giờ đóng; bài không có hạn thì là lúc giao. */
  at: z.string(),
  /** false: bài không có hạn nộp. */
  dated: z.boolean(),
  /** partial: đã quá hạn mà mới nộp một phần. open: chưa nộp đủ và chưa tới hạn. */
  status: z.enum(["done", "late", "partial", "missing", "open"]),
  score: outOfTen,
});
export type SlipWork = z.infer<typeof slipWorkSchema>;
export const slipSchema = z.object({
  id,
  displayName: z.string(),
  assignmentScore: outOfTen,
  examScore: outOfTen,
  work: z.array(slipWorkSchema),
  /** Số buổi đã điểm danh em này trong tháng. */
  attendance: z.object({
    sessions: count,
    present: count,
    late: count,
    excused: count,
    absent: count,
  }),
  /** Chủ đề còn yếu ở câu hỏi và ở bài code. */
  weak: z.object({ questions: z.array(z.string()), code: z.array(topicSchema) }),
  comment: z.string(),
});
export type Slip = z.infer<typeof slipSchema>;
export const slipsSchema = z.object({
  classroom: z.object({ id, name: z.string(), teacher: z.string() }),
  month: monthSchema,
  createdAt: z.string(),
  students: z.array(slipSchema),
});
export type Slips = z.infer<typeof slipsSchema>;
export const slipsResponseSchema = z.object({ data: slipsSchema });
export const slipsInputSchema = z.object({ id, month: monthSchema });
export const slipCommentBodySchema = z.object({
  month: monthSchema,
  comment: text(MAX_SLIP_COMMENT),
});
export type SlipCommentBody = z.input<typeof slipCommentBodySchema>;
export const slipCommentInputSchema = slipCommentBodySchema.extend({ id, userId: id });
export const slipCommentResponseSchema = z.object({ data: z.object({ comment: z.string() }) });

// ---- Số liệu toàn nền tảng ----

export const REPORT_DAYS = [7, 30, 90] as const;
export const platformReportQuerySchema = z.object({
  days: z.coerce
    .number<string | number>()
    .pipe(z.literal([...REPORT_DAYS]))
    .default(30),
});

/** Theo docs/01 mục 2.2. Chỉ có số đếm, không có tên ai. */
export const platformFiguresSchema = z.object({
  newStudents: count,
  /** Trong số em mới, có bao nhiêu em đã mở bài học hoặc nộp bài đầu tiên. */
  startedStudents: count,
  activeStudents: count,
  /** Em có học ở kỳ này và cả kỳ liền trước. */
  returningStudents: count,
  lessonsCompleted: count,
  enrollments: count,
  coursesCompleted: count,
  submissions: count,
  judged: count,
  broken: count,
  /** Từ lúc vào hàng tới lúc có kết quả. */
  typicalSeconds: z.number().nullable(),
  slowSeconds: z.number().nullable(),
  scratchSubmissions: count,
  activeClassrooms: count,
  examSeats: count,
  examsTaken: count,
});
export type PlatformFigures = z.infer<typeof platformFiguresSchema>;
/** Một ngày theo giờ Việt Nam, dạng 2026-12-24. */
const dailyFiguresSchema = z.object({
  day: z.string(),
  submissions: count,
  activeStudents: count,
  newStudents: count,
});
export type DailyFigures = z.infer<typeof dailyFiguresSchema>;
export const platformReportSchema = z.object({
  from: z.string(),
  to: z.string(),
  current: platformFiguresSchema,
  /** Kỳ liền trước, dài bằng kỳ này. */
  previous: platformFiguresSchema,
  /** Từng ngày tới hôm nay, ngày cũ đứng trước. Ngày không có gì vẫn có dòng. */
  daily: z.array(dailyFiguresSchema),
});
export type PlatformReport = z.infer<typeof platformReportSchema>;
export const platformReportResponseSchema = z.object({ data: platformReportSchema });
