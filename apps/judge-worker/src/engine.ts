import type { LanguageCode, RunOutcome } from "@thayquyt/contracts";

/** Phân loại chung cho nộp bài và chạy thử. OK nghĩa là chương trình chạy hết. */
export type Execution = Exclude<RunOutcome, "COMPLETED"> | "OK" | "WRONG_ANSWER";

export interface ExecutionRequest {
  languageCode: LanguageCode;
  sourceCode: string;
  stdin: string;
  timeLimitMs: number;
  memoryLimitMb: number;
}

export interface ExecutionResult {
  execution: Execution;
  /** Trạng thái gốc của máy chấm, để tra cứu khi phân loại sai. */
  statusName: string;
  /** Chỉ Judge0 có mã số. */
  judge0StatusId: number | null;
  stdout: string;
  stderr: string;
  compileOutput: string | null;
  timeMs: number | null;
  memoryKb: number | null;
}

export interface JudgeEngine {
  /** Trả tên ngôn ngữ; ném lỗi khi không gọi được, sai token, hoặc thiếu ngôn ngữ. */
  check(): Promise<string[]>;
  execute(request: ExecutionRequest): Promise<ExecutionResult>;
}

/** Lỗi hạ tầng: được phép thử lại. Không bao giờ là lỗi của học sinh. */
export class EngineUnavailable extends Error {}

/** Máy chấm từ chối đúng lượt này, gọi lại bao nhiêu lần cũng vậy. */
export class EngineRejected extends Error {}

const MAX_WALL_SECONDS = 20;
/** Thời gian thực rộng hơn CPU để máy bận không làm oan bài, nhưng vẫn chặn được chương trình ngủ. */
export const wallSeconds = (timeLimitMs: number) =>
  Math.min((timeLimitMs / 1000) * 2 + 1, MAX_WALL_SECONDS);

export const CPP17_FLAGS = ["-std=c++17", "-O2"];
