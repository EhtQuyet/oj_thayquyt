import {
  checkerSchema,
  type CourseStatus,
  difficultySchema,
  EXACT,
  hasSolution,
  NO_SOLUTION,
  problemDetailSchema,
  problemGaps,
  type ProblemContent,
  saveProblemBodySchema,
  type Solution,
  solutionSchema,
  statementSchema,
  type TeacherProblem,
  testGroupSchema,
  topicSchema,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, asc, countDistinct, desc, eq, inArray, isNull, type SQL, sql } from "drizzle-orm";
import { inTest } from "../assistant/store.ts";
import type { AuthUser } from "../auth/sessions.ts";
import { plain } from "../courses/text.ts";
import { allowedActions, isEditable, isPublisher } from "../courses/workflow.ts";
import { AppError } from "../errors.ts";

const {
  assignmentItems,
  assignments,
  classroomMembers,
  problems,
  problemVersions,
  submissions,
  users,
} = schema;
type Problem = typeof problems.$inferSelect;

/** Giống nhau cho bài không tồn tại và bài của người khác, để không dò được. */
const notFound = () => new AppError(404, "NOT_FOUND", "Không tìm thấy nội dung này");

function assertVisible(problem: Problem | undefined, user: AuthUser): Problem {
  if (!problem || (problem.createdBy !== user.id && !isPublisher(user))) throw notFound();
  return problem;
}

/** Khoá dòng bài tập tới hết transaction: sửa và xuất bản không bao giờ chạy chồng lên nhau. */
export async function lockProblem(tx: Database, id: string, user: AuthUser): Promise<Problem> {
  const [problem] = await tx.select().from(problems).where(eq(problems.id, id)).for("update");
  return assertVisible(problem, user);
}

const toColumns = ({ checker, statement, solution, groups, ...rest }: ProblemContent) => ({
  ...rest,
  checkerJson: checker,
  solutionJson: solution,
  statementJson: statement,
  testGroupsJson: groups,
});
const toContent = ({
  checkerJson,
  statementJson,
  solutionJson,
  testGroupsJson,
  ...rest
}: Problem): ProblemContent =>
  saveProblemBodySchema.parse({
    ...rest,
    checker: checkerJson,
    statement: statementJson,
    solution: solutionJson,
    groups: testGroupsJson,
  });

/** Lưu cả bài. Bài đã xuất bản trở về bản nháp; học sinh vẫn thấy bản cũ. */
export function saveProblem(db: Database, id: string, user: AuthUser, content: ProblemContent) {
  return db.transaction(async (tx) => {
    const problem = await lockProblem(tx, id, user);
    if (!isEditable(problem.status as CourseStatus)) {
      throw new AppError(409, "PROBLEM_LOCKED", "Bài đang chờ duyệt hoặc đã cất, chưa sửa được");
    }
    await tx
      .update(problems)
      .set({ ...toColumns(content), status: "draft" })
      .where(eq(problems.id, id));
  });
}

/** Bài mới bắt đầu với giới hạn thường gặp, để giáo viên chỉ sửa khi cần. */
export const newProblem = (
  base: Pick<ProblemContent, "title" | "difficulty">,
): ReturnType<typeof toColumns> =>
  toColumns({
    ...base,
    topics: [],
    languages: ["cpp17", "python3"],
    timeLimitMs: 1000,
    memoryLimitMb: 256,
    allowCustomRun: true,
    checker: EXACT,
    solution: NO_SOLUTION,
    statement: { story: "", inputFormat: "", outputFormat: "", constraints: "", samples: [] },
    groups: [],
  });

export function assertReady(problem: Problem): ProblemContent {
  const content = toContent(problem);
  const gaps = problemGaps(content);
  if (gaps.length > 0) {
    const details = gaps.map((g) => ({ path: g.part, message: g.message }));
    throw new AppError(422, "PROBLEM_NOT_READY", "Bài tập còn thiếu nội dung", details);
  }
  return content;
}

