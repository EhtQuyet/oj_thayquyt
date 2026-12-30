import { randomInt, randomUUID } from "node:crypto";
import {
  ATTENDANCE_OPENS_MS,
  type AttendanceSheet,
  attendanceSheetSchema,
  type AttendanceStatus,
  type CancelScope,
  type Classroom,
  classroomSchema,
  JOIN_CODE_LENGTH,
  JOIN_CODE_LETTERS,
  MAX_MEMBERS,
  meetingProvider,
  type MyClassroom,
  type Schedule,
  scheduleSchema,
  type TeacherClassroom,
  type TeacherClassroomSummary,
  teacherClassroomSchema,
  type updateClassroomInputSchema,
  type createClassroomInputSchema,
  type Subject,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, asc, count, desc, eq, gte, inArray, sql } from "drizzle-orm";
import type { z } from "zod";
import type { AuthUser } from "../auth/sessions.ts";
import { AppError } from "../errors.ts";
import { classCells, itemsOf, listForStudent } from "./assignments.ts";
import { listExams } from "./exams.ts";
import {
  activeMembers,
  audit,
  conflict,
  invalid,
  iso,
  managed,
  memberOf,
  notFound,
  notify,
  notifyClass,
  when,
} from "./shared.ts";

const { assignments, attendance, classroomMembers, classrooms, classroomSchedules, exams, users } =
  schema;
type ScheduleRow = typeof classroomSchedules.$inferSelect;

/** Bảng theo dõi chỉ tính các bài giao gần đây nhất; bài cũ hơn mở ở trang của từng bài. */
const TRACKED = 10;

const newJoinCode = () =>
  Array.from(
    { length: JOIN_CODE_LENGTH },
    () => JOIN_CODE_LETTERS[randomInt(JOIN_CODE_LETTERS.length)],
  ).join("");

const showSchedule = (row: ScheduleRow) => ({
  ...row,
  startsAt: row.startsAt.toISOString(),
  endsAt: row.endsAt.toISOString(),
  cancelled: row.status === "cancelled",
});
const toSchedule = (row: ScheduleRow): Schedule => scheduleSchema.parse(showSchedule(row));
const inClass = (classroomId: string) => eq(classroomSchedules.classroomId, classroomId);

/** Buổi học kèm điểm danh của đúng một học sinh. */
async function sessionsFor(db: Database, classroomId: string, userId: string) {
  const rows = await db
    .select({ schedule: classroomSchedules, attendance: attendance.status })
    .from(classroomSchedules)
    .leftJoin(
      attendance,
      and(eq(attendance.scheduleId, classroomSchedules.id), eq(attendance.userId, userId)),
    )
    .where(inClass(classroomId))
    .orderBy(asc(classroomSchedules.startsAt));
  return rows.map((r) => ({ ...showSchedule(r.schedule), attendance: r.attendance }));
}

/** Buổi học kèm số em đã điểm danh, chỉ tính em còn trong lớp. */
async function taughtSessions(db: Database, classroomId: string) {
  const [rows, counts] = await Promise.all([
    db
      .select()
      .from(classroomSchedules)
      .where(inClass(classroomId))
      .orderBy(asc(classroomSchedules.startsAt)),
    db
      .select({
        scheduleId: attendance.scheduleId,
        marked: count(),
        attended: sql<number>`count(*) filter (where ${attendance.status} in ('present', 'late'))::int`,
      })
      .from(attendance)
      .innerJoin(classroomSchedules, eq(classroomSchedules.id, attendance.scheduleId))
      .innerJoin(
        classroomMembers,
        and(
          eq(classroomMembers.classroomId, classroomSchedules.classroomId),
          eq(classroomMembers.userId, attendance.userId),
          eq(classroomMembers.status, "active"),
        ),
      )
      .where(inClass(classroomId))
      .groupBy(attendance.scheduleId),
  ]);
  const byId = new Map(counts.map((c) => [c.scheduleId, c]));
  return rows.map((row) => ({
    ...showSchedule(row),
    weekly: row.seriesId !== null,
    marked: byId.get(row.id)?.marked ?? 0,
    attended: byId.get(row.id)?.attended ?? 0,
  }));
}

// ---- Học sinh ----

