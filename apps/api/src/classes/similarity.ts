import { MAX_SIMILAR_PAIRS, type SimilarProblem, similarProblemSchema } from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, asc, desc, eq, isNotNull, type SQL, sql } from "drizzle-orm";
import type { AuthUser } from "../auth/sessions.ts";
import { findSimilar } from "../judge/similarity.ts";
import { managed, notFound } from "./shared.ts";

const {
  assignmentItems,
  assignments,
  attempts,
  classroomMembers,
  classrooms,
  examProblems,
  exams,
  problems,
  submissions,
  users,
} = schema;

/** So code đọc mọi bài của cả lớp nên nặng hơn các việc khác. */
export const COMPARES_PER_MINUTE = 30;

interface Problem {
  id: string;
  title: string;
}

/** Mỗi em lấy một bài mỗi ngôn ngữ: bài điểm cao nhất, bằng điểm thì bài nộp sau cùng. */
async function compare(
  db: Database,
  { id, title }: Problem,
  /** null: so mọi người đã nộp, không theo lớp. */
  classroomId: string | null,
  where: SQL,
): Promise<SimilarProblem> {
  const rows = await db
    .selectDistinctOn([submissions.userId, submissions.languageCode], {
      submissionId: submissions.id,
      userId: submissions.userId,
      student: users.displayName,
      languageCode: submissions.languageCode,
      sourceCode: submissions.sourceCode,
      submittedAt: submissions.submittedAt,
      score: submissions.score,
    })
    .from(submissions)
    .innerJoin(users, eq(users.id, submissions.userId))
    .leftJoin(attempts, eq(attempts.id, submissions.examAttemptId))
    .where(
      and(
        eq(submissions.problemId, id),
        where,
        classroomId
          ? sql`exists (select 1 from ${classroomMembers} where ${classroomMembers.userId} = ${submissions.userId}
              and ${classroomMembers.classroomId} = ${classroomId} and ${classroomMembers.status} = 'active')`
          : undefined,
      ),
    )
    .orderBy(
      submissions.userId,
      submissions.languageCode,
      sql`${submissions.score} desc nulls last`,
      desc(submissions.submittedAt),
    );
  const { pairs, skipped } = findSimilar(rows);
  return similarProblemSchema.parse({
    id,
    title,
    students: new Set(rows.map((r) => r.userId)).size,
    skipped,
    total: pairs.length,
    pairs: pairs.slice(0, MAX_SIMILAR_PAIRS).map(({ sides, ...pair }) => ({
      ...pair,
      languageCode: sides[0].entry.languageCode,
      sides: sides
        .toSorted((a, b) => a.entry.submittedAt.getTime() - b.entry.submittedAt.getTime())
        .map(({ entry, lines }) => ({
          ...entry,
          submittedAt: entry.submittedAt.toISOString(),
          lines,
        })),
    })),
  });
}

/** Từng bài một, để giữa hai bài máy chủ còn trả lời được người khác. */
export async function compareAll(
  db: Database,
  list: Problem[],
  classroomId: string | null,
  where: SQL,
) {
  const done: SimilarProblem[] = [];
  for (const problem of list) done.push(await compare(db, problem, classroomId, where));
  return done;
}

export async function assignmentSimilarity(db: Database, id: string, user: AuthUser) {
  const [found] = await db
    .select({ classroomId: classrooms.id })
    .from(assignments)
    .innerJoin(classrooms, eq(classrooms.id, assignments.classroomId))
    .where(and(eq(assignments.id, id), managed(user)));
  if (!found) throw notFound();
  const list = await db
    .select({ id: problems.id, title: problems.title })
    .from(assignmentItems)
    .innerJoin(problems, eq(problems.id, assignmentItems.problemId))
    .where(and(eq(assignmentItems.assignmentId, id), isNotNull(assignmentItems.problemId)))
    .orderBy(asc(assignmentItems.sortOrder));
  // Cùng một bài có thể nằm ở hai mục của bài giao: gộp lại, so một lần.
  const unique = [...new Map(list.map((p) => [p.id, p])).values()];
  const inside = sql`${submissions.assignmentItemId} in (select ${assignmentItems.id} from ${assignmentItems} where ${assignmentItems.assignmentId} = ${id})`;
  return compareAll(db, unique, found.classroomId, inside);
}

export async function examSimilarity(db: Database, id: string, user: AuthUser) {
  const [found] = await db
    .select({ classroomId: classrooms.id })
    .from(exams)
    .innerJoin(classrooms, eq(classrooms.id, exams.classroomId))
    .where(and(eq(exams.id, id), managed(user)));
  if (!found) throw notFound();
  const list = await db
    .select({ id: problems.id, title: problems.title })
    .from(examProblems)
    .innerJoin(problems, eq(problems.id, examProblems.problemId))
    .where(eq(examProblems.examId, id))
    .orderBy(asc(examProblems.sortOrder));
  return compareAll(db, list, found.classroomId, eq(attempts.examId, id));
}
