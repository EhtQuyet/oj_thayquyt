import type { auditListQuerySchema } from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, desc, eq, inArray, or } from "drizzle-orm";
import type { AnyPgColumn, PgTable } from "drizzle-orm/pg-core";
import type { z } from "zod";

const {
  assignments,
  auditLogs,
  classrooms,
  contests,
  courses,
  exams,
  posts,
  problems,
  scratchActivities,
  users,
} = schema;
export const AUDIT_PAGE = 30;

const named = (table: PgTable, id: AnyPgColumn, name: AnyPgColumn) => ({ table, id, name });
/** Loại không có ở đây (bài nộp, điểm một mục) thì nhật ký chỉ ghi loại, không có tên riêng. */
const NAMED: Record<string, ReturnType<typeof named>> = {
  user: named(users, users.id, users.displayName),
  course: named(courses, courses.id, courses.title),
  problem: named(problems, problems.id, problems.title),
  scratch_activity: named(scratchActivities, scratchActivities.id, scratchActivities.title),
  classroom: named(classrooms, classrooms.id, classrooms.name),
  assignment: named(assignments, assignments.id, assignments.title),
  exam: named(exams, exams.id, exams.title),
  contest: named(contests, contests.id, contests.title),
  post: named(posts, posts.id, posts.title),
};

type Row = { resourceType: string; resourceId: string | null };

async function namesOf(db: Database, rows: Row[]): Promise<Map<string, string>> {
  const found = await Promise.all(
    Object.entries(NAMED).map(async ([type, { table, id, name }]) => {
      const ids = rows.flatMap((r) =>
        r.resourceType === type && r.resourceId ? [r.resourceId] : [],
      );
      if (ids.length === 0) return [];
      return db.select({ id, name }).from(table).where(inArray(id, ids));
    }),
  );
  return new Map(found.flat().map((r) => [String(r.id), String(r.name)]));
}

export async function listAudit(
  db: Database,
  { group, user, page }: z.output<typeof auditListQuerySchema>,
) {
  const where = and(
    group ? eq(auditLogs.resourceType, group) : undefined,
    user
      ? or(
          eq(auditLogs.actorUserId, user),
          and(eq(auditLogs.resourceType, "user"), eq(auditLogs.resourceId, user)),
        )
      : undefined,
  );
  const [rows, total] = await Promise.all([
    db
      .select({ log: auditLogs, actorName: users.displayName })
      .from(auditLogs)
      .leftJoin(users, eq(users.id, auditLogs.actorUserId))
      .where(where)
      .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
      .limit(AUDIT_PAGE)
      .offset((page - 1) * AUDIT_PAGE),
    db.$count(auditLogs, where),
  ]);
  const names = await namesOf(
    db,
    rows.map((r) => r.log),
  );
  return {
    data: rows.map(({ log, actorName }) => ({
      id: log.id,
      action: log.action,
      actor: log.actorUserId && actorName ? { id: log.actorUserId, displayName: actorName } : null,
      resourceType: log.resourceType,
      resourceId: log.resourceId,
      resourceName: names.get(log.resourceId ?? "") ?? null,
      before: log.beforeJson,
      after: log.afterJson,
      createdAt: log.createdAt.toISOString(),
    })),
    meta: { page, pageSize: AUDIT_PAGE, total },
  };
}
