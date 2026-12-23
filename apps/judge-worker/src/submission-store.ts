import { languageCodeSchema, testGroupSchema, verdictSchema } from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, asc, eq, lt, ne } from "drizzle-orm";
import type { SubmissionStore } from "./process-submission.ts";

const { problemVersions, submissions, submissionTestResults } = schema;

/** PostgreSQL không lưu được ký tự NUL mà chương trình của học sinh có thể in ra. */
const clean = (text: string | null) => text?.replaceAll("\0", "") ?? null;

export function submissionStore(db: Database): SubmissionStore {
  const unfinished = (id: string) => and(eq(submissions.id, id), ne(submissions.status, "FINAL"));
  return {
    async start(id) {
      const [taken] = await db
        .update(submissions)
        .set({ status: "RUNNING" })
        .where(unfinished(id))
        .returning();
      if (!taken) return null;
      const [version] = await db
        .select()
        .from(problemVersions)
        .where(eq(problemVersions.id, taken.problemVersionId));
      if (!version) throw new Error("Bài nộp trỏ tới phiên bản không tồn tại");
      return {
        languageCode: languageCodeSchema.parse(taken.languageCode),
        sourceCode: taken.sourceCode,
        timeLimitMs: version.timeLimitMs,
        memoryLimitMb: version.memoryLimitMb,
        groups: testGroupSchema.array().parse(version.testGroupsJson),
      };
    },
    async results(id) {
      const rows = await db
        .select()
        .from(submissionTestResults)
        .where(eq(submissionTestResults.submissionId, id));
      return rows.map((r) => ({ ...r, verdict: verdictSchema.parse(r.verdict) }));
    },
    async saveResult(submissionId, result) {
      await db
        .insert(submissionTestResults)
        .values({ submissionId, ...result })
        .onConflictDoNothing();
    },
    async finish(id, { groups, compileOutput, ...result }) {
      await db
        .update(submissions)
        .set({
          ...result,
          status: "FINAL",
          compileOutput: clean(compileOutput),
          groupResultsJson: groups,
          judgedAt: new Date(),
        })
        .where(unfinished(id));
    },
    async requeue(id) {
      await db.update(submissions).set({ status: "QUEUED" }).where(unfinished(id));
    },
  };
}

/** Bài chưa chấm xong và đã đứng yên một lúc: job của nó có thể đã mất cùng Redis. */
export async function findWaiting(db: Database, idleMs: number): Promise<string[]> {
  const rows = await db
    .select({ id: submissions.id })
    .from(submissions)
    .where(
      and(
        ne(submissions.status, "FINAL"),
        lt(submissions.updatedAt, new Date(Date.now() - idleMs)),
      ),
    )
    .orderBy(asc(submissions.submittedAt))
    .limit(500);
  return rows.map((r) => r.id);
}