/** Chụp bản đang soạn thành một phiên bản bất biến và trả về mã của nó. */
export async function createVersion(
  tx: Database,
  id: string,
  content: ProblemContent,
  publishedBy: string,
): Promise<{ id: string; version: number }> {
  const [version] = await tx
    .insert(problemVersions)
    .values({
      ...toColumns(content),
      problemId: id,
      version: (await tx.$count(problemVersions, eq(problemVersions.problemId, id))) + 1,
      searchText: plain(content.title),
      publishedBy,
    })
    .returning({ id: problemVersions.id, version: problemVersions.version });
  if (!version) throw new Error("Không tạo được phiên bản bài tập");
  return version;
}

const teacherRows = (db: Database) =>
  db
    .select({ problem: problems, author: users.displayName, liveVersion: problemVersions.version })
    .from(problems)
    .innerJoin(users, eq(users.id, problems.createdBy))
    .leftJoin(problemVersions, eq(problemVersions.id, problems.publishedVersionId));

type TeacherRow = Awaited<ReturnType<typeof teacherRows>>[number];
const toSummary = ({ problem, author, liveVersion }: TeacherRow) => ({
  id: problem.id,
  slug: problem.slug,
  title: problem.title,
  difficulty: problem.difficulty,
  status: problem.status as CourseStatus,
  author,
  liveVersion,
  updatedAt: problem.updatedAt.toISOString(),
});

export async function listTeacherProblems(db: Database, user: AuthUser) {
  const rows = await teacherRows(db)
    .where(isPublisher(user) ? undefined : eq(problems.createdBy, user.id))
    // Bài chờ duyệt lên đầu vì có người đang đợi.
    .orderBy(desc(sql`${problems.status} = 'review'`), desc(problems.updatedAt));
  return rows.map(toSummary);
}

export async function loadProblem(
  db: Database,
  id: string,
  user: AuthUser,
): Promise<TeacherProblem> {
  const [row] = await teacherRows(db).where(eq(problems.id, id));
  const problem = assertVisible(row?.problem, user);
  const summary = toSummary(row as TeacherRow);
  return {
    ...summary,
    ...toContent(problem),
    reviewNote: problem.reviewNote,
    actions: allowedActions(summary.status, {
      publisher: isPublisher(user),
      owner: problem.createdBy === user.id,
    }),
    editable: isEditable(summary.status),
  };
}

const publicColumns = {
  slug: problems.slug,
  title: problemVersions.title,
  difficulty: problemVersions.difficulty,
  languages: problemVersions.languages,
};

const DIFFICULTY_ORDER = sql.raw(
  `array[${difficultySchema.options.map((d) => `'${d}'`).join(", ")}]::text[]`,
);

const TOPIC_ORDER = sql.raw(
  `array[${topicSchema.options.map((t) => `'${t}'`).join(", ")}]::text[]`,
);
/** Chặng của bài trên lộ trình: chủ đề khó nhất, giống `mainTopic`. Chưa gắn chủ đề thì null. */
const PATH_STAGE = sql`(select max(array_position(${TOPIC_ORDER}, t)) from unnest(${problemVersions.topics}) t)`;

/** Một trang danh sách, bài dễ trước; `byPath` thì đi theo lộ trình trước đã. Học sinh chỉ đọc từ bản đã xuất bản, không bao giờ từ bản đang soạn. */
export async function publicProblems(
  db: Database,
  where: SQL | undefined,
  { limit, offset, byPath }: { limit: number; offset: number; byPath: boolean },
) {
  const rows = await db
    .select({ ...publicColumns, topics: problemVersions.topics, id: problems.id })
    .from(problems)
    .innerJoin(problemVersions, eq(problemVersions.id, problems.publishedVersionId))
    .where(where)
    .orderBy(
      ...(byPath ? [sql`${PATH_STAGE} nulls last`] : []),
      sql`array_position(${DIFFICULTY_ORDER}, ${problemVersions.difficulty})`,
      asc(problems.createdAt),
      asc(problems.id),
    )
    .limit(limit)
    .offset(offset);
  const ids = rows.map((r) => r.id);
  // Đếm riêng cho đúng các bài của trang này; gộp vào truy vấn trên thì đếm cả các trang đã lật qua.
  const people = await db
    .select({
      problemId: submissions.problemId,
      triers: countDistinct(submissions.userId),
      solvers:
        sql`count(distinct ${submissions.userId}) filter (where ${submissions.verdict} = 'ACCEPTED')`.mapWith(
          Number,
        ),
    })
    .from(submissions)
    // Kết quả thi có thể chưa công bố nên bài nộp trong phòng thi không được lộ ra qua số đếm.
    .where(and(inArray(submissions.problemId, ids), isNull(submissions.examAttemptId)))
    .groupBy(submissions.problemId);
  const byProblem = new Map(people.map((p) => [p.problemId, p]));
  return rows.map(({ id, ...row }) => ({
    ...row,
    triers: byProblem.get(id)?.triers ?? 0,
    solvers: byProblem.get(id)?.solvers ?? 0,
  }));
}

