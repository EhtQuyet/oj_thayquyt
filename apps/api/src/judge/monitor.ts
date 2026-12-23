import type { JudgeMonitor } from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, asc, count, desc, eq, gte, min, ne, type SQL, sql } from "drizzle-orm";
import { AppError } from "../errors.ts";

const { auditLogs, problems, problemVersions, submissions } = schema;
const LIST_SIZE = 20;
const HOUR_MS = 3_600_000;

const systemError = eq(submissions.verdict, "SYSTEM_ERROR");

/** Không đọc mã nguồn và không đọc tên người nộp: trang này chỉ để biết máy chấm có khoẻ không. */
async function list(db: Database, where: SQL, order: SQL) {
  const rows = await db
    .select({
      id: submissions.id,
      problem: { slug: problems.slug, title: problemVersions.title },
      languageCode: submissions.languageCode,
      status: submissions.status,
      submittedAt: submissions.submittedAt,
      queuedAt: submissions.queuedAt,
    })
    .from(submissions)
    .innerJoin(problems, eq(problems.id, submissions.problemId))
    .innerJoin(problemVersions, eq(problemVersions.id, submissions.problemVersionId))
    .where(where)
    .orderBy(order, asc(submissions.id))
    .limit(LIST_SIZE);
  return rows.map((r) => ({
    ...r,
    languageCode: r.languageCode as JudgeMonitor["pending"][number]["languageCode"],
    status: r.status as JudgeMonitor["pending"][number]["status"],
    submittedAt: r.submittedAt.toISOString(),
    queuedAt: r.queuedAt.toISOString(),
  }));
}

/** Phần lấy từ PostgreSQL, nơi giữ bài nộp thật. Redis mất thì các số này vẫn đúng. */
export async function monitorSubmissions(db: Database, now: Date) {
  const unfinished = ne(submissions.status, "FINAL");
  const [states, [recent], pending, broken, brokenTotal] = await Promise.all([
    db
      .select({
        status: submissions.status,
        total: count(),
        oldestAt: min(submissions.queuedAt),
      })
      .from(submissions)
      .where(unfinished)
      .groupBy(submissions.status),
    db
      .select({
        judged: count(),
        typicalSeconds: sql<
          number | null
        >`percentile_cont(0.5) within group (order by extract(epoch from ${submissions.judgedAt} - ${submissions.queuedAt})::float8)`,
      })
      .from(submissions)
      .where(gte(submissions.judgedAt, new Date(now.getTime() - HOUR_MS))),
    list(db, unfinished, asc(submissions.queuedAt)),
    list(db, systemError, desc(submissions.submittedAt)),
    db.$count(submissions, systemError),
  ]);
  const totalOf = (status: string) => states.find((s) => s.status === status)?.total ?? 0;
  const oldest = states.flatMap((s) => (s.oldestAt ? [s.oldestAt.getTime()] : []));
  return {
    submissions: {
      queued: totalOf("QUEUED"),
      running: totalOf("RUNNING"),
      oldestAt: oldest.length > 0 ? new Date(Math.min(...oldest)).toISOString() : null,
    },
    lastHour: { judged: recent?.judged ?? 0, typicalSeconds: recent?.typicalSeconds ?? null },
    pending,
    broken,
    brokenTotal,
  };
}

/** Đưa bài bị máy chấm báo hỏng về hàng chờ. Bài đã có kết quả thật thì không bao giờ bị chấm lại. */
export function resetBroken(db: Database, id: string, adminId: string) {
  return db.transaction(async (tx) => {
    const [submission] = await tx
      .update(submissions)
      .set({
        status: "QUEUED",
        verdict: null,
        score: null,
        groupResultsJson: null,
        compileOutput: null,
        judgedAt: null,
        queuedAt: new Date(),
      })
      .where(and(eq(submissions.id, id), systemError))
      .returning({ id: submissions.id });
    if (!submission) {
      throw new AppError(409, "NOT_REJUDGEABLE", "Bài này không ở trạng thái máy chấm trục trặc");
    }
    await tx.insert(auditLogs).values({
      actorUserId: adminId,
      action: "submission.rejudge",
      resourceType: "submission",
      resourceId: id,
      beforeJson: { verdict: "SYSTEM_ERROR" },
      afterJson: { status: "QUEUED" },
    });
  });
}
