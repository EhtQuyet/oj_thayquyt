import {
  type CourseStatus,
  problemDetailSchema,
  problemGaps,
  type ProblemContent,
  saveProblemBodySchema,
  statementSchema,
  type TeacherProblem,
  testGroupSchema,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, asc, countDistinct, desc, eq, inArray, isNull, type SQL, sql } from "drizzle-orm";
import type { AuthUser } from "../auth/sessions.ts";
import { plain } from "../courses/text.ts";
import { allowedActions, isEditable, isPublisher } from "../courses/workflow.ts";
import { AppError } from "../errors.ts";

const { problems, problemVersions, submissions, users } = schema;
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

const toColumns = ({ statement, groups, ...rest }: ProblemContent) => ({
  ...rest,
  statementJson: statement,
  testGroupsJson: groups,
});
const toContent = ({ statementJson, testGroupsJson, ...rest }: Problem): ProblemContent =>
  saveProblemBodySchema.parse({ ...rest, statement: statementJson, groups: testGroupsJson });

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
    languages: ["cpp17", "python3"],
    timeLimitMs: 1000,
    memoryLimitMb: 256,
    allowCustomRun: true,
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

/** Một trang danh sách. Học sinh chỉ đọc từ bản đã xuất bản, không bao giờ từ bản đang soạn. */
export async function publicProblems(
  db: Database,
  where: SQL | undefined,
  { limit, offset }: { limit: number; offset: number },
) {
  const rows = await db
    .select({ ...publicColumns, id: problems.id })
    .from(problems)
    .innerJoin(problemVersions, eq(problemVersions.id, problems.publishedVersionId))
    .where(where)
    .orderBy(desc(problemVersions.createdAt), asc(problems.id))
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
      statement: problemVersions.statementJson,
      testGroups: problemVersions.testGroupsJson,
    })
    .from(problems)
    .innerJoin(problemVersions, eq(problemVersions.id, problems.publishedVersionId))
    .where(eq(problems.slug, slug));
  if (!row) throw notFound();
  const { testGroups, statement, ...rest } = row;
  return problemDetailSchema.parse({
    ...rest,
    statement: statementSchema.parse(statement),
    // Chỉ lấy tên và điểm. Nội dung test không bao giờ rời khỏi hàm này.
    scoring: testGroupSchema
      .array()
      .parse(testGroups)
      .map(({ name, points }) => ({ name, points })),
  });
}
