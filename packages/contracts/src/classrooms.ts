import { z } from "zod";
import { examSummarySchema } from "./exams.ts";
import { assignmentSummarySchema, teacherAssignmentSummarySchema } from "./assignments.ts";
import { displayNameSchema, loginNameSchema } from "./auth.ts";
import { httpsUrl, id, moment, text, whole } from "./fields.ts";
import { newSubjectFields, subjectFields, subjectShown } from "./subjects.ts";

export const JOINS_PER_10_MINUTES = 10;
export const MAX_MEMBERS = 200;

/** Bỏ các chữ dễ đọc nhầm: 0 với O, 1 với I và L. */
export const JOIN_CODE_LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const JOIN_CODE_LENGTH = 8;

const name = text(80).min(1, "Nhập tên lớp");
export const createClassroomInputSchema = z.object({
  name,
  description: text(500).default(""),
  ...newSubjectFields,
});
export type CreateClassroomInput = z.input<typeof createClassroomInputSchema>;
export const classroomStatusSchema = z.enum(["active", "archived"]);
export type ClassroomStatus = z.infer<typeof classroomStatusSchema>;
export const updateClassroomBodySchema = z
  .object({ name, description: text(500), status: classroomStatusSchema, ...subjectFields })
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
  /** Email hoặc tên tài khoản. */
  email: loginNameSchema,
});
export const addMemberInputSchema = addMemberBodySchema.extend({ id });
export const removeMemberInputSchema = z.object({ id, userId: id });

// ---- Tài khoản giáo viên tạo cho học sinh ----

export const MAX_NEW_ACCOUNTS = 60;
export const createAccountsBodySchema = z.object({
  names: z
    .array(displayNameSchema)
    .min(1, "Nhập tên ít nhất một em")
    .max(MAX_NEW_ACCOUNTS, `Mỗi lần tạo tối đa ${MAX_NEW_ACCOUNTS} tài khoản`),
  educationLevel: z.string().min(1, "Chọn cấp học").max(30),
  grade: z.number().int().min(1).max(12).nullable(),
});
export type CreateAccountsBody = z.input<typeof createAccountsBodySchema>;
export const createAccountsInputSchema = createAccountsBodySchema.extend({ id });
/** Mật khẩu tạm chỉ có trong đúng một phản hồi này; máy chủ chỉ giữ hash. */
export const newAccountSchema = z.object({
  id,
  displayName: z.string(),
  username: z.string(),
  password: z.string(),
});
export type NewAccount = z.infer<typeof newAccountSchema>;
export const newAccountsResponseSchema = z.object({ data: z.array(newAccountSchema) });
export const newAccountResponseSchema = z.object({ data: newAccountSchema });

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

/** Một buổi, hoặc nhiều buổi cùng giờ mỗi tuần. */
export const MAX_REPEAT_WEEKS = 40;
export const addScheduleBodySchema = z.intersection(
  scheduleBodySchema,
  z.object({ weeks: whole(1, MAX_REPEAT_WEEKS, "tuần").default(1) }),
);
export type AddScheduleBody = z.input<typeof addScheduleBodySchema>;
export const addScheduleInputSchema = z.intersection(z.object({ id }), addScheduleBodySchema);
export const cancelScheduleInputSchema = z.object({
  id,
  /** Huỷ luôn các buổi sau của cùng lịch hằng tuần. */
  scope: z.enum(["one", "following"]).default("one"),
});
export type CancelScope = z.infer<typeof cancelScheduleInputSchema>["scope"];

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

// ---- Điểm danh ----

export const attendanceStatusSchema = z.enum(["present", "late", "excused", "absent"]);
export type AttendanceStatus = z.infer<typeof attendanceStatusSchema>;
/** Mở sớm một chút để thầy cô điểm danh lúc các em đang vào lớp. */
export const ATTENDANCE_OPENS_MS = 30 * 60_000;

export const teacherScheduleSchema = scheduleSchema.extend({
  /** Buổi thuộc một lịch hằng tuần. */
  weekly: z.boolean(),
  /** Số em đã được điểm danh, và số em có tới lớp. */
  marked: z.number().int(),
  attended: z.number().int(),
});
export type TeacherSchedule = z.infer<typeof teacherScheduleSchema>;
/** Học sinh chỉ thấy điểm danh của chính mình. */
export const mySessionSchema = scheduleSchema.extend({
  attendance: attendanceStatusSchema.nullable(),
});
export type MySession = z.infer<typeof mySessionSchema>;

export const saveAttendanceBodySchema = z.object({
  marks: z
    .array(z.object({ userId: id, status: attendanceStatusSchema }))
    .min(1)
    .max(MAX_MEMBERS)
    .refine(
      (list) => new Set(list.map((m) => m.userId)).size === list.length,
      "Một em chỉ có một dòng",
    ),
});
export type SaveAttendanceBody = z.infer<typeof saveAttendanceBodySchema>;
export const saveAttendanceInputSchema = saveAttendanceBodySchema.extend({ id });
export const attendanceSheetSchema = z.object({
  students: z.array(
    z.object({ id, displayName: z.string(), status: attendanceStatusSchema.nullable() }),
  ),
});
export type AttendanceSheet = z.infer<typeof attendanceSheetSchema>;
export const attendanceResponseSchema = z.object({ data: attendanceSheetSchema });

// ---- Học sinh ----

const classroomBase = z.object({
  id,
  name: z.string(),
  description: z.string(),
  ...subjectShown,
  teacher: z.string(),
});
export const myClassroomSchema = classroomBase.extend({
  /** Buổi đang diễn ra hoặc sắp tới gần nhất. */
  nextSession: scheduleSchema.nullable(),
});
export type MyClassroom = z.infer<typeof myClassroomSchema>;
export const myClassroomsResponseSchema = z.object({ data: z.array(myClassroomSchema) });
export const classroomSchema = classroomBase.extend({
  schedules: z.array(mySessionSchema),
  assignments: z.array(assignmentSummarySchema),
  exams: z.array(examSummarySchema),
});
export type Classroom = z.infer<typeof classroomSchema>;
export const classroomResponseSchema = z.object({ data: classroomSchema });
export const joinedResponseSchema = z.object({ data: z.object({ id }) });

// ---- Giáo viên ----

/** Chép một bài giao hay kỳ thi sang lớp nào, kể cả chính lớp đang có nó. */
export const copyToClassInputSchema = z.object({ id, classroomId: id });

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

export const memberSchema = z.object({
  id,
  displayName: z.string(),
  /** Chỉ có khi tài khoản do chính lớp này tạo; khi đó giáo viên cấp lại được mật khẩu. */
  username: z.string().nullable().default(null),
});
export type Member = z.infer<typeof memberSchema>;
export const teacherClassroomSchema = teacherClassroomBase.extend({
  joinCode: z.string(),
  members: z.array(memberSchema),
  schedules: z.array(teacherScheduleSchema),
  assignments: z.array(teacherAssignmentSummarySchema),
  exams: z.array(examSummarySchema.extend({ status: z.enum(["draft", "published"]) })),
  cells: z.array(progressCellSchema),
});
export type TeacherClassroom = z.infer<typeof teacherClassroomSchema>;
export const teacherClassroomResponseSchema = z.object({ data: teacherClassroomSchema });