const joined = (db: Database) =>
  db
    .select({
      id: classrooms.id,
      name: classrooms.name,
      description: classrooms.description,
      subject: sql<Subject>`${classrooms.subject}`,
      grade: classrooms.grade,
      teacher: users.displayName,
    })
    .from(classrooms)
    .innerJoin(classroomMembers, eq(classroomMembers.classroomId, classrooms.id))
    .innerJoin(users, eq(users.id, classrooms.teacherId));

export async function listMyClassrooms(db: Database, userId: string): Promise<MyClassroom[]> {
  const rows = await joined(db).where(memberOf(userId)).orderBy(asc(classrooms.name));
  if (rows.length === 0) return [];
  const next = await db
    .selectDistinctOn([classroomSchedules.classroomId])
    .from(classroomSchedules)
    .where(
      and(
        inArray(
          classroomSchedules.classroomId,
          rows.map((r) => r.id),
        ),
        eq(classroomSchedules.status, "scheduled"),
        gte(classroomSchedules.endsAt, new Date()),
      ),
    )
    .orderBy(asc(classroomSchedules.classroomId), asc(classroomSchedules.startsAt));
  return rows.map((r) => {
    const session = next.find((s) => s.classroomId === r.id);
    return { ...r, nextSession: session ? toSchedule(session) : null };
  });
}

/** Người ngoài lớp nhận 404, nên không thấy cả lịch lẫn link học. */
export async function loadClassroom(db: Database, id: string, userId: string): Promise<Classroom> {
  const [row] = await joined(db).where(and(eq(classrooms.id, id), memberOf(userId)));
  if (!row) throw notFound();
  const [schedules, assigned, examList] = await Promise.all([
    sessionsFor(db, id, userId),
    listForStudent(db, userId, id),
    listExams(db, userId, id),
  ]);
  return classroomSchema.parse({ ...row, schedules, assignments: assigned, exams: examList });
}

export async function joinClassroom(db: Database, joinCode: string, userId: string) {
  return db.transaction(async (tx) => {
    const [classroom] = await tx
      .select()
      .from(classrooms)
      .where(and(eq(classrooms.joinCode, joinCode), eq(classrooms.status, "active")))
      .for("update");
    if (!classroom) {
      throw new AppError(404, "CODE_NOT_FOUND", "Không có lớp nào dùng mã này. Xem lại từng chữ.");
    }
    if (classroom.teacherId === userId) throw conflict("OWN_CLASS", "Đây là lớp bạn đang dạy");
    const [member] = await tx
      .select({ status: classroomMembers.status })
      .from(classroomMembers)
      .where(
        and(eq(classroomMembers.classroomId, classroom.id), eq(classroomMembers.userId, userId)),
      );
    if (member?.status === "removed") {
      throw new AppError(
        403,
        "REMOVED_FROM_CLASS",
        "Em đã ra khỏi lớp này. Muốn vào lại thì nhờ thầy cô thêm em.",
      );
    }
    if (!member) await addToClass(tx, classroom.id, userId);
    return classroom.id;
  });
}

export async function addToClass(tx: Database, classroomId: string, userId: string) {
  const size = await tx.$count(
    classroomMembers,
    and(eq(classroomMembers.classroomId, classroomId), eq(classroomMembers.status, "active")),
  );
  if (size >= MAX_MEMBERS) throw conflict("CLASS_FULL", `Lớp đã đủ ${MAX_MEMBERS} học sinh`);
  await tx
    .insert(classroomMembers)
    .values({ classroomId, userId })
    .onConflictDoUpdate({
      target: [classroomMembers.classroomId, classroomMembers.userId],
      set: { status: "active", joinedAt: new Date() },
    });
}

// ---- Giáo viên ----

const memberCount = sql<number>`(select count(*)::int from ${classroomMembers} where ${classroomMembers.classroomId} = ${classrooms.id} and ${classroomMembers.status} = 'active')`;
const taught = (db: Database) =>
  db
    .select({ classroom: classrooms, teacher: users.displayName, memberCount })
    .from(classrooms)
    .innerJoin(users, eq(users.id, classrooms.teacherId));
