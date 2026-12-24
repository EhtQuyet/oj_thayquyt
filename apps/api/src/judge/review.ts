import {
  type ReviewDetail,
  reviewDetailSchema,
  type reviewListQuerySchema,
  reviewSummarySchema,
  SHOWN_TEST_CHARS,
  testGroupSchema,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, desc, eq, isNotNull, isNull, or, type SQL, sql } from "drizzle-orm";
import type { z } from "zod";
import type { AuthUser } from "../auth/sessions.ts";
import { managed } from "../classes/shared.ts";
import { containing, plainColumn } from "../courses/text.ts";
import { isPublisher } from "../courses/workflow.ts";
import { notFound, resultsOf, summaryColumns } from "./store.ts";

const {
  assignmentItems,
  assignments,
  attempts,
  classrooms,
  exams,
  problems,
  problemVersions,
  submissions,
  users,
} = schema;

const practice = and(isNull(submissions.assignmentItemId), isNull(submissions.examAttemptId));

/**
 * Giống luật chấm dự án Scratch: bài luyện tập tự do do người ra đề xem, người duyệt xem được hết.
 * Bài nộp cho bài giao và kỳ thi thì chỉ giáo viên của lớp đó xem.
 */
function visible(user: AuthUser): SQL | undefined {
  const own = managed(user);
  if (!own) return undefined;
  return or(isPublisher(user) ? practice : and(practice, eq(problems.createdBy, user.id)), own);
}

/** Bài nộp kèm học sinh và nơi nộp. Không đọc code và bộ test ở đây vì danh sách không cần. */
const joined = (db: Database) =>
  db
    .select({
      ...summaryColumns,
      student: { id: users.id, displayName: users.displayName },
      source: sql<string>`case when ${submissions.examAttemptId} is not null then 'exam'
        when ${submissions.assignmentItemId} is not null then 'assignment' else 'practice' end`,
      classroom: classrooms.name,
      author: problems.createdBy,
    })
    .from(submissions)
    .innerJoin(problems, eq(problems.id, submissions.problemId))
    .innerJoin(problemVersions, eq(problemVersions.id, submissions.problemVersionId))
    .innerJoin(users, eq(users.id, submissions.userId))
    .leftJoin(assignmentItems, eq(assignmentItems.id, submissions.assignmentItemId))
    .leftJoin(assignments, eq(assignments.id, assignmentItems.assignmentId))
    .leftJoin(attempts, eq(attempts.id, submissions.examAttemptId))
    .leftJoin(exams, eq(exams.id, attempts.examId))
    .leftJoin(
      classrooms,
      eq(classrooms.id, sql`coalesce(${assignments.classroomId}, ${exams.classroomId})`),
    );

type Filters = Omit<z.output<typeof reviewListQuerySchema>, "page">;
export async function listForReview(
  db: Database,
  user: AuthUser,
  { q, verdict, source, student, problem }: Filters,
  limit: number,
  offset: number,
) {
  const bySource = {
    practice,
    assignment: isNotNull(submissions.assignmentItemId),
    exam: isNotNull(submissions.examAttemptId),
  };
  const where = and(
    visible(user),
    q
      ? or(
          sql`${plainColumn(users.displayName)} like ${containing(q)}`,
          sql`${plainColumn(problemVersions.title)} like ${containing(q)}`,
        )
      : undefined,
    verdict ? eq(submissions.verdict, verdict) : undefined,
    source ? bySource[source] : undefined,
    student ? eq(submissions.userId, student) : undefined,
    problem ? eq(problems.slug, problem) : undefined,
  );
  const [rows, total] = await Promise.all([
    joined(db)
      .where(where)
      .orderBy(desc(submissions.submittedAt), desc(submissions.id))
      .limit(limit)
      .offset(offset),
    db.$count(joined(db).where(where)),
  ]);
  return {
    total,
    data: rows.map((r) =>
      reviewSummarySchema.parse({ ...r, submittedAt: r.submittedAt.toISOString() }),
    ),
  };
}

const shown = (text: string) => ({
  text: text.slice(0, SHOWN_TEST_CHARS),
  cut: text.length > SHOWN_TEST_CHARS,
});

export async function loadForReview(
  db: Database,
  id: string,
  user: AuthUser,
): Promise<ReviewDetail> {
  const [row] = await joined(db).where(and(eq(submissions.id, id), visible(user)));
  if (!row) throw notFound();
  const { author, ...rest } = row;
  const [detail] = await db
    .select({
      sourceCode: submissions.sourceCode,
      compileOutput: submissions.compileOutput,
      groupResults: submissions.groupResultsJson,
      testGroups: problemVersions.testGroupsJson,
    })
    .from(submissions)
    .innerJoin(problemVersions, eq(problemVersions.id, submissions.problemVersionId))
    .where(eq(submissions.id, id));
  if (!detail) throw notFound();
  const { groupResults, testGroups, ...code } = detail;
  const groups = testGroupSchema.array().parse(testGroups);
  // Giáo viên giao bài của người khác thì xem được đúng sai, nhưng không đọc được test ẩn của họ.
  const mayReadTests = author === user.id || isPublisher(user);
  return reviewDetailSchema.parse({
    ...rest,
    ...code,
    hidden: false,
    submittedAt: rest.submittedAt.toISOString(),
    ...(await resultsOf(db, id, groups, groupResults)),
    cases: mayReadTests
      ? groups.map((g) =>
          g.tests.map(({ input, output }) => ({ input: shown(input), output: shown(output) })),
        )
      : null,
  });
}
