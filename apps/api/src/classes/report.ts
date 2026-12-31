import {
  type ClassReport,
  classReportSchema,
  HELP_RULES,
  type HelpReason,
  totalPoints,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, desc, eq, inArray, isNull, lte, or } from "drizzle-orm";
import type { AuthUser } from "../auth/sessions.ts";
import { closeAttempts, itemsOf } from "./assignments.ts";
import { attemptScore, closeExpired, codeScores, readQuestions } from "./attempts.ts";
import { byName, iso, managed, notFound } from "./shared.ts";
import { loadEntries, sumWork, toWork } from "./work.ts";

const {
  assignments,
  attempts,
  attendance,
  classroomMembers,
  classrooms,
  classroomSchedules,
  examProblems,
  exams,
  users,
} = schema;
const DAY_MS = 86_400_000;

export const average = (values: number[]) =>
  values.length > 0 ? Math.round(values.reduce((sum, v) => sum + v, 0) / values.length) : null;

/**
 * Mọi việc của cả lớp, tính sẵn theo từng em. Báo cáo lớp và phiếu tháng cùng lấy từ đây nên không
 * lệch nhau. Chỉ có việc các em làm trong lớp này, không lộ việc tự học ở nơi khác.
 */
export async function gatherWork(db: Database, id: string, user: AuthUser, now: Date) {
  const [classroom] = await db
    .select({ id: classrooms.id, name: classrooms.name, teacher: users.displayName })
    .from(classrooms)
    .innerJoin(users, eq(users.id, classrooms.teacherId))
    .where(and(eq(classrooms.id, id), managed(user)));
  if (!classroom) throw notFound();
  const [members, given, held] = await Promise.all([
    db
      .select({
        id: users.id,
        displayName: users.displayName,
        joinedAt: classroomMembers.joinedAt,
      })
      .from(classroomMembers)
      .innerJoin(users, eq(users.id, classroomMembers.userId))
      .where(and(eq(classroomMembers.classroomId, id), eq(classroomMembers.status, "active"))),
    db
      .select()
      .from(assignments)
      .where(
        and(
          eq(assignments.classroomId, id),
          eq(assignments.status, "published"),
          or(isNull(assignments.opensAt), lte(assignments.opensAt, now)),
        ),
      )
      .orderBy(desc(assignments.publishedAt)),
    db
      .select()
      .from(exams)
      .where(
        and(eq(exams.classroomId, id), eq(exams.status, "published"), lte(exams.startsAt, now)),
      )
      .orderBy(desc(exams.startsAt)),
  ]);
  const marks = await db
    .select({
      userId: attendance.userId,
      status: attendance.status,
      startsAt: classroomSchedules.startsAt,
    })
    .from(attendance)
    .innerJoin(classroomSchedules, eq(classroomSchedules.id, attendance.scheduleId))
    .where(and(eq(classroomSchedules.classroomId, id), eq(classroomSchedules.status, "scheduled")));
  members.sort((a, b) => byName(a.displayName, b.displayName));

  const items = await itemsOf(
    db,
    given.map((a) => a.id),
  );
  const itemIds = items.map((i) => i.id);
  await closeAttempts(db, itemIds);
  const entries = await loadEntries(db, itemIds);
  const sheets = await examSheets(
    db,
    held.map((e) => e.id),
  );

  const homework = given.map((row) => {
    const own = items.filter((i) => i.assignmentId === row.id);
    const points = own.reduce((sum, i) => sum + i.points, 0);
    const overdue = row.dueAt !== null && row.dueAt < now;
    const cells = members.flatMap((m) => {
      const sent = own.flatMap((i) =>
        entries.entries(i.id, m.id).flatMap((e) => (e.pending === "doing" ? [] : [e.submittedAt])),
      );
      const work = sumWork(
        own.map((i) =>
          toWork(
            { points: i.points, dueAt: row.dueAt, scoringPolicy: row.scoringPolicy },
            entries.entries(i.id, m.id),
            entries.grade(i.id, m.id),
          ),
        ),
      );
      // Em vào lớp sau hạn nộp thì không bị tính là thiếu bài cũ.
      const expected = row.dueAt === null || row.dueAt >= m.joinedAt || work.done > 0;
      if (!expected) return [];
      const full = work.done >= own.length;
      // Đang chờ chấm thì chưa tính, để điểm tạm không kéo trung bình xuống.
      const settled = work.score !== null && work.waiting === 0 && points > 0 && (full || overdue);
      return [
        {
          userId: m.id,
          full,
          missing: overdue && !full,
          late: work.late,
          started: work.done > 0,
          percent: settled ? ((work.score ?? 0) / points) * 100 : null,
          sent,
        },
      ];
    });
    return { row, items: own, cells };
  });

  const tests = held.map((exam) => {
    const total = totalPoints(readQuestions(exam.questionsJson)) + sheets.pointsOf(exam.id);
    const closed = exam.endsAt !== null && exam.endsAt < now;
    const cells = members.flatMap((m) => {
      const sheet = sheets.of(exam.id, m.id);
      if (!sheet && exam.endsAt !== null && exam.endsAt < m.joinedAt) return [];
      const percent =
        sheet?.score != null && total > 0 ? Math.min(100, (sheet.score / total) * 100) : null;
      return [
        {
          userId: m.id,
          sheet,
          submitted: sheet?.submitted ?? false,
          missed: closed && !sheet,
          percent,
        },
      ];
    });
    return { exam, cells };
  });
  return { classroom, members, homework, tests, marks, entries };
}

