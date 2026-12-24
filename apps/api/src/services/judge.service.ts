import { randomUUID } from "node:crypto";
import {
  idInputSchema,
  reviewListQuerySchema,
  type JudgeMonitor,
  runInputSchema,
  type RunRecord,
  RUNS_PER_MINUTE,
  submissionListQuerySchema,
  SUBMISSIONS_PER_MINUTE,
  submitInputSchema,
} from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { and, eq, isNull, type SQL } from "drizzle-orm";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import { openProblemItem } from "../classes/assignments.ts";
import { assertNotInExam, openExamAttempt } from "../classes/attempts.ts";
import { AUTHORS } from "../courses/workflow.ts";
import { AppError } from "../errors.ts";
import { monitorSubmissions, resetBroken } from "../judge/monitor.ts";
import { listForReview, loadForReview } from "../judge/review.ts";
import { listSubmissions, listTried, loadSubmission, openProblem } from "../judge/store.ts";
import { enforceLimit } from "../rate-limit.ts";

const { problems, submissions } = schema;
const PAGE_SIZE = 20;

const publicRun = ({ runId, status, result }: RunRecord) => ({ runId, status, result });

/** Nhận bài nộp và lượt chạy thử. Code không bao giờ chạy ở đây, chỉ được xếp hàng cho worker. */
export function judgeService(deps: Dependencies): ServiceSchema {
  const { db, judge, limiter, onError } = deps;
  const defineAction = actionFactory(deps);

  /** Redis hỏng thì báo tạm nghỉ thay vì lỗi 500. */
  async function reach<T>(work: Promise<T>): Promise<T> {
    try {
      return await work;
    } catch (error) {
      onError("Không nói chuyện được với hàng đợi chấm", error);
      throw new AppError(503, "JUDGE_OFFLINE", "Máy chấm đang nghỉ. Thử lại sau ít phút.");
    }
  }

  /** Bài đã nằm trong database. Không xếp hàng được thì worker tự nhặt lại sau. */
  const enqueue = (id: string) =>
    judge
      .enqueueSubmission(id)
      .catch((error: unknown) => onError("Chưa xếp hàng được bài nộp", error));

  /** Trạng thái máy chấm. Redis hỏng thì trả null cho phần hàng đợi, trang vẫn mở được. */
  async function monitor(): Promise<{ data: JudgeMonitor }> {
    const now = new Date();
    const [online, queues, stored] = await Promise.all([
      judge.online().catch(() => false),
      judge.counts().catch(() => null),
      monitorSubmissions(db, now),
    ]);
    return { data: { checkedAt: now.toISOString(), online, queues, ...stored } };
  }

  return {
    name: "judge",
    actions: {
      tried: defineAction({
        access: "user",
        handler: async ({ user }) => ({ data: await listTried(db, user.id) }),
      }),

      status: defineAction({
        access: "public",
        handler: async () => ({ data: { online: await judge.online().catch(() => false) } }),
      }),

      submit: defineAction({
        access: "user",
        input: submitInputSchema,
        async handler({ input, user, meta }) {
          const { problemId, languageCode, sourceCode, clientRequestId } = input;
          const { assignmentItemId, examAttemptId } = input;
          if (assignmentItemId && examAttemptId) {
            throw new AppError(422, "VALIDATION_ERROR", "Chỉ nộp cho một nơi mỗi lần");
          }
          const sameRequest = and(
            eq(submissions.userId, user.id),
            eq(submissions.clientRequestId, clientRequestId),
          );
          const find = () => db.select({ id: submissions.id }).from(submissions).where(sameRequest);
          let [submission] = await find();
          if (!submission) {
            await enforceLimit(limiter, `submit:${user.id}`, SUBMISSIONS_PER_MINUTE, 60);
            const version = await openProblem(db, problemId, languageCode);
            [submission] = await db.transaction(async (tx) => {
              if (assignmentItemId) await openProblemItem(tx, assignmentItemId, user.id, problemId);
              if (examAttemptId) await openExamAttempt(tx, examAttemptId, user.id, problemId);
              else await assertNotInExam(tx, user.id, problemId);
              return tx
                .insert(submissions)
                .values({
                  problemId,
                  problemVersionId: version.id,
                  userId: user.id,
                  clientRequestId,
                  assignmentItemId,
                  examAttemptId,
                  languageCode,
                  sourceCode,
                })
                .onConflictDoNothing()
                .returning({ id: submissions.id });
            });
            if (submission) {
              await enqueue(submission.id);
            } else {
              // Hai request giống nhau tới cùng lúc: dùng bài của request kia.
              [submission] = await find();
            }
          }
          if (!submission) throw new Error("Không tạo được bài nộp");
          meta.$statusCode = 202;
          return { data: await loadSubmission(db, submission.id, user.id) };
        },
      }),

      submission: defineAction({
        access: "user",
        input: idInputSchema,
        handler: async ({ input, user }) => ({
          data: await loadSubmission(db, input.id, user.id),
        }),
      }),

      history: defineAction({
        access: "user",
        input: submissionListQuerySchema,
        async handler({ input: { problem, page }, user }) {
          // Bài thi xem ở trang kỳ thi, nơi biết đã tới lúc công bố kết quả chưa.
          const filters: SQL[] = [
            eq(submissions.userId, user.id),
            isNull(submissions.examAttemptId),
          ];
          if (problem !== undefined) {
            const [found] = await db
              .select({ id: problems.id })
              .from(problems)
              .where(eq(problems.slug, problem));
            if (!found) return { data: [], meta: { page, pageSize: PAGE_SIZE, total: 0 } };
            filters.push(eq(submissions.problemId, found.id));
          }
          const where = and(...filters);
          return {
            data: await listSubmissions(db, where, PAGE_SIZE, (page - 1) * PAGE_SIZE),
            meta: { page, pageSize: PAGE_SIZE, total: await db.$count(submissions, where) },
          };
        },
      }),

      run: defineAction({
        access: "user",
        input: runInputSchema,
        async handler({ input, user, meta }) {
          const { problemId, languageCode, sourceCode, stdin, clientRequestId } = input;
          await enforceLimit(limiter, `run:${user.id}`, RUNS_PER_MINUTE, 60);
          const version = await openProblem(db, problemId, languageCode);
          if (!version.allowCustomRun) {
            throw new AppError(403, "RUN_NOT_ALLOWED", "Bài này không cho chạy thử");
          }
          // Kết quả chạy thử chỉ giữ 15 phút nên không xếp hàng khi máy chấm đang nghỉ.
          if (!(await reach(judge.online()))) {
            throw new AppError(503, "JUDGE_OFFLINE", "Máy chấm đang nghỉ. Thử lại sau ít phút.");
          }
          const record: RunRecord = {
            runId: randomUUID(),
            userId: user.id,
            languageCode,
            sourceCode,
            stdin,
            timeLimitMs: version.timeLimitMs,
            memoryLimitMb: version.memoryLimitMb,
            status: "QUEUED",
            result: null,
          };
          const run = await reach(judge.startRun(record, clientRequestId));
          if (!run) {
            throw new AppError(409, "RUN_IN_PROGRESS", "Lượt chạy trước chưa xong, đợi một chút.");
          }
          meta.$statusCode = 202;
          return { data: publicRun(run) };
        },
      }),

      getRun: defineAction({
        access: "user",
        input: idInputSchema,
        async handler({ input, user }) {
          const run = await reach(judge.getRun(input.id));
          if (!run || run.userId !== user.id) {
            throw new AppError(404, "RUN_NOT_FOUND", "Kết quả chạy thử đã hết hạn");
          }
          return { data: publicRun(run) };
        },
      }),

      reviewList: defineAction({
        access: AUTHORS,
        input: reviewListQuerySchema,
        async handler({ input: { page, ...filters }, user }) {
          const offset = (page - 1) * PAGE_SIZE;
          const { data, total } = await listForReview(db, user, filters, PAGE_SIZE, offset);
          return { data, meta: { page, pageSize: PAGE_SIZE, total } };
        },
      }),

      reviewDetail: defineAction({
        access: AUTHORS,
        input: idInputSchema,
        handler: async ({ input, user }) => ({ data: await loadForReview(db, input.id, user) }),
      }),

      monitor: defineAction({ access: ["admin"], handler: monitor }),

      rejudge: defineAction({
        access: ["admin"],
        input: idInputSchema,
        async handler({ input: { id }, user }) {
          await resetBroken(db, id, user.id);
          await enqueue(id);
          return monitor();
        },
      }),
    },
  };
}
