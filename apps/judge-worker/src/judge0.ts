import type { LanguageCode } from "@thayquyt/contracts";
import { z } from "zod";
import {
  CPP17_FLAGS,
  EngineRejected,
  EngineUnavailable,
  type ExecutionRequest,
  type ExecutionResult,
  type JudgeEngine,
  wallSeconds,
} from "./engine.ts";
import { classify } from "./normalize.ts";

const createdSchema = z.object({ token: z.string().min(1) });
const languageSchema = z.object({ id: z.number().int(), name: z.string() });
const resultSchema = z.object({
  status: z.object({ id: z.number().int(), description: z.string() }),
  stdout: z.string().nullable(),
  stderr: z.string().nullable(),
  compile_output: z.string().nullable(),
  time: z.string().nullable(),
  memory: z.number().nullable(),
});

export interface Judge0Options {
  baseUrl: string;
  authToken: string;
  languages: Record<LanguageCode, number>;
  memoryLimitRatio: number;
  /** Tổng thời gian chờ kết quả, tính cả lúc nằm trong hàng đợi của Judge0. */
  maxWaitMs?: number;
  pollMs?: number;
}

const encode = (s: string) => Buffer.from(s, "utf8").toString("base64");
const decode = (s: string | null) =>
  s === null ? null : Buffer.from(s, "base64").toString("utf8");
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const COMPILER_OPTIONS: Partial<Record<LanguageCode, string>> = {
  cpp17: CPP17_FLAGS.join(" "),
};
/** Trần bộ nhớ mặc định của Judge0 (trần thời gian xem `wallSeconds`). Gửi quá trần thì cả lượt chạy bị từ chối. */
const MAX_MEMORY_KB = 512_000;
const FIELDS = "status,stdout,stderr,compile_output,time,memory";

export class Judge0Client implements JudgeEngine {
  readonly #options: Judge0Options;

  constructor(options: Judge0Options) {
    this.#options = options;
  }

  async check(): Promise<string[]> {
    const ids = Object.values(this.#options.languages);
    const found = await Promise.all(
      ids.map((id) => this.#call(`/languages/${id}`, languageSchema)),
    );
    return found.map((language) => language.name);
  }

  async execute(request: ExecutionRequest): Promise<ExecutionResult> {
    const { token } = await this.#call(
      "/submissions?base64_encoded=true&wait=false",
      createdSchema,
      {
        language_id: this.#options.languages[request.languageCode],
        source_code: encode(request.sourceCode),
        stdin: encode(request.stdin),
        compiler_options: COMPILER_OPTIONS[request.languageCode],
        cpu_time_limit: request.timeLimitMs / 1000,
        wall_time_limit: wallSeconds(request.timeLimitMs),
        memory_limit: Math.min(request.memoryLimitMb * 1024, MAX_MEMORY_KB),
        enable_network: false,
      },
    );

    const deadline = Date.now() + (this.#options.maxWaitMs ?? 30_000);
    let delay = this.#options.pollMs ?? 250;
    while (Date.now() < deadline) {
      await sleep(delay);
      const path = `/submissions/${encodeURIComponent(token)}?base64_encoded=true&fields=${FIELDS}`;
      const r = await this.#call(path, resultSchema);
      if (r.status.id > 2) {
        const memoryKb = r.memory === null ? null : Math.round(r.memory);
        const { memoryLimitRatio } = this.#options;
        return {
          execution: classify(r.status.id, memoryKb, request.memoryLimitMb, memoryLimitRatio),
          judge0StatusId: r.status.id,
          statusName: r.status.description,
          stdout: decode(r.stdout) ?? "",
          stderr: decode(r.stderr) ?? "",
          compileOutput: decode(r.compile_output),
          timeMs: r.time === null ? null : Math.round(Number(r.time) * 1000),
          memoryKb,
        };
      }
      delay = Math.min(delay * 1.5, 2000);
    }
    throw new EngineUnavailable("Judge0 không trả kết quả trong thời gian cho phép");
  }

  async #call<T>(path: string, schema: z.ZodType<T>, body?: unknown): Promise<T> {
    let response: Response;
    try {
      response = await fetch(this.#options.baseUrl + path, {
        method: body ? "POST" : "GET",
        headers: { "Content-Type": "application/json", "X-Auth-Token": this.#options.authToken },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(10_000),
      });
    } catch (cause) {
      throw new EngineUnavailable("Không gọi được Judge0", { cause });
    }
    // Không đưa nội dung phản hồi vào lỗi: có thể chứa mã nguồn học sinh.
    if (response.status === 422) throw new EngineRejected("Judge0 từ chối tham số chạy");
    if (!response.ok) throw new EngineUnavailable(`Judge0 trả HTTP ${response.status}`);
    const parsed = schema.safeParse(await response.json().catch(() => null));
    if (!parsed.success) throw new EngineUnavailable("Judge0 trả dữ liệu không đúng định dạng");
    return parsed.data;
  }
}