export async function classReport(
  db: Database,
  id: string,
  user: AuthUser,
  now = new Date(),
): Promise<ClassReport> {
  const { classroom, members, homework, tests, marks } = await gatherWork(db, id, user, now);
  return classReportSchema.parse({
    classroom,
    createdAt: now.toISOString(),
    students: members.map((m) => {
      const mine = homework.flatMap(({ cells }) => cells.filter((c) => c.userId === m.id));
      const sat = tests.flatMap(({ cells }) => cells.filter((c) => c.userId === m.id));
      const seen = marks.filter((k) => k.userId === m.id).map((k) => k.status);
      const scores = mine.flatMap((c) => (c.percent === null ? [] : [c.percent]));
      const assignmentPercent = average(scores);
      const missing = mine.filter((c) => c.missing).length;
      const times = [
        ...mine.flatMap((c) => c.sent),
        ...sat.flatMap((c) => (c.sheet ? [c.sheet.at] : [])),
      ].map((d) => d.getTime());
      const last = times.length > 0 ? Math.max(...times) : null;
      const todo = mine.some((c) => !c.full);
      const quietSince = Math.max(last ?? 0, m.joinedAt.getTime());
      const help: HelpReason[] = [];
      if (missing >= HELP_RULES.missing) help.push("missing");
      if (
        assignmentPercent !== null &&
        scores.length >= HELP_RULES.lowNeeds &&
        assignmentPercent < HELP_RULES.lowPercent
      ) {
        help.push("low");
      }
      if (todo && now.getTime() - quietSince >= HELP_RULES.quietDays * DAY_MS) help.push("quiet");
      return {
        id: m.id,
        displayName: m.displayName,
        assigned: mine.length,
        done: mine.filter((c) => c.full).length,
        missing,
        late: mine.filter((c) => c.late).length,
        assignmentPercent,
        examPercent: average(sat.flatMap((c) => (c.percent === null ? [] : [c.percent]))),
        examsMissed: sat.filter((c) => c.missed).length,
        sessions: seen.length,
        attended: seen.filter((s) => s === "present" || s === "late").length,
        absent: seen.filter((s) => s === "absent").length,
        lastWorkAt: last === null ? null : new Date(last).toISOString(),
        help,
      };
    }),
    assignments: homework.map(({ row, cells }) => {
      const scores = cells.flatMap((c) => (c.percent === null ? [] : [c.percent]));
      return {
        id: row.id,
        title: row.title,
        dueAt: iso(row.dueAt),
        expected: cells.length,
        done: cells.filter((c) => c.full).length,
        graded: scores.length,
        percent: average(scores),
      };
    }),
    exams: tests.map(({ exam, cells }) => ({
      id: exam.id,
      title: exam.title,
      endsAt: iso(exam.endsAt),
      expected: cells.length,
      taken: cells.filter((c) => c.sheet).length,
      percent: average(cells.flatMap((c) => (c.percent === null ? [] : [c.percent]))),
    })),
  });
}

/** Điểm mọi lượt thi của nhiều kỳ thi, đọc một lần. Lượt chưa nộp hoặc còn bài đang chấm thì chưa có điểm. */
async function examSheets(db: Database, examIds: string[]) {
  const sheets = new Map<string, { at: Date; submitted: boolean; score: number | null }>();
  const parts =
    examIds.length > 0
      ? await db
          .select({
            examId: examProblems.examId,
            id: examProblems.problemId,
            points: examProblems.points,
          })
          .from(examProblems)
          .where(inArray(examProblems.examId, examIds))
      : [];
  const partsOf = (examId: string) => parts.filter((p) => p.examId === examId);
  if (examIds.length > 0) {
    const where = inArray(attempts.examId, examIds);
    await closeExpired(db, where);
    const rows = await db
      .select({
        id: attempts.id,
        examId: attempts.examId,
        userId: attempts.userId,
        startedAt: attempts.startedAt,
        submittedAt: attempts.submittedAt,
        questionScore: attempts.questionScore,
        waiting: attempts.waiting,
      })
      .from(attempts)
      .where(where);
    const code = await codeScores(
      db,
      rows.map((r) => r.id),
    );
    for (const row of rows) {
      const { score, judging } = attemptScore(row, partsOf(row.examId ?? ""), code);
      sheets.set(`${row.examId}:${row.userId}`, {
        at: row.submittedAt ?? row.startedAt,
        submitted: row.submittedAt !== null,
        score: row.submittedAt && !judging && row.waiting === 0 ? score : null,
      });
    }
  }
  return {
    of: (examId: string, userId: string) => sheets.get(`${examId}:${userId}`),
    pointsOf: (examId: string) => partsOf(examId).reduce((sum, p) => sum + p.points, 0),
  };
}
