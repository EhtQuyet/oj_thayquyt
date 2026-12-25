import {
  type Checker,
  type GroupResult,
  type LanguageCode,
  MAX_STREAM_BYTES,
  type ScratchAsk,
  type TestGroup,
  type Verdict,
} from "@thayquyt/contracts";
import type { JudgeEngine } from "./engine.ts";
import { sameOutput } from "./compare.ts";
import { truncate } from "./normalize.ts";

export interface SubmissionToJudge {
  languageCode: LanguageCode;
  sourceCode: string;
  scratchAsk?: ScratchAsk;
  timeLimitMs: number;
  memoryLimitMb: number;
  checker: Checker;
  groups: TestGroup[];
}

export interface TestResult {
  groupIndex: number;
  testIndex: number;
  verdict: Verdict;
  judge0StatusId: number | null;
  executionTimeMs: number | null;
  memoryKb: number | null;
}

export interface FinalResult {
  verdict: Verdict;
  score: number;
  groups: GroupResult[];
  compileOutput: string | null;
  executionTimeMs: number | null;
  memoryKb: number | null;
}

export interface SubmissionStore {
  /** Đánh dấu đang chấm và đọc bài; null khi không có hoặc đã chấm xong. */
  start(id: string): Promise<SubmissionToJudge | null>;
  results(id: string): Promise<TestResult[]>;
  saveResult(id: string, result: TestResult): Promise<void>;
  /** Không ghi đè kết quả đã chốt. */
  finish(id: string, result: FinalResult): Promise<void>;
  /** Trả bài về hàng chờ để chấm lại khi máy chấm hoạt động. */
  requeue(id: string): Promise<void>;
}

interface Context {
  store: SubmissionStore;
  engine: Pick<JudgeEngine, "execute">;
}

/** Máy chấm trả lời được nhưng tự báo hỏng. Thử lại vài lần, vẫn hỏng thì chốt SYSTEM_ERROR. */
export class JudgeFault extends Error {}

const largest = (values: (number | null)[]) => {
  const known = values.filter((v) => v !== null);
  return known.length > 0 ? Math.max(...known) : null;
};

function summarize(
  groups: TestGroup[],
  verdicts: (Verdict | null)[],
  results: TestResult[],
  compileOutput: string | null = null,
): FinalResult {
  const graded = groups.map(({ name, points }, i) => {
    const verdict = verdicts[i] ?? null;
    return { name, points, verdict, earned: verdict === "ACCEPTED" ? points : 0 };
  });
  return {
    verdict: verdicts.find((v) => v !== null && v !== "ACCEPTED") ?? "ACCEPTED",
    score: graded.reduce((sum, g) => sum + g.earned, 0),
    groups: graded,
    compileOutput,
    executionTimeMs: largest(results.map((r) => r.executionTimeMs)),
    memoryKb: largest(results.map((r) => r.memoryKb)),
  };
}

/**
 * Chấm lần lượt từng nhóm, dừng nhóm ở test hỏng đầu tiên vì nhóm đó đã mất điểm.
 * Test đã chấm được giữ lại, nên job lặp hay thử lại chỉ chạy tiếp phần còn thiếu.
 * Đáp án được so ở đây, không bao giờ gửi sang máy chấm.
 */
export async function processSubmission(id: string, ctx: Context): Promise<void> {
  const submission = await ctx.store.start(id);
  if (!submission) return;
  const { groups, languageCode, sourceCode, timeLimitMs, memoryLimitMb, checker } = submission;
  const { scratchAsk } = submission;
  const results = await ctx.store.results(id);
  const verdicts: Verdict[] = [];

  for (const [groupIndex, { tests }] of groups.entries()) {
    let groupVerdict: Verdict = "ACCEPTED";
    for (const [testIndex, test] of tests.entries()) {
      let result = results.find((r) => r.groupIndex === groupIndex && r.testIndex === testIndex);
      if (!result) {
        const limits = { timeLimitMs, memoryLimitMb };
        const raw = await ctx.engine.execute({
          languageCode,
          sourceCode,
          stdin: test.input,
          ...(scratchAsk && { scratchAsk }),
          ...limits,
        });
        const { execution } = raw;
        if (execution === "COMPILATION_ERROR") {
          const output = truncate(raw.compileOutput ?? "", MAX_STREAM_BYTES).text;
          const all = groups.map(() => execution);
          return ctx.store.finish(id, summarize(groups, all, [], output));
        }
        // Không gửi đáp án nên WRONG_ANSWER từ máy chấm cũng là trả lời sai giao thức.
        if (execution === "SYSTEM_ERROR" || execution === "WRONG_ANSWER") {
          throw new JudgeFault(`Máy chấm trả trạng thái ${raw.statusName}`);
        }
        const matched = execution === "OK" && sameOutput(test.output, raw.stdout, checker);
        result = {
          groupIndex,
          testIndex,
          verdict: matched ? "ACCEPTED" : execution === "OK" ? "WRONG_ANSWER" : execution,
          judge0StatusId: raw.judge0StatusId,
          executionTimeMs: raw.timeMs,
          memoryKb: raw.memoryKb,
        };
        await ctx.store.saveResult(id, result);
        results.push(result);
      }
      if (result.verdict !== "ACCEPTED") {
        groupVerdict = result.verdict;
        break;
      }
    }
    verdicts.push(groupVerdict);
  }
  await ctx.store.finish(id, summarize(groups, verdicts, results));
}

/** Gọi khi máy chấm báo hỏng với bài này quá số lần thử lại. */
export async function failSubmission(id: string, store: SubmissionStore): Promise<void> {
  const submission = await store.start(id);
  if (!submission) return;
  await store.finish(id, {
    verdict: "SYSTEM_ERROR",
    score: 0,
    groups: submission.groups.map(({ name, points }) => ({
      name,
      points,
      earned: 0,
      verdict: null,
    })),
    compileOutput: null,
    executionTimeMs: null,
    memoryKb: null,
  });
}
