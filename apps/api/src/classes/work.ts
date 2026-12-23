import type { ScoringPolicy, Work } from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, eq, inArray, type SQL, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { round } from "./shared.ts";

const { assignmentAnswers, assignmentGrades, attempts, scratchSubmissions, submissions, users } =
  schema;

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

/** Tổng điểm của các câu hỏi đã chụp lại, tính trong database để không phải tải cả đề. */
const snapshotPoints = sql<number>`(select coalesce(sum((q->>'points')::int), 0)::int from jsonb_array_elements(${attempts.questionsJson}) q)`;

/** Đọc mọi lần nộp và phần giáo viên chấm của các mục, để mọi trang tính điểm theo cùng một cách. */
export async function loadEntries(db: Database, itemIds: string[], userId?: string) {
  const entries = new Map<string, Entry[]>();
  const grades = new Map<string, Grade>();
  if (itemIds.length > 0) {
    const mine = (item: AnyPgColumn, user: AnyPgColumn): SQL | undefined =>
      and(inArray(item, itemIds), userId ? eq(user, userId) : undefined);
    const [code, projects, quizzes, answers, graded] = await Promise.all([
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
    for (const { id, itemId, userId: user, startedAt, submittedAt, score, total } of quizzes) {
      const pending = submittedAt === null ? "doing" : null;
      add(itemId, user, { id, submittedAt: submittedAt ?? startedAt, score, total, pending });
    }
    for (const { id, itemId, userId: user, submittedAt } of answers) {
      add(itemId, user, { id, submittedAt, score: null, total: 100, pending: "waiting" });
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
      [...entries.keys(), ...grades.keys()].some((key) => key.startsWith(`${itemId}:`)),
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