const toTaught = ({
  classroom: { id, name, description, subject, grade, status },
  teacher,
  memberCount: size,
}: Awaited<ReturnType<typeof taught>>[number]): TeacherClassroomSummary => ({
  id,
  name,
  description,
  subject: subject as Subject,
  grade,
  status: status as TeacherClassroomSummary["status"],
  teacher,
  memberCount: size,
});

export async function listClassrooms(db: Database, user: AuthUser) {
  const rows = await taught(db).where(managed(user)).orderBy(desc(classrooms.createdAt));
  return rows.map(toTaught);
}

/** Khoá lớp tới hết transaction, sau khi biết người gọi phụ trách lớp đó. */
export async function lockClassroom(tx: Database, id: string, user: AuthUser) {
  const [classroom] = await tx
    .select()
    .from(classrooms)
    .where(and(eq(classrooms.id, id), managed(user)))
    .for("update");
  if (!classroom) throw notFound();
  return classroom;
}

export async function loadTeacherClassroom(
  db: Database,
  id: string,
  user: AuthUser,
): Promise<TeacherClassroom> {
  const [row] = await taught(db).where(and(eq(classrooms.id, id), managed(user)));
  if (!row) throw notFound();
  const [members, schedules, assigned, examList] = await Promise.all([
    activeMembers(db, id),
    taughtSessions(db, id),
    db
      .select()
      .from(assignments)
      .where(eq(assignments.classroomId, id))
      .orderBy(desc(assignments.createdAt)),
    db.select().from(exams).where(eq(exams.classroomId, id)).orderBy(desc(exams.createdAt)),
  ]);
  const items = await itemsOf(
    db,
    assigned.map((a) => a.id),
  );
  const tracked = assigned.filter((a) => a.status === "published").slice(0, TRACKED);
  return teacherClassroomSchema.parse({
    ...toTaught(row),
    joinCode: row.classroom.joinCode,
    members,
    schedules,
    assignments: assigned.map((a) => {
      const own = items.filter((i) => i.assignmentId === a.id);
      return {
        ...a,
        opensAt: iso(a.opensAt),
        dueAt: iso(a.dueAt),
        itemCount: own.length,
        points: own.reduce((sum, i) => sum + i.points, 0),
      };
    }),
    exams: examList.map((e) => ({
      ...e,
      startsAt: iso(e.startsAt),
      endsAt: iso(e.endsAt),
      attempt: null,
    })),
    cells: await classCells(
      db,
      tracked,
      items.filter((i) => tracked.some((t) => t.id === i.assignmentId)),
      members,
    ),
  });
}

export async function createClassroom(
  db: Database,
  user: AuthUser,
  values: z.output<typeof createClassroomInputSchema>,
): Promise<string> {
  // Trùng mã gần như không xảy ra; nếu có thì thử mã khác thay vì báo lỗi.
  for (let i = 0; i < 5; i++) {
    const [created] = await db
      .insert(classrooms)
      .values({ ...values, teacherId: user.id, joinCode: newJoinCode() })
      .onConflictDoNothing({ target: classrooms.joinCode })
      .returning({ id: classrooms.id });
    if (created) return created.id;
  }
  throw new Error("Không tạo được mã lớp");
}

export function updateClassroom(
  db: Database,
  id: string,
  user: AuthUser,
  change: Omit<z.output<typeof updateClassroomInputSchema>, "id">,
) {
  return db.transaction(async (tx) => {
    const before = await lockClassroom(tx, id, user);
    // drizzle báo lỗi khi không có cột nào để ghi.
    await tx
      .update(classrooms)
      .set({ ...change, updatedAt: new Date() })
      .where(eq(classrooms.id, id));
    if (change.status && change.status !== before.status) {
      await audit(
        tx,
        user,
        `classroom.${change.status === "archived" ? "archive" : "restore"}`,
        id,
      );
    }
  });
}

/** Đổi mã khi mã cũ lọt ra ngoài. Người đã ở trong lớp không bị ảnh hưởng. */
export function changeJoinCode(db: Database, id: string, user: AuthUser) {
  return db.transaction(async (tx) => {
    await lockClassroom(tx, id, user);
    await tx.update(classrooms).set({ joinCode: newJoinCode() }).where(eq(classrooms.id, id));
    await audit(tx, user, "classroom.change_code", id);
  });
}

