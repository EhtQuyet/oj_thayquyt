import type { ScoringPolicy, Work } from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, asc, eq, inArray, isNotNull, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { snapshotPoints } from "./attempts.ts";
import { round } from "./shared.ts";

const {
  assignmentAnswers,
  assignmentGrades,
  assignmentItems,
  assignments,
  attempts,
  classroomMembers,
  journeyLevels,
  journeyRuns,
  scratchSubmissions,
  submissions,
  users,
} = schema;

/** Một lần nộp cho một mục của bài giao, bất kể nằm ở bảng nào. */
interface Entry {
  id: string;
  submittedAt: Date;
  /** null khi chưa có điểm. */
  score: number | null;
  total: number;
  pending: "doing" | "judging" | "waiting" | null;
  /** Máy chấm trục trặc: không tính vào số lần nộp. */
  broken?: boolean;
}
interface Grade {
  score: number | null;
  feedback: string;
  gradedAt: Date;
  grader: string;
}

const keyOf = (itemId: string, userId: string) => `${itemId}:${userId}`;

/**
 * Chặng hành trình không có lần nộp: thắng Thần Hộ Môn là xong, chưa thắng thì tính theo số ải đã
 * qua. Ải em qua từ trước khi được giao vẫn tính. Lớp không nhận bài trễ thì chỉ tính tới hạn nộp.
 */
async function journeyEntries(db: Database, itemIds: string[], userId?: string) {
  const items = await db
    .select({
      id: assignmentItems.id,
      dueAt: assignments.dueAt,
      latePolicy: assignments.latePolicy,
      total: sql<number>`(select count(*)::int from ${journeyLevels} l where l.chapter_id = ${assignmentItems.journeyId})`,
    })
    .from(assignmentItems)
    .innerJoin(assignments, eq(assignments.id, assignmentItems.assignmentId))
    .where(and(inArray(assignmentItems.id, itemIds), isNotNull(assignmentItems.journeyId)));
  if (items.length === 0) return [];
  const rows = await db
    .select({
      itemId: assignmentItems.id,
      userId: journeyRuns.userId,
      levelId: journeyLevels.id,
      kind: journeyLevels.kind,
      runId: journeyRuns.id,
      startedAt: journeyRuns.startedAt,
      finishedAt: journeyRuns.finishedAt,
    })
    .from(assignmentItems)
    .innerJoin(assignments, eq(assignments.id, assignmentItems.assignmentId))
    .innerJoin(journeyLevels, eq(journeyLevels.chapterId, assignmentItems.journeyId))
    .innerJoin(journeyRuns, eq(journeyRuns.levelId, journeyLevels.id))
    .innerJoin(
      classroomMembers,
      and(
        eq(classroomMembers.classroomId, assignments.classroomId),
        eq(classroomMembers.userId, journeyRuns.userId),
      ),
    )
    .where(
      and(
        inArray(
          assignmentItems.id,
          items.map((i) => i.id),
        ),
        userId ? eq(journeyRuns.userId, userId) : undefined,
      ),
    )
    .orderBy(asc(journeyRuns.finishedAt), asc(journeyRuns.startedAt));
  const now = new Date();
  return items.flatMap(({ id, dueAt, latePolicy, total }) => {
    const own = rows.filter((r) => r.itemId === id);
    return [...new Set(own.map((r) => r.userId))].map((user) => {
      const mine = own.filter((r) => r.userId === user);
      const firsts = new Map<string, { runId: string; kind: string; at: Date }>();
      for (const { levelId, kind, runId, finishedAt } of mine) {
        if (!finishedAt || (latePolicy === "block" && dueAt && finishedAt > dueAt)) continue;
        if (!firsts.has(levelId)) firsts.set(levelId, { runId, kind, at: finishedAt });
      }
      const passed = [...firsts.values()];
      const won = passed.find((p) => p.kind === "boss");
      const last = won ?? passed.at(-1);
      const closed = dueAt !== null && now > dueAt;
      const entry: Entry = {
        id: last?.runId ?? mine[0]?.runId ?? id,
        submittedAt: last?.at ?? mine[0]?.startedAt ?? now,
        score: won ? total : passed.length,
        total,
        // Còn hạn thì em vẫn đang đi, chưa chốt điểm.
        pending: won || (closed && passed.length > 0) ? null : "doing",
      };
      return { itemId: id, userId: user, entry };
    });
  });
}

