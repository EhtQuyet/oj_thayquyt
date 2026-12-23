import { createHash } from "node:crypto";
import { z } from "zod";
import {
  CPP17_FLAGS,
  EngineRejected,
  EngineUnavailable,
  type Execution,
  type ExecutionRequest,
  type ExecutionResult,
  type JudgeEngine,
  wallSeconds,
} from "./engine.ts";

const resultSchema = z.object({
  status: z.string(),
  time: z.number(),
  memory: z.number(),
  files: z.record(z.string(), z.string()).optional(),
  fileIds: z.record(z.string(), z.string()).optional(),
});
type RawResult = z.infer<typeof resultSchema>;

export interface GoJudgeOptions {
  baseUrl: string;
  authToken: string;
}

const MB = 1024 * 1024;
const NS_PER_MS = 1e6;
const STREAM_BYTES = 4 * MB;
const MAX_PROCESSES = 64;
/** Bản dịch nằm trong RAM của máy chấm: tối đa 8 bản, mỗi bản 16 MB. */
const MAX_BINARIES = 8;
const BINARY_BYTES = 16 * MB;
const COMPILE_MEMORY_MB = 512;
const COMPILE_CPU_MS = 10_000;

/** Các trạng thái còn lại (Internal Error, File Error, chữ lạ) là máy chấm hỏng. */
const EXECUTIONS: Record<string, Execution> = {
  Accepted: "OK",
  "Time Limit Exceeded": "TIME_LIMIT",
  "Memory Limit Exceeded": "MEMORY_LIMIT",
  "Output Limit Exceeded": "RUNTIME_ERROR",
  "Nonzero Exit Status": "RUNTIME_ERROR",
  Signalled: "RUNTIME_ERROR",
  "Dangerous Syscall": "RUNTIME_ERROR",
};

interface Limits {
  cpuMs: number;
  wallMs: number;
  memoryMb: number;
}

function command(args: string[], limits: Limits, stdin = "") {
  // pipe: output không tính vào bộ nhớ của chương trình, nên in quá nhiều không bị báo nhầm là quá bộ nhớ.
  const collect = (name: string) => ({ name, max: STREAM_BYTES, pipe: true });
  return {
    args,
    env: ["PATH=/usr/bin:/bin", "LANG=C.UTF-8"],
    files: [{ content: stdin }, collect("stdout"), collect("stderr")],
    cpuLimit: limits.cpuMs * NS_PER_MS,
    clockLimit: limits.wallMs * NS_PER_MS,
    memoryLimit: limits.memoryMb * MB,
    stackLimit: limits.memoryMb * MB,
    procLimit: MAX_PROCESSES,
  };
}

function toResult(execution: Execution, raw: RawResult): ExecutionResult {
  return {
    execution,
    statusName: raw.status,
    judge0StatusId: null,
    stdout: raw.files?.stdout ?? "",
    stderr: raw.files?.stderr ?? "",
    compileOutput: null,
    timeMs: Math.round(raw.time / NS_PER_MS),
    memoryKb: Math.round(raw.memory / 1024),
  };
}

function compileMessage(raw: RawResult): string {
  if (raw.status === "File Error") return "Chương trình sau khi dịch quá lớn.";
  if (raw.status === "Time Limit Exceeded" || raw.status === "Memory Limit Exceeded") {
    return "Dịch quá lâu hoặc cần quá nhiều bộ nhớ.";
  }
  return raw.files?.stderr ?? "";
}

/** File đã hết hạn hoặc máy chấm vừa khởi động lại. */
class FileMissing extends EngineUnavailable {}

type Compiled = { fileId: string } | { failure: ExecutionResult };

export class GoJudgeClient implements JudgeEngine {
  readonly #options: GoJudgeOptions;
  /** Mỗi bài có hàng chục test nhưng chỉ cần dịch một lần. */
  readonly #binaries = new Map<string, Promise<Compiled>>();

  constructor(options: GoJudgeOptions) {
    this.#options = options;
  }

  /** Chạy thật hai lệnh: `/version` không kiểm tra token nên không dùng để biết máy sẵn sàng. */
  async check(): Promise<string[]> {
    const limits = { cpuMs: 5000, wallMs: 10_000, memoryMb: 128 };
    const programs = ["/usr/bin/g++", "/usr/bin/python3"];
    return Promise.all(
      programs.map(async (program) => {
        const raw = await this.#run(command([program, "--version"], limits));
        if (raw.status !== "Accepted") throw new EngineUnavailable(`go-judge thiếu ${program}`);
        return (raw.files?.stdout ?? "").split("\n")[0] ?? program;
      }),
    );
  }