export function addMember(db: Database, id: string, user: AuthUser, email: string) {
  return db.transaction(async (tx) => {
    const classroom = await lockClassroom(tx, id, user);
    const [student] = await tx
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(email.includes("@") ? users.email : users.username, email),
          eq(users.status, "active"),
        ),
      );
    if (!student) throw invalid("email", "Chưa có tài khoản nào như vậy");
    if (student.id === classroom.teacherId) throw invalid("email", "Đây là giáo viên của lớp");
    const [member] = await tx
      .select({ status: classroomMembers.status })
      .from(classroomMembers)
      .where(and(eq(classroomMembers.classroomId, id), eq(classroomMembers.userId, student.id)));
    if (member?.status === "active") throw invalid("email", "Học sinh này đã ở trong lớp");
    await addToClass(tx, id, student.id);
    await audit(tx, user, "classroom.add_member", id, { after: { userId: student.id } });
    await notify(tx, [student.id], {
      type: "classroom",
      title: `Em được thêm vào lớp ${classroom.name}`,
      body: "Mở lớp để xem lịch học và bài được giao.",
      link: `/lop/${id}`,
    });
  });
}

export function removeMember(db: Database, id: string, user: AuthUser, userId: string) {
  return db.transaction(async (tx) => {
    await lockClassroom(tx, id, user);
    const [removed] = await tx
      .update(classroomMembers)
      .set({ status: "removed" })
      .where(and(eq(classroomMembers.classroomId, id), eq(classroomMembers.userId, userId)))
      .returning({ userId: classroomMembers.userId });
    if (!removed) throw notFound();
    await audit(tx, user, "classroom.remove_member", id, { before: { userId } });
  });
}

const WEEK_MS = 7 * 86_400_000;
interface ScheduleContent {
  title: string;
  startsAt: string;
  endsAt: string;
  meetingUrl: string | null;
}
const toScheduleRow = ({ title, startsAt, endsAt, meetingUrl }: ScheduleContent) => ({
  title,
  startsAt: new Date(startsAt),
  endsAt: new Date(endsAt),
  meetingUrl,
  meetingProvider: meetingUrl ? meetingProvider(meetingUrl) : null,
});

export function addSchedule(
  db: Database,
  classroomId: string,
  user: AuthUser,
  { weeks, ...content }: ScheduleContent & { weeks: number },
) {
  return db.transaction(async (tx) => {
    const classroom = await lockClassroom(tx, classroomId, user);
    const values = toScheduleRow(content);
    const seriesId = weeks > 1 ? randomUUID() : null;
    // Việt Nam không đổi giờ theo mùa, nên cộng đúng bảy ngày là cùng giờ tuần sau.
    const shift = (date: Date, week: number) => new Date(date.getTime() + week * WEEK_MS);
    await tx.insert(classroomSchedules).values(
      Array.from({ length: weeks }, (_, week) => ({
        classroomId,
        ...values,
        seriesId,
        startsAt: shift(values.startsAt, week),
        endsAt: shift(values.endsAt, week),
      })),
    );
    await notifyClass(tx, classroomId, {
      type: "schedule",
      title: `Buổi học mới: ${values.title}`,
      body:
        weeks > 1
          ? `Lớp ${classroom.name}, ${weeks} buổi, mỗi tuần một buổi, bắt đầu lúc ${when(values.startsAt)}.`
          : `Lớp ${classroom.name}, lúc ${when(values.startsAt)}.`,
      link: `/lop/${classroomId}`,
    });
  });
}

async function lockSchedule(tx: Database, id: string, user: AuthUser) {
  const [found] = await tx
    .select({ schedule: classroomSchedules, classroom: classrooms })
    .from(classroomSchedules)
    .innerJoin(classrooms, eq(classrooms.id, classroomSchedules.classroomId))
    .where(and(eq(classroomSchedules.id, id), managed(user)))
    .for("update", { of: classroomSchedules });
  if (!found) throw notFound();
  if (found.schedule.status === "cancelled") {
    throw conflict("SCHEDULE_CANCELLED", "Buổi học này đã huỷ");
  }
  return found;
}