/** Đọc mọi lần nộp và phần giáo viên chấm của các mục, để mọi trang tính điểm theo cùng một cách. */
export async function loadEntries(db: Database, itemIds: string[], userId?: string) {
  const entries = new Map<string, Entry[]>();
  const grades = new Map<string, Grade>();
  /** Lượt chơi là của em chứ không của bài giao, nên bỏ mục đi cũng không mất gì. */
  const played = new Set<string>();
  if (itemIds.length > 0) {
    const mine = (item: AnyPgColumn, user: AnyPgColumn): SQL | undefined =>
      and(inArray(item, itemIds), userId ? eq(user, userId) : undefined);
    const [code, projects, quizzes, answers, graded, journeys] = await Promise.all([
      db
        .select({
          id: submissions.id,
          itemId: submissions.assignmentItemId,
          userId: submissions.userId,
          submittedAt: submissions.submittedAt,
          status: submissions.status,
          verdict: submissions.verdict,
          score: submissions.score,
        })
        .from(submissions)
        .where(mine(submissions.assignmentItemId, submissions.userId)),
      db
        .select({
          id: scratchSubmissions.id,
          itemId: scratchSubmissions.assignmentItemId,
          userId: scratchSubmissions.userId,
          submittedAt: scratchSubmissions.submittedAt,
          score: scratchSubmissions.score,
        })
        .from(scratchSubmissions)
        .where(mine(scratchSubmissions.assignmentItemId, scratchSubmissions.userId)),
      db
        .select({
          id: attempts.id,
          itemId: attempts.assignmentItemId,
          userId: attempts.userId,
          startedAt: attempts.startedAt,
          submittedAt: attempts.submittedAt,
          score: attempts.questionScore,
          total: snapshotPoints,
          waiting: attempts.waiting,
        })
        .from(attempts)
        .where(mine(attempts.assignmentItemId, attempts.userId)),
      db
        .select({
          id: assignmentAnswers.id,
          itemId: assignmentAnswers.assignmentItemId,
          userId: assignmentAnswers.userId,
          submittedAt: assignmentAnswers.submittedAt,
        })
        .from(assignmentAnswers)
        .where(mine(assignmentAnswers.assignmentItemId, assignmentAnswers.userId)),
      db
        .select({ grade: assignmentGrades, grader: users.displayName })
        .from(assignmentGrades)
        .innerJoin(users, eq(users.id, assignmentGrades.gradedBy))
        .where(mine(assignmentGrades.assignmentItemId, assignmentGrades.userId)),
      journeyEntries(db, itemIds, userId),
    ]);
    const add = (itemId: string | null, user: string, entry: Entry) => {
      const key = keyOf(itemId ?? "", user);
      const list = entries.get(key);
      if (list) list.push(entry);
      else entries.set(key, [entry]);
    };
    for (const { id, itemId, userId: user, submittedAt, status, verdict, score } of code) {
      const broken = verdict === "SYSTEM_ERROR";
      add(itemId, user, {
        id,
        submittedAt,
        score: broken ? null : score,
        total: 100,
        pending: status === "FINAL" ? null : "judging",
        broken,
      });
    }
    for (const { id, itemId, userId: user, submittedAt, score } of projects) {
      const pending = score === null ? "waiting" : null;
      add(itemId, user, { id, submittedAt, score, total: 100, pending });
    }
    for (const { id, itemId, userId: user, startedAt, submittedAt, total, ...row } of quizzes) {
      const pending = submittedAt === null ? "doing" : row.waiting > 0 ? "waiting" : null;
      // Còn câu tự luận chưa chấm thì chưa có điểm cả bài.
      const score = pending ? null : row.score;
      add(itemId, user, { id, submittedAt: submittedAt ?? startedAt, score, total, pending });
    }
    for (const { id, itemId, userId: user, submittedAt } of answers) {
      add(itemId, user, { id, submittedAt, score: null, total: 100, pending: "waiting" });
    }
    for (const { itemId, userId: user, entry } of journeys) {
      add(itemId, user, entry);
      played.add(keyOf(itemId, user));
    }
    for (const list of entries.values()) {
      list.sort((a, b) => a.submittedAt.getTime() - b.submittedAt.getTime());
    }
    for (const { grade, grader } of graded) {
      grades.set(keyOf(grade.assignmentItemId, grade.userId), { ...grade, grader });
    }
  }
  return {
    entries: (itemId: string, user: string) => entries.get(keyOf(itemId, user)) ?? [],
    grade: (itemId: string, user: string) => grades.get(keyOf(itemId, user)),
    /** Mục đã có ai làm hoặc được chấm chưa. */
    used: (itemId: string) =>
      [...[...entries.keys()].filter((key) => !played.has(key)), ...grades.keys()].some((key) =>
        key.startsWith(`${itemId}:`),
      ),
  };
}
export type Entries = Awaited<ReturnType<typeof loadEntries>>;

interface Rules {
  points: number;
  dueAt: Date | null;
  scoringPolicy: string;
  /** Giấu điểm tự chấm vì chưa tới lúc công bố. Điểm giáo viên cho thì luôn hiện. */
  hideAuto?: boolean;
}

/** Tình trạng một mục của một học sinh. Điểm giáo viên sửa tay luôn thay điểm tự chấm. */
export function toWork(rules: Rules, all: Entry[], grade: Grade | undefined): Work {
  const sent = all.filter((e) => e.pending !== "doing" && !e.broken);
  const latest = sent.at(-1);
  const best = sent.reduce<Entry | undefined>((top, e) => {
    if (e.score === null) return top;
    const ratio = (x: Entry) => (x.score ?? 0) / Math.max(x.total, 1);
    return !top || ratio(e) > ratio(top) ? e : top;
  }, undefined);
  const counted = (rules.scoringPolicy as ScoringPolicy) === "last" ? latest : (best ?? latest);
  const auto =
    counted && counted.score !== null && !rules.hideAuto
      ? round((counted.score / Math.max(counted.total, 1)) * rules.points)
      : null;
  const unread = latest?.pending === "waiting" && !(grade && grade.gradedAt >= latest.submittedAt);
  let state: Work["state"] = "done";
  if (!latest) {
    if (all.some((e) => e.pending === "doing")) state = "doing";
    else if (grade?.score == null) state = "none";
  } else if (latest.pending === "judging") state = "judging";
  else if (unread) state = "waiting";
  return {
    state,
    score: grade?.score ?? auto,
    late: counted !== undefined && rules.dueAt !== null && counted.submittedAt > rules.dueAt,
    attempts: sent.length,
  };
}

/** Gộp các mục thành tình trạng cả bài giao. */
export function sumWork(works: Work[]) {
  const scores = works.flatMap((w) => (w.score === null ? [] : [w.score]));
  return {
    done: works.filter((w) => w.state !== "none" && w.state !== "doing").length,
    waiting: works.filter((w) => w.state === "waiting").length,
    score: scores.length > 0 ? round(scores.reduce((sum, s) => sum + s, 0)) : null,
    late: works.some((w) => w.late),
  };
}
