import {
  groupResultSchema,
  type LanguageCode,
  type Submission,
  submissionSchema,
  submissionSummarySchema,
  type TestGroup,
  testGroupSchema,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, desc, eq, isNull, max, sql } from "drizzle-orm";
import { isRevealed } from "../classes/attempts.ts";
import { AppError } from "../errors.ts";

const { attempts, exams, problems, problemVersions, submissions, submissionTestResults } = schema;
export const notFound = () => new AppError(404, "NOT_FOUND", "Không tìm thấy bài nộp này");

/** Bản đang mở của bài tập, chỉ gồm phần cần để nhận bài. Không đọc test ẩn. */
export async function openProblem(db: Database, problemId: string, languageCode: LanguageCode) {
  const [version] = await db
    .select({
      id: problemVersions.id,
      languages: problemVersions.languages,
      timeLimitMs: problemVersions.timeLimitMs,
      memoryLimitMb: problemVersions.memoryLimitMb,
      allowCustomRun: problemVersions.allowCustomRun,
    })
    .from(problems)
    .innerJoin(problemVersions, eq(problemVersions.id, problems.publishedVersionId))
    .where(eq(problems.id, problemId));
  if (!version) throw new AppError(404, "NOT_FOUND", "Không tìm thấy bài tập này");
  if (!version.languages.includes(languageCode)) {
    const message = "Bài này không dùng ngôn ngữ đó";
    throw new AppError(422, "VALIDATION_ERROR", message, [{ path: "languageCode", message }]);
  }
  return version;
}

export const summaryColumns = {
  id: submissions.id,
  problem: { slug: problems.slug, title: problemVersions.title },
  languageCode: submissions.languageCode,
  status: submissions.status,
  verdict: submissions.verdict,
  score: submissions.score,
  executionTimeMs: submissions.executionTimeMs,
  memoryKb: submissions.memoryKb,
  submittedAt: submissions.submittedAt,
};

export async function listSubmissions(
  db: Database,
  where: ReturnType<typeof and>,
  limit: number,
  offset: number,
) {
  const rows = await db
    .select(summaryColumns)
    .from(submissions)
    .innerJoin(problems, eq(problems.id, submissions.problemId))
    .innerJoin(problemVersions, eq(problemVersions.id, submissions.problemVersionId))
    .where(where)
    .orderBy(desc(submissions.submittedAt), desc(submissions.id))
    .limit(limit)
    .offset(offset);
  return rows.map((r) =>
    submissionSummarySchema.parse({ ...r, submittedAt: r.submittedAt.toISOString() }),
  );
}

/** Mỗi bài đã nộp một dòng: giải được chưa và điểm cao nhất. Bài nộp trong phòng thi thì bỏ qua. */
export const listTried = (db: Database, userId: string) =>
  db
    .select({
      slug: problems.slug,
      solved: sql<boolean>`coalesce(bool_or(${submissions.verdict} = 'ACCEPTED'), false)`,
      best: max(submissions.score),
    })
    .from(submissions)
    .innerJoin(problems, eq(problems.id, submissions.problemId))
    .where(and(eq(submissions.userId, userId), isNull(submissions.examAttemptId)))
    .groupBy(problems.slug);

/** Chỉ chủ bài nộp đọc được; bài của người khác trả 404 như không có. */
export async function loadSubmission(
  db: Database,
  id: string,
  userId: string,
): Promise<Submission> {
  const [row] = await db
    .select({
      ...summaryColumns,
      sourceCode: submissions.sourceCode,
      compileOutput: submissions.compileOutput,
      groupResults: submissions.groupResultsJson,
      testGroups: problemVersions.testGroupsJson,
      exam: { reveal: exams.reveal, endsAt: exams.endsAt },
      attemptStatus: attempts.status,
    })
    .from(submissions)
    .innerJoin(problems, eq(problems.id, submissions.problemId))
    .innerJoin(problemVersions, eq(problemVersions.id, submissions.problemVersionId))
    .leftJoin(attempts, eq(attempts.id, submissions.examAttemptId))
    .leftJoin(exams, eq(exams.id, attempts.examId))
    .where(and(eq(submissions.id, id), eq(submissions.userId, userId)));
  if (!row) throw notFound();
  const { groupResults, testGroups, exam, attemptStatus, ...rest } = row;
  if (exam && !(attemptStatus === "SUBMITTED" && isRevealed(exam.reveal, exam.endsAt))) {
    // Đã nhận là xong phần của học sinh; không để lộ cả việc đã chấm hay chưa.
    return submissionSchema.parse({
      ...rest,
      submittedAt: row.submittedAt.toISOString(),
      status: "FINAL",
      verdict: null,
      score: null,
      executionTimeMs: null,
      memoryKb: null,
      compileOutput: null,
      groups: [],
      tests: [],
      hidden: true,
    });
  }
  return submissionSchema.parse({
    ...rest,
    hidden: false,
    submittedAt: row.submittedAt.toISOString(),
    ...(await resultsOf(db, id, testGroupSchema.array().parse(testGroups), groupResults)),
  });
}

/** Điểm từng nhóm và kết quả từng test. Không kèm dữ liệu test. */
export async function resultsOf(
  db: Database,
  id: string,
  testGroups: TestGroup[],
  groupResults: unknown,
) {
  const rows = await db
    .select()
    .from(submissionTestResults)
    .where(eq(submissionTestResults.submissionId, id));
  const found = new Map(rows.map((r) => [`${r.groupIndex}.${r.testIndex}`, r]));
  return {
    groups: groupResults
      ? groupResultSchema.array().parse(groupResults)
      : // Chưa chấm xong: chỉ có tên và điểm tối đa của từng nhóm.
        testGroups.map(({ name, points }) => ({ name, points, earned: 0, verdict: null })),
    tests: testGroups.map(({ tests }, g) =>
      tests.map((_, t) => {
        const result = found.get(`${g}.${t}`);
        return {
          verdict: result?.verdict ?? null,
          executionTimeMs: result?.executionTimeMs ?? null,
          memoryKb: result?.memoryKb ?? null,
        };
      }),
    ),
  };
}