export function saveSchedule(
  db: Database,
  id: string,
  user: AuthUser,
  content: ScheduleContent,
): Promise<string> {
  return db.transaction(async (tx) => {
    const { schedule, classroom } = await lockSchedule(tx, id, user);
    const values = toScheduleRow(content);
    await tx.update(classroomSchedules).set(values).where(eq(classroomSchedules.id, id));
    // Sửa chính tả thì không cần báo; đổi giờ thì phải báo.
    if (schedule.startsAt.getTime() !== values.startsAt.getTime()) {
      await notifyClass(tx, classroom.id, {
        type: "schedule",
        title: `Đổi giờ học: ${values.title}`,
        body: `Lớp ${classroom.name} chuyển sang ${when(values.startsAt)}.`,
        link: `/lop/${classroom.id}`,
      });
    }
    return classroom.id;
  });
}

export function cancelSchedule(
  db: Database,
  id: string,
  user: AuthUser,
  scope: CancelScope,
): Promise<string> {
  return db.transaction(async (tx) => {
    const { schedule, classroom } = await lockSchedule(tx, id, user);
    const series = scope === "following" ? schedule.seriesId : null;
    const gone = await tx
      .update(classroomSchedules)
      .set({ status: "cancelled" })
      .where(
        and(
          eq(classroomSchedules.status, "scheduled"),
          series
            ? and(
                eq(classroomSchedules.seriesId, series),
                gte(classroomSchedules.startsAt, schedule.startsAt),
              )
            : eq(classroomSchedules.id, id),
        ),
      )
      .returning({ endsAt: classroomSchedules.endsAt });
    const now = new Date();
    if (gone.some((s) => s.endsAt > now)) {
      const from = when(schedule.startsAt);
      await notifyClass(tx, classroom.id, {
        type: "schedule",
        title: `Nghỉ buổi: ${schedule.title}`,
        body:
          gone.length > 1
            ? `Lớp ${classroom.name}, ${gone.length} buổi hằng tuần kể từ ${from} đã huỷ.`
            : `Lớp ${classroom.name}, buổi ${from} đã huỷ.`,
        link: `/lop/${classroom.id}`,
      });
    }
    return classroom.id;
  });
}

// ---- Điểm danh ----

export async function loadAttendance(
  db: Database,
  id: string,
  user: AuthUser,
): Promise<AttendanceSheet> {
  const [found] = await db
    .select({ classroomId: classrooms.id })
    .from(classroomSchedules)
    .innerJoin(classrooms, eq(classrooms.id, classroomSchedules.classroomId))
    .where(and(eq(classroomSchedules.id, id), managed(user)));
  if (!found) throw notFound();
  const [members, marks] = await Promise.all([
    activeMembers(db, found.classroomId),
    db
      .select({ userId: attendance.userId, status: attendance.status })
      .from(attendance)
      .where(eq(attendance.scheduleId, id)),
  ]);
  const byId = new Map(marks.map((m) => [m.userId, m.status]));
  return attendanceSheetSchema.parse({
    students: members.map((m) => ({ ...m, status: byId.get(m.id) ?? null })),
  });
}

export function saveAttendance(
  db: Database,
  id: string,
  user: AuthUser,
  marks: { userId: string; status: AttendanceStatus }[],
): Promise<string> {
  return db.transaction(async (tx) => {
    const { schedule, classroom } = await lockSchedule(tx, id, user);
    if (schedule.startsAt.getTime() - Date.now() > ATTENDANCE_OPENS_MS) {
      throw conflict("TOO_EARLY", "Buổi này chưa tới giờ nên chưa điểm danh được");
    }
    const members = new Set((await activeMembers(tx, classroom.id)).map((m) => m.id));
    if (marks.some((m) => !members.has(m.userId))) {
      throw invalid("marks", "Có em không còn trong lớp. Tải lại trang rồi điểm danh lại.");
    }
    await tx
      .insert(attendance)
      .values(marks.map((m) => ({ ...m, scheduleId: id, markedBy: user.id })))
      .onConflictDoUpdate({
        target: [attendance.scheduleId, attendance.userId],
        set: {
          status: sql`excluded.status`,
          markedBy: sql`excluded.marked_by`,
          updatedAt: new Date(),
        },
      });
    return classroom.id;
  });
}
