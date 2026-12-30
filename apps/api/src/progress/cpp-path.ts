import { assessCpp, cppPlacementSchema, type CppPathProgress } from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, countDistinct, eq, isNotNull, isNull, or, sql } from "drizzle-orm";
import { AppError } from "../errors.ts";

const { problems, problemVersions, studentProfiles, submissions, trials } = schema;

export async function readCppPath(db: Database, userId: string): Promise<CppPathProgress> {
  const [profile, algorithm, trial] = await Promise.all([
    db
      .select({ placement: studentProfiles.cppPlacement })
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, userId)),
    db
      .select({ total: countDistinct(submissions.problemId) })
      .from(submissions)
      .innerJoin(problems, eq(problems.id, submissions.problemId))
      .innerJoin(problemVersions, eq(problemVersions.id, problems.publishedVersionId))
      .where(
        and(
          eq(submissions.userId, userId),
          eq(submissions.languageCode, "cpp17"),
          eq(submissions.verdict, "ACCEPTED"),
          isNull(submissions.assignmentItemId),
          isNull(submissions.examAttemptId),
          isNull(submissions.contestId),
          isNull(submissions.trialId),
          sql`'sort' = any(${problemVersions.topics})`,
        ),
      ),
    db
      .select({ total: countDistinct(trials.id) })
      .from(trials)
      .innerJoin(
        submissions,
        and(eq(submissions.trialId, trials.id), eq(submissions.userId, userId)),
      )
      .where(
        and(
          eq(trials.userId, userId),
          eq(submissions.languageCode, "cpp17"),
          or(isNotNull(trials.finishedAt), sql`${trials.deadlineAt} <= now()`),
        ),
      ),
  ]);
  return {
    placement: cppPlacementSchema.nullable().parse(profile[0]?.placement ?? null),
    solved: algorithm[0]?.total ?? 0,
    finishedTrials: trial[0]?.total ?? 0,
  };
}

export async function saveCppPlacement(db: Database, userId: string, answers: number[]) {
  const placement = { ...assessCpp(answers), assessedAt: new Date().toISOString() };
  const [saved] = await db
    .update(studentProfiles)
    .set({ cppPlacement: placement })
    .where(eq(studentProfiles.userId, userId))
    .returning({ userId: studentProfiles.userId });
  if (!saved) throw new AppError(403, "FORBIDDEN", "Chỉ tài khoản học sinh có thể lưu kết quả.");
  return placement;
}
