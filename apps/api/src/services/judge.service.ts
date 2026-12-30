import { randomUUID } from "node:crypto";
import {
  idInputSchema,
  type JudgeMonitor,
  type LanguageCode,
  runInputSchema,
  type RunRecord,
  RUNS_PER_MINUTE,
  submissionListQuerySchema,
  SUBMISSIONS_PER_MINUTE,
  submitInputSchema,
} from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { projectProblem } from "@thayquyt/scratch";
import { and, eq } from "drizzle-orm";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import { openProblemItem } from "../classes/assignments.ts";
import { assertNotInExam, openExamAttempt } from "../classes/attempts.ts";
import { assertNotInContest, openContest } from "../contests/entry.ts";
import { assertNotInTrial, openTrial } from "../papers/entry.ts";
import { AppError } from "../errors.ts";
import { errorNotebook } from "../judge/error-notebook.ts";
import { monitorSubmissions, resetBroken } from "../judge/monitor.ts";
import { listSubmissions, loadForReview, REVIEWERS } from "../judge/review.ts";
import { listTried, loadSubmission, openProblem } from "../judge/store.ts";
import { enforceLimit } from "../rate-limit.ts";

const { submissions } = schema;
const PAGE_SIZE = 20;

/** Dự án Scratch không chấm được thì báo ngay, không để vào hàng đợi rồi mới hỏng. */
function assertProgram(languageCode: LanguageCode, sourceCode: string) {
  const message = languageCode === "scratch3" ? projectProblem(sourceCode) : null;
  if (!message) return;
  throw new AppError(422, "VALIDATION_ERROR", message, [{ path: "sourceCode", message }]);
}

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
      notebook: defineAction({
        access: "user",
        handler: async ({ user }) => ({ data: await errorNotebook(db, user.id) }),
      }),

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
          const { assignmentItemId, examAttemptId, contestId, trialId } = input;
          if ([assignmentItemId, examAttemptId, contestId, trialId].filter(Boolean).length > 1) {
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
            assertProgram(languageCode, sourceCode);
            const version = await openProblem(db, problemId, languageCode);
            [submission] = await db.transaction(async (tx) => {
              if (assignmentItemId) await openProblemItem(tx, assignmentItemId, user.id, problemId);
              if (examAttemptId) await openExamAttempt(tx, examAttemptId, user.id, problemId);
              else await assertNotInExam(tx, user.id, problemId);
              if (contestId) await openContest(tx, contestId, user.id, problemId);
              else if (!examAttemptId) await assertNotInContest(tx, user.id, problemId);
              if (trialId) await openTrial(tx, trialId, user.id, problemId);
              // Kỳ thi và contest là việc chính, lượt thi thử không cản.
              else if (!examAttemptId && !contestId) {
                await assertNotInTrial(tx, user.id, problemId);
              }
              return tx
                .insert(submissions)
                .values({
                  problemId,
                  problemVersionId: version.id,
                  userId: user.id,
                  clientRequestId,
                  assignmentItemId,
                  examAttemptId,
                  contestId,
                  trialId,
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

      list: defineAction({
        access: "user",
        input: submissionListQuerySchema,
        async handler({ input: { page, ...filters }, user }) {
          const offset = (page - 1) * PAGE_SIZE;
          const { data, total } = await listSubmissions(db, user, filters, PAGE_SIZE, offset);
          return { data, meta: { page, pageSize: PAGE_SIZE, total } };
        },
      }),

      run: defineAction({
        access: "user",
        input: runInputSchema,
        async handler({ input, user, meta }) {
          const { problemId, languageCode, sourceCode, stdin, clientRequestId } = input;
          await enforceLimit(limiter, `run:${user.id}`, RUNS_PER_MINUTE, 60);
          assertProgram(languageCode, sourceCode);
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
            scratchAsk: version.scratchAsk,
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

      reviewDetail: defineAction({
        access: REVIEWERS,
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
