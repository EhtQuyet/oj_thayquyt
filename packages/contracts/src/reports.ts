import { z } from "zod";
import { id } from "./fields.ts";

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
