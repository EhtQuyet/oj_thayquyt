import { z } from "zod";
import { examSummarySchema } from "./exams.ts";
import { assignmentSummarySchema, teacherAssignmentSummarySchema } from "./assignments.ts";
import { httpsUrl, id, moment, text } from "./fields.ts";

export const JOINS_PER_10_MINUTES = 10;
export const MAX_MEMBERS = 200;

/** Bỏ các chữ dễ đọc nhầm: 0 với O, 1 với I và L. */
export const JOIN_CODE_LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const JOIN_CODE_LENGTH = 8;

const name = text(80).min(1, "Nhập tên lớp");
export const createClassroomInputSchema = z.object({ name, description: text(500).default("") });
export type CreateClassroomInput = z.input<typeof createClassroomInputSchema>;
export const classroomStatusSchema = z.enum(["active", "archived"]);
export type ClassroomStatus = z.infer<typeof classroomStatusSchema>;
export const updateClassroomBodySchema = z
  .object({ name, description: text(500), status: classroomStatusSchema })
  .partial();
export type UpdateClassroomBody = z.input<typeof updateClassroomBodySchema>;
export const updateClassroomInputSchema = updateClassroomBodySchema.extend({ id });

export const joinClassroomInputSchema = z.object({
  /** Gõ thường, có dấu cách hay gạch nối đều được. */
  joinCode: z
    .string()
    .max(50)
    .transform((v) => v.toUpperCase().replace(/[\s-]/g, ""))
    .pipe(z.string().length(JOIN_CODE_LENGTH, `Mã lớp có ${JOIN_CODE_LENGTH} ký tự`)),
});
export const addMemberBodySchema = z.object({
  email: z.string().trim().pipe(z.email("Email chưa đúng dạng")),
});
export const addMemberInputSchema = addMemberBodySchema.extend({ id });
export const removeMemberInputSchema = z.object({ id, userId: id });

// ---- Buổi học ----

export const meetingProviderSchema = z.enum(["meet", "zoom", "other"]);
export type MeetingProvider = z.infer<typeof meetingProviderSchema>;
export function meetingProvider(url: string): MeetingProvider {
  const { hostname } = new URL(url);
  if (hostname === "meet.google.com") return "meet";
  return hostname === "zoom.us" || hostname.endsWith(".zoom.us") ? "zoom" : "other";
}

const MAX_SESSION_MS = 12 * 3_600_000;
export const scheduleBodySchema = z
  .object({
    title: text(120).min(1, "Nhập tên buổi học"),
    startsAt: moment,
    endsAt: moment,
    /** Trống khi học tại lớp hoặc chưa có link. */
    meetingUrl: z.union([z.literal(""), httpsUrl]).transform((v) => v || null),
  })
  .refine((v) => Date.parse(v.endsAt) > Date.parse(v.startsAt), {
    path: ["endsAt"],
    message: "Giờ kết thúc phải sau giờ bắt đầu",
  })
  .refine((v) => Date.parse(v.endsAt) - Date.parse(v.startsAt) <= MAX_SESSION_MS, {
    path: ["endsAt"],
    message: "Một buổi dài tối đa 12 giờ",
  });
export type ScheduleBody = z.input<typeof scheduleBodySchema>;
export const scheduleInputSchema = z.intersection(z.object({ id }), scheduleBodySchema);

export const scheduleSchema = z.object({
  id,
  title: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
  meetingProvider: meetingProviderSchema.nullable(),
  /** Chỉ có mặt trong phản hồi cho thành viên và giáo viên của lớp. */
  meetingUrl: z.string().nullable(),
  cancelled: z.boolean(),
});
export type Schedule = z.infer<typeof scheduleSchema>;

// ---- Học sinh ----

const classroomBase = z.object({
  id,
  name: z.string(),
  description: z.string(),
  teacher: z.string(),
});
export const myClassroomSchema = classroomBase.extend({
  /** Buổi đang diễn ra hoặc sắp tới gần nhất. */
  nextSession: scheduleSchema.nullable(),
});
export type MyClassroom = z.infer<typeof myClassroomSchema>;
export const myClassroomsResponseSchema = z.object({ data: z.array(myClassroomSchema) });
export const classroomSchema = classroomBase.extend({
  schedules: z.array(scheduleSchema),
  assignments: z.array(assignmentSummarySchema),
  exams: z.array(examSummarySchema),
});
export type Classroom = z.infer<typeof classroomSchema>;
export const classroomResponseSchema = z.object({ data: classroomSchema });
export const joinedResponseSchema = z.object({ data: z.object({ id }) });

// ---- Giáo viên ----

const teacherClassroomBase = classroomBase.extend({
  status: classroomStatusSchema,
  memberCount: z.number().int(),
});
export type TeacherClassroomSummary = z.infer<typeof teacherClassroomBase>;
export const teacherClassroomsResponseSchema = z.object({ data: z.array(teacherClassroomBase) });

/** Một ô của bảng theo dõi: học sinh này đã làm bài giao này tới đâu. */
export const progressCellSchema = z.object({
  assignmentId: id,
  userId: id,
  /** Số mục đã nộp. */
  done: z.number().int(),
  /** Số mục đang chờ giáo viên chấm. */
  waiting: z.number().int(),
  score: z.number().nullable(),
  late: z.boolean(),
});
export type ProgressCell = z.infer<typeof progressCellSchema>;

export const memberSchema = z.object({ id, displayName: z.string() });
export type Member = z.infer<typeof memberSchema>;
export const teacherClassroomSchema = teacherClassroomBase.extend({
  joinCode: z.string(),
  members: z.array(memberSchema),
  schedules: z.array(scheduleSchema),
  assignments: z.array(teacherAssignmentSummarySchema),
  exams: z.array(examSummarySchema.extend({ status: z.enum(["draft", "published"]) })),
  cells: z.array(progressCellSchema),
});
export type TeacherClassroom = z.infer<typeof teacherClassroomSchema>;
export const teacherClassroomResponseSchema = z.object({ data: teacherClassroomSchema });
