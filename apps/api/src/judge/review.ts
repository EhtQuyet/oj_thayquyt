import {
  type RoleCode,
  type ReviewDetail,
  reviewDetailSchema,
  listedSubmissionSchema,
  type submissionListQuerySchema,
  SHOWN_TEST_CHARS,
  testGroupSchema,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, desc, eq, isNotNull, isNull, or, type SQL, sql } from "drizzle-orm";
import type { z } from "zod";
import type { AuthUser } from "../auth/sessions.ts";
import { managed } from "../classes/shared.ts";
import { containing, plainColumn } from "../courses/text.ts";
import { AUTHORS, isPublisher } from "../courses/workflow.ts";
import { notFound, resultsOf, summaryColumns } from "./store.ts";

const {
  assignmentItems,
  assignments,
  attempts,
  classrooms,
  contests,
  exams,
  problems,
  problemVersions,
  studentProfiles,
  submissions,
  users,
} = schema;

/** Em tự làm, không phải việc lớp giao hay kỳ thi. */
const alone = and(
  isNull(submissions.assignmentItemId),
  isNull(submissions.examAttemptId),
  isNull(submissions.contestId),
);
const practice = and(alone, isNull(submissions.trialId));

/**
 * Giống luật chấm dự án Scratch: bài luyện tập tự do và bài thi thử do người ra đề xem, người duyệt xem được hết.
 * Bài nộp cho bài giao và kỳ thi thì chỉ giáo viên của lớp đó xem, bài nộp contest thì người mở contest.
 */
function visible(user: AuthUser): SQL | undefined {
  const own = managed(user);
  if (!own) return undefined;
  return or(
    isPublisher(user) ? alone : and(alone, eq(problems.createdBy, user.id)),
    own,
    eq(contests.createdBy, user.id),
  );
}

/** Người mở được bài nộp của học sinh. Mỗi người thấy bài nào do `visible` quyết định. */
export const REVIEWERS = [...AUTHORS, "exam_manager"] satisfies RoleCode[];
const isStaff = (user: AuthUser) =>
  user.roles.includes("admin") || REVIEWERS.some((role) => user.roles.includes(role));

/** Bài nộp kèm học sinh và nơi nộp. Không đọc code và bộ test ở đây vì danh sách không cần. */
const joined = (db: Database, viewable: SQL = sql`true`) =>
  db
    .select({
      ...summaryColumns,
      student: { id: users.id, displayName: users.displayName },
      nickname: sql<
        string | null
      >`case when ${studentProfiles.profileVisibility} = 'public' then ${studentProfiles.publicNickname} end`,
      canView: sql<boolean>`${viewable}`,
      problemOpen: sql<boolean>`${problems.publishedVersionId} is not null`,
      source: sql<string>`case when ${submissions.examAttemptId} is not null then 'exam'
        when ${submissions.assignmentItemId} is not null then 'assignment'
        when ${submissions.contestId} is not null then 'contest'
        when ${submissions.trialId} is not null then 'trial' else 'practice' end`,
      classroom: classrooms.name,
      author: problems.createdBy,
    })
    .from(submissions)
    .innerJoin(problems, eq(problems.id, submissions.problemId))
    .innerJoin(problemVersions, eq(problemVersions.id, submissions.problemVersionId))
    .innerJoin(users, eq(users.id, submissions.userId))
    .leftJoin(studentProfiles, eq(studentProfiles.userId, submissions.userId))
    .leftJoin(assignmentItems, eq(assignmentItems.id, submissions.assignmentItemId))
    .leftJoin(assignments, eq(assignments.id, assignmentItems.assignmentId))
    .leftJoin(attempts, eq(attempts.id, submissions.examAttemptId))
    .leftJoin(exams, eq(exams.id, attempts.examId))
    .leftJoin(contests, eq(contests.id, submissions.contestId))
    .leftJoin(
      classrooms,
      eq(classrooms.id, sql`coalesce(${assignments.classroomId}, ${exams.classroomId})`),
    );

/**
 * Danh sách bài nộp cho mọi người đã đăng nhập. Ai cũng thấy kết quả các bài luyện tập, còn code thì
 * chỉ mở được bài của mình hoặc bài mình được chấm (`canView`). Bài giao, bài thi
 * bài contest và bài thi thử của người khác không hiện với người không có quyền.
 */
export async function listSubmissions(
  db: Database,
  user: AuthUser,
  input: Omit<z.output<typeof submissionListQuerySchema>, "page">,
  limit: number,
  offset: number,
) {
  const { scope, q, verdict, source, student, problem } = input;
  // Bài thi của chính mình xem ở trang kỳ thi, nơi biết đã tới lúc công bố kết quả chưa.
  const own = and(eq(submissions.userId, user.id), isNull(submissions.examAttemptId));
  const review = isStaff(user) ? (visible(user) ?? sql`true`) : sql`false`;
  const viewable = sql`coalesce(${or(own, review)}, false)`;
  const open = and(practice, isNotNull(problems.publishedVersionId));
  const bySource = {
    practice,
    assignment: isNotNull(submissions.assignmentItemId),
    exam: isNotNull(submissions.examAttemptId),
    contest: isNotNull(submissions.contestId),
    trial: isNotNull(submissions.trialId),
  };
  const like = q ? containing(q) : "";
  const where = and(
    { all: or(viewable, open), mine: own, review }[scope],
    q
      ? or(
          sql`${plainColumn(problemVersions.title)} like ${like}`,
          // Không có quyền xem thì tìm bằng tên thật cũng không ra, để không dò được ai là ai.
          and(viewable, sql`${plainColumn(users.displayName)} like ${like}`),
          and(
            eq(studentProfiles.profileVisibility, "public"),
            sql`${plainColumn(studentProfiles.publicNickname)} like ${like}`,
          ),
        )
      : undefined,
    verdict ? eq(submissions.verdict, verdict) : undefined,
    source ? bySource[source] : undefined,
    student ? and(viewable, eq(submissions.userId, student)) : undefined,
    problem ? eq(problems.slug, problem) : undefined,
  );
  const [rows, total] = await Promise.all([
    joined(db, viewable)
      .where(where)
      .orderBy(desc(submissions.submittedAt), desc(submissions.id))
      .limit(limit)
      .offset(offset),
    db.$count(joined(db).where(where)),
  ]);
  return {
    total,
    data: rows.map(({ student: who, nickname, canView, classroom, ...row }) =>
      listedSubmissionSchema.parse({
        ...row,
        canView,
        mine: who.id === user.id,
        student: canView ? { id: who.id, name: who.displayName } : { id: null, name: nickname },
        classroom: canView ? classroom : null,
        submittedAt: row.submittedAt.toISOString(),
      }),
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
  const mayReadTests = row.author === user.id || isPublisher(user);
  // Khuôn này bỏ các trường chỉ dùng cho danh sách.
  return reviewDetailSchema.parse({
    ...row,
    ...code,
    hidden: false,
    submittedAt: row.submittedAt.toISOString(),
    ...(await resultsOf(db, id, groups, groupResults)),
    cases: mayReadTests
      ? groups.map((g) =>
          g.tests.map(({ input, output }) => ({ input: shown(input), output: shown(output) })),
        )
      : null,
  });
}