export async function publicProblem(db: Database, slug: string) {
  const [row] = await db
    .select({
      ...publicColumns,
      id: problems.id,
      timeLimitMs: problemVersions.timeLimitMs,
      memoryLimitMb: problemVersions.memoryLimitMb,
      allowCustomRun: problemVersions.allowCustomRun,
      checker: problemVersions.checkerJson,
      statement: problemVersions.statementJson,
      solution: problemVersions.solutionJson,
      testGroups: problemVersions.testGroupsJson,
    })
    .from(problems)
    .innerJoin(problemVersions, eq(problemVersions.id, problems.publishedVersionId))
    .where(eq(problems.slug, slug));
  if (!row) throw notFound();
  const { testGroups, statement, checker, solution, ...rest } = row;
  return problemDetailSchema.parse({
    ...rest,
    checker: checkerSchema.parse(checker),
    statement: statementSchema.parse(statement),
    hasSolution: hasSolution(solutionSchema.parse(solution)),
    // Chỉ lấy tên và điểm. Nội dung test không bao giờ rời khỏi hàm này.
    scoring: testGroupSchema
      .array()
      .parse(testGroups)
      .map(({ name, points }) => ({ name, points })),
  });
}

/**
 * Lời giải của bản đang mở, hoặc null khi chưa tới lúc xem. Mở cho người soạn bài, cho em đã giải
 * đúng, và cho em có bài giao đã hết hạn. Còn bài giao nào của em nhận nộp thì chưa mở theo hạn.
 */
export async function readSolution(
  db: Database,
  slug: string,
  user: AuthUser,
): Promise<Solution | null> {
  const [row] = await db
    .select({
      id: problems.id,
      createdBy: problems.createdBy,
      solution: problemVersions.solutionJson,
    })
    .from(problems)
    .innerJoin(problemVersions, eq(problemVersions.id, problems.publishedVersionId))
    .where(eq(problems.slug, slug));
  if (!row) throw notFound();
  const solution = solutionSchema.parse(row.solution);
  if (row.createdBy === user.id || isPublisher(user)) return solution;
  // Đang thi thì đóng mọi lời giải, kể cả bài đã giải: cách làm bài này có thể là gợi ý cho bài kia.
  if (await inTest(db, user.id)) return null;
  const solved = await db.$count(
    submissions,
    and(
      eq(submissions.problemId, row.id),
      eq(submissions.userId, user.id),
      eq(submissions.verdict, "ACCEPTED"),
      // Giải đúng trong phòng thi mà mở lời giải thì lộ kết quả trước giờ công bố.
      isNull(submissions.examAttemptId),
    ),
  );
  if (solved > 0) return solution;
  const given = await db
    .select({ dueAt: assignments.dueAt, latePolicy: assignments.latePolicy })
    .from(assignmentItems)
    .innerJoin(assignments, eq(assignments.id, assignmentItems.assignmentId))
    .innerJoin(classroomMembers, eq(classroomMembers.classroomId, assignments.classroomId))
    .where(
      and(
        eq(assignmentItems.problemId, row.id),
        eq(assignments.status, "published"),
        eq(classroomMembers.userId, user.id),
        eq(classroomMembers.status, "active"),
      ),
    );
  const now = new Date();
  const over = given.every((a) => a.latePolicy === "block" && a.dueAt !== null && a.dueAt < now);
  return given.length > 0 && over ? solution : null;
}
