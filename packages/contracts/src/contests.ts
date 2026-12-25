import { z } from "zod";
import { examActionSchema, pickedProblemsSchema } from "./exams.ts";
import { id, moment, text } from "./fields.ts";

/** ICPC: mỗi lần nộp sai trước khi đúng cộng chừng này phút. */
export const WRONG_MINUTES = 20;
/** Bảng điểm học sinh xem chỉ gửi chừng này dòng đầu, dòng của chính em luôn có riêng. */
export const MAX_BOARD_ROWS = 200;

/** "ioi": cộng điểm từng bài. "icpc": đếm số bài đúng trọn vẹn, bằng nhau thì xét thời gian phạt. */
export const contestScoringSchema = z.enum(["ioi", "icpc"]);
export type ContestScoring = z.infer<typeof contestScoringSchema>;
export const contestAudienceSchema = z.enum(["classes", "public"]);
export type ContestAudience = z.infer<typeof contestAudienceSchema>;

const title = text(120).min(1, "Nhập tên contest");
export const createContestInputSchema = z.object({ title });

export const saveContestBodySchema = z
  .object({
    title,
    instructions: text(3000),
    startsAt: moment.nullable(),
    endsAt: moment.nullable(),
    scoring: contestScoringSchema,
    audience: contestAudienceSchema,
    /** Đang thi vẫn ghi tên được. */
    lateJoin: z.boolean().default(true),
    classroomIds: z.array(id).max(100, "Tối đa 100 lớp"),
    problems: pickedProblemsSchema,
  })
  .refine((v) => !v.startsAt || !v.endsAt || Date.parse(v.endsAt) > Date.parse(v.startsAt), {
    path: ["endsAt"],
    message: "Giờ kết thúc phải sau giờ bắt đầu",
  });
export type SaveContestBody = z.input<typeof saveContestBodySchema>;
export type ContestContent = z.output<typeof saveContestBodySchema>;
export const saveContestInputSchema = z.intersection(z.object({ id }), saveContestBodySchema);

/** Những chỗ còn thiếu trước khi mở contest. API quyết định theo hàm này. */
export function contestGaps(
  contest: Pick<ContestContent, "startsAt" | "endsAt" | "audience"> & {
    classroomIds: unknown[];
    problems: unknown[];
  },
  now: number,
): string[] {
  const gaps: string[] = [];
  if (!contest.startsAt || !contest.endsAt) gaps.push("Chọn giờ bắt đầu và giờ kết thúc.");
  else if (Date.parse(contest.endsAt) <= now) gaps.push("Giờ kết thúc đã qua.");
  if (contest.audience === "classes" && contest.classroomIds.length === 0) {
    gaps.push("Chọn ít nhất một lớp.");
  }
  if (contest.problems.length === 0) gaps.push("Thêm ít nhất một bài code.");
  return gaps;
}

export const contestTransitionInputSchema = z.object({ id, action: examActionSchema });

export const contestCellSchema = z.object({
  /** Số lần nộp được tính. ICPC thì dừng đếm ở lần đúng đầu tiên. */
  attempts: z.number().int(),
  solved: z.boolean(),
  /** Điểm bài này góp vào tổng. */
  earned: z.number(),
  /** Giây tính từ giờ bắt đầu tới lần nộp đạt kết quả này, null khi chưa có gì. */
  seconds: z.number().int().nullable(),
  judging: z.boolean(),
});
export type ContestCell = z.infer<typeof contestCellSchema>;

export const contestRowSchema = z.object({
  /** null khi chưa tới giờ thi. */
  rank: z.number().int().nullable(),
  seat: z.number().int(),
  /** Người mở contest thấy tên thật. Thí sinh thấy biệt danh, chưa đặt thì tên hiển thị; bạn đang ẩn mình là null. */
  name: z.string().nullable(),
  me: z.boolean(),
  /** IOI: tổng điểm. ICPC: số bài đúng. */
  score: z.number(),
  /** Bằng điểm thì ai nhỏ hơn đứng trước. IOI: giây. ICPC: phút phạt. */
  penalty: z.number().int(),
  /** Xếp đúng thứ tự các bài. */
  cells: z.array(contestCellSchema),
});
export type ContestRow = z.infer<typeof contestRowSchema>;

export const contestSummarySchema = z.object({
  id,
  title: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
  scoring: contestScoringSchema,
  audience: contestAudienceSchema,
  lateJoin: z.boolean().default(true),
  problemCount: z.number().int(),
  participantCount: z.number().int(),
  joined: z.boolean(),
});
export type ContestSummary = z.infer<typeof contestSummarySchema>;
export const contestListResponseSchema = z.object({
  data: z.object({ items: z.array(contestSummarySchema), serverNow: z.string() }),
});

/** Khách chỉ thấy các contest mở cho mọi người, chưa kết thúc. */
export const openContestSchema = contestSummarySchema.omit({ joined: true });
export type OpenContest = z.infer<typeof openContestSchema>;
export const openContestsResponseSchema = z.object({
  data: z.object({ items: z.array(openContestSchema), serverNow: z.string() }),
});

const problemSchema = z.object({
  id,
  slug: z.string(),
  title: z.string(),
  points: z.number().int(),
});
export const contestSchema = contestSummarySchema.extend({
  instructions: z.string(),
  /** null khi chưa tới giờ, hoặc đang trong giờ mà em chưa tham gia. */
  problems: z.array(problemSchema).nullable(),
  mine: contestRowSchema.nullable(),
  /** Mọi thí sinh đã ghi tên, kể cả em chưa nộp bài nào. */
  rows: z.array(contestRowSchema),
  serverNow: z.string(),
});
export type Contest = z.infer<typeof contestSchema>;
export const contestResponseSchema = z.object({ data: contestSchema });

const statusSchema = z.enum(["draft", "published"]);
export const teacherContestSummarySchema = z.object({
  id,
  title: z.string(),
  status: statusSchema,
  startsAt: z.string().nullable(),
  endsAt: z.string().nullable(),
  audience: contestAudienceSchema,
  problemCount: z.number().int(),
  classroomCount: z.number().int(),
  participantCount: z.number().int(),
});
export type TeacherContestSummary = z.infer<typeof teacherContestSummarySchema>;
export const teacherContestsResponseSchema = z.object({
  data: z.array(teacherContestSummarySchema),
});

export const teacherContestSchema = z.object({
  id,
  status: statusSchema,
  ...saveContestBodySchema.shape,
  problems: z.array(problemSchema),
  /** Các lớp đang mở mà người này được chọn. */
  classrooms: z.array(z.object({ id, name: z.string() })),
  /** Được mở cho mọi người, không chỉ cho lớp mình dạy. */
  canOpenPublic: z.boolean(),
  /** Đã có bài nộp: đề, cách tính điểm và giờ bắt đầu giữ nguyên. */
  locked: z.boolean().default(false),
  /** Kết quả đã tính vào rating: giờ thi giữ nguyên. */
  rated: z.boolean().default(false),
  rows: z.array(contestRowSchema),
  serverNow: z.string(),
});
export type TeacherContest = z.output<typeof teacherContestSchema>;
export const teacherContestResponseSchema = z.object({ data: teacherContestSchema });
