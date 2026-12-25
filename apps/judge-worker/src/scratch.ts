import { runProject } from "@thayquyt/scratch";
import type { ExecutionRequest, ExecutionResult } from "./engine.ts";

/** Chạy dự án Scratch ngay trong tiến trình này. Bộ chạy tự giới hạn giờ và bộ nhớ, và tự nhường lượt. */
export async function executeScratch(request: ExecutionRequest): Promise<ExecutionResult> {
  const { sourceCode, stdin, scratchAsk = "word", timeLimitMs, memoryLimitMb } = request;
  const { outcome, output, message, timeMs, memoryKb } = await runProject(sourceCode, {
    input: stdin,
    askBy: scratchAsk,
    timeLimitMs,
    memoryLimitMb,
  });
  const unsupported = outcome === "UNSUPPORTED";
  return {
    execution: unsupported ? "COMPILATION_ERROR" : outcome,
    statusName: `Scratch ${outcome}`,
    judge0StatusId: null,
    stdout: output,
    stderr: unsupported ? "" : message,
    compileOutput: unsupported ? message : null,
    timeMs: unsupported ? null : timeMs,
    memoryKb: unsupported ? null : memoryKb,
  };
}
