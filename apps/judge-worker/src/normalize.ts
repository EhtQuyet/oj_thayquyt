import type { RunOutcome } from "@thayquyt/contracts";
import type { Execution } from "./engine.ts";

/**
 * Status ID theo app/enumerations/status.rb của Judge0, kiểm tra ngày 23/12/2026.
 * Judge0 không có trạng thái vượt bộ nhớ nên phải suy ra từ Runtime Error (docs/05 mục 7.1).
 */
export function classify(
  statusId: number,
  memoryKb: number | null,
  memoryLimitMb: number,
  memoryLimitRatio: number,
): Execution {
  if (statusId === 3) return "OK";
  if (statusId === 4) return "WRONG_ANSWER";
  if (statusId === 5) return "TIME_LIMIT";
  if (statusId === 6) return "COMPILATION_ERROR";
  if (statusId >= 7 && statusId <= 12) {
    const nearLimit = memoryKb !== null && memoryKb >= memoryLimitMb * 1024 * memoryLimitRatio;
    return nearLimit ? "MEMORY_LIMIT" : "RUNTIME_ERROR";
  }
  return "SYSTEM_ERROR";
}

/** Chạy thử không gửi đáp án, nên WRONG_ANSWER ở đây là máy chấm trả sai. */
export function toRunOutcome(execution: Execution): RunOutcome {
  if (execution === "OK") return "COMPLETED";
  return execution === "WRONG_ANSWER" ? "SYSTEM_ERROR" : execution;
}

/** Bỏ khoảng trắng cuối dòng và dòng trống ở cuối; mọi khác biệt còn lại đều tính. */
const lines = (text: string) =>
  text
    .trimEnd()
    .split("\n")
    .map((line) => line.trimEnd());

export function sameOutput(expected: string, actual: string): boolean {
  const [a, b] = [lines(expected), lines(actual)];
  return a.length === b.length && a.every((line, i) => line === b[i]);
}

/** Cắt theo byte nhưng không cắt đôi một ký tự UTF-8. */
export function truncate(text: string, maxBytes: number): { text: string; truncated: boolean } {
  const bytes = Buffer.from(text, "utf8");
  if (bytes.length <= maxBytes) return { text, truncated: false };
  let end = maxBytes;
  while (end > 0 && ((bytes[end] ?? 0) & 0xc0) === 0x80) end--;
  return { text: bytes.subarray(0, end).toString("utf8"), truncated: true };
}
