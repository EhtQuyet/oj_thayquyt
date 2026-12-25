import { type RoleCode, TIME_ZONE } from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, asc, eq, type SQL, sql } from "drizzle-orm";
import { enqueueNotices } from "../auth/account-mail.ts";
import type { AuthUser } from "../auth/sessions.ts";
import { AppError } from "../errors.ts";

const { auditLogs, classroomMembers, classrooms, notifications, users } = schema;

export const CLASS_ROLES = ["teacher"] satisfies RoleCode[];

/** Giống nhau cho thứ không tồn tại và thứ của người khác, để không dò được. */
export const notFound = () => new AppError(404, "NOT_FOUND", "Không tìm thấy nội dung này");
export const conflict = (code: string, message: string) => new AppError(409, code, message);
export const invalid = (path: string, message: string) =>
  new AppError(422, "VALIDATION_ERROR", message, [{ path, message }]);

/** Lớp mà người này phụ trách. Khác với nội dung công khai, người duyệt bài không xem được lớp. */
export const managed = (user: AuthUser): SQL | undefined =>
  user.roles.includes("admin") ? undefined : eq(classrooms.teacherId, user.id);

/** Lớp đang mở mà người này là thành viên. */
export const memberOf = (userId: string) =>
  and(
    eq(classroomMembers.userId, userId),
    eq(classroomMembers.status, "active"),
    eq(classrooms.status, "active"),
  );

export const audit = (
  tx: Database,
  user: AuthUser,
  action: string,
  resourceId: string,
  change: { before?: unknown; after?: unknown } = {},
) =>
  tx.insert(auditLogs).values({
    actorUserId: user.id,
    action,
    resourceType: action.split(".")[0] ?? action,
    resourceId,
    beforeJson: change.before,
    afterJson: change.after,
  });

interface Message {
  type: "classroom" | "schedule" | "assignment" | "exam" | "contest" | "grade";
  title: string;
  body: string;
  link: string;
}

/** Ghi trong cùng transaction với việc được báo, nên không báo về thứ chưa xảy ra. */
export async function notify(tx: Database, userIds: string[], message: Message) {
  if (userIds.length === 0) return;
  const written = await tx
    .insert(notifications)
    .values(userIds.map((userId) => ({ userId, ...message })))
    .returning({ id: notifications.id });
  await enqueueNotices(
    tx,
    written.map((n) => n.id),
  );
}

export async function notifyClass(tx: Database, classroomId: string, message: Message) {
  const members = await tx
    .select({ id: classroomMembers.userId })
    .from(classroomMembers)
    .where(
      and(eq(classroomMembers.classroomId, classroomId), eq(classroomMembers.status, "active")),
    );
  await notify(
    tx,
    members.map((m) => m.id),
    message,
  );
}

const clock = new Intl.DateTimeFormat("vi-VN", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
export const when = (date: Date) => clock.format(date);
export const iso = (date: Date | null) => date?.toISOString() ?? null;
export const toDate = (value: string | null) => (value === null ? null : new Date(value));
export const round = (value: number) => Math.round(value * 100) / 100;

const vietnamese = new Intl.Collator("vi");
const givenName = (name: string) => name.trim().split(/\s+/).at(-1) ?? "";
/** Thứ tự như sổ điểm: theo tên gọi, trùng tên thì theo cả họ tên. */
const TITLE_MAX = 120;
/** Tên bản sao nằm cạnh bản gốc thì phải phân biệt được, và vẫn vừa giới hạn độ dài. */
export function copyTitle(title: string) {
  const mark = " (bản sao)";
  const base = title.endsWith(mark) ? title.slice(0, -mark.length) : title;
  return `${base.slice(0, TITLE_MAX - mark.length)}${mark}`;
}

/** Lớp nhận bản sao: phải đang mở và do người này phụ trách. */
export async function assertOpenClass(tx: Database, classroomId: string, user: AuthUser) {
  const found = await tx.$count(
    classrooms,
    and(eq(classrooms.id, classroomId), eq(classrooms.status, "active"), managed(user)),
  );
  if (found === 0) throw invalid("classroomId", "Lớp này đã cất hoặc không phải lớp của bạn");
}

export const byName = (a: string, b: string) =>
  vietnamese.compare(givenName(a), givenName(b)) || vietnamese.compare(a, b);

export async function activeMembers(db: Database, classroomId: string) {
  const members = await db
    .select({
      id: users.id,
      displayName: users.displayName,
      username: sql<
        string | null
      >`case when ${users.homeClassroomId} = ${classroomId} then ${users.username} end`,
    })
    .from(classroomMembers)
    .innerJoin(users, eq(users.id, classroomMembers.userId))
    .where(
      and(eq(classroomMembers.classroomId, classroomId), eq(classroomMembers.status, "active")),
    )
    .orderBy(asc(users.id));
  return members.sort((a, b) => byName(a.displayName, b.displayName));
}