  async execute(request: ExecutionRequest): Promise<ExecutionResult> {
    if (request.languageCode === "python3") {
      const source = { "main.py": { content: request.sourceCode } };
      return this.#runProgram(request, ["/usr/bin/python3", "main.py"], source);
    }
    const runBinary = async () => {
      const compiled = await this.#compiled(request.sourceCode);
      if ("failure" in compiled) return compiled.failure;
      return this.#runProgram(request, ["main"], { main: { fileId: compiled.fileId } });
    };
    try {
      return await runBinary();
    } catch (err) {
      if (!(err instanceof FileMissing)) throw err;
      this.#binaries.delete(keyOf(request.sourceCode));
      return runBinary();
    }
  }

  async #runProgram(request: ExecutionRequest, args: string[], copyIn: object) {
    const limits = {
      cpuMs: request.timeLimitMs,
      wallMs: wallSeconds(request.timeLimitMs) * 1000,
      memoryMb: request.memoryLimitMb,
    };
    const raw = await this.#run({ ...command(args, limits, request.stdin), copyIn });
    return toResult(EXECUTIONS[raw.status] ?? "SYSTEM_ERROR", raw);
  }

  #compiled(sourceCode: string): Promise<Compiled> {
    const key = keyOf(sourceCode);
    const known = this.#binaries.get(key);
    if (known) return known;
    const compiling = this.#compile(sourceCode);
    this.#binaries.set(key, compiling);
    const forget = () => {
      if (this.#binaries.get(key) === compiling) this.#binaries.delete(key);
    };
    compiling.then((c) => "failure" in c && forget(), forget);
    this.#dropOldest();
    return compiling;
  }

  async #compile(sourceCode: string): Promise<Compiled> {
    const limits = {
      cpuMs: COMPILE_CPU_MS,
      wallMs: COMPILE_CPU_MS * 2,
      memoryMb: COMPILE_MEMORY_MB,
    };
    const raw = await this.#run({
      ...command(["/usr/bin/g++", ...CPP17_FLAGS, "-o", "main", "main.cpp"], limits),
      copyIn: { "main.cpp": { content: sourceCode } },
      copyOutCached: ["main"],
      copyOutMax: BINARY_BYTES,
    });
    const fileId = raw.fileIds?.main;
    if (raw.status === "Accepted" && fileId) return { fileId };
    const broken = raw.status === "Accepted" || raw.status === "Internal Error";
    const failure = toResult(broken ? "SYSTEM_ERROR" : "COMPILATION_ERROR", raw);
    return { failure: { ...failure, compileOutput: broken ? null : compileMessage(raw) } };
  }

  /** Bài khác đang dùng bản bị xoá thì tự dịch lại, xem `execute`. */
  #dropOldest() {
    for (const [key, compiling] of this.#binaries) {
      if (this.#binaries.size <= MAX_BINARIES) return;
      this.#binaries.delete(key);
      compiling
        .then((c) => ("fileId" in c ? this.#request(`/file/${c.fileId}`, "DELETE") : undefined))
        // Không xoá được thì file tự hết hạn (`-file-timeout`).
        .catch(() => undefined);
    }
  }

  async #run(cmd: object): Promise<RawResult> {
    const response = await this.#request("/run", "POST", { cmd: [cmd] });
    const body = await response.json().catch(() => null);
    const parsed = z.tuple([resultSchema]).safeParse(body);
    if (!parsed.success) throw new EngineUnavailable("go-judge trả dữ liệu không đúng định dạng");
    return parsed.data[0];
  }

  async #request(path: string, method: string, body?: unknown): Promise<Response> {
    let response: Response;
    try {
      response = await fetch(this.#options.baseUrl + path, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.#options.authToken}`,
        },
        body: body ? JSON.stringify(body) : undefined,
        // Tính cả lúc chờ tới lượt: go-judge chỉ trả lời khi chạy xong.
        signal: AbortSignal.timeout(60_000),
      });
    } catch (cause) {
      throw new EngineUnavailable("Không gọi được go-judge", { cause });
    }
    // Không đưa nội dung phản hồi vào lỗi: có thể chứa mã nguồn học sinh.
    if (response.status === 404) throw new FileMissing("go-judge trả HTTP 404");
    if (response.status === 400) throw new EngineRejected("go-judge từ chối tham số chạy");
    if (!response.ok) throw new EngineUnavailable(`go-judge trả HTTP ${response.status}`);
    return response;
  }
}

const keyOf = (sourceCode: string) => createHash("sha256").update(sourceCode).digest("hex");
