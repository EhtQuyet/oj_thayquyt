import type { LanguageCode } from "@thayquyt/contracts";
import { z } from "zod";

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

export interface ExecutionRequest {
  languageCode: LanguageCode;
  sourceCode: string;
  stdin: string;
  timeLimitMs: number;
  memoryLimitMb: number;
}

export interface ExecutionResult {
  statusId: number;
  statusName: string;
  stdout: string;
  stderr: string;
  compileOutput: string | null;
  timeMs: number | null;
  memoryKb: number | null;
}

export interface Judge0Options {
  baseUrl: string;
  authToken: string;
  languages: Record<LanguageCode, number>;
  /** Tổng thời gian chờ kết quả, tính cả lúc nằm trong hàng đợi của Judge0. */
  maxWaitMs?: number;
  pollMs?: number;
}

/** Lỗi hạ tầng: được phép thử lại. Không bao giờ là lỗi của học sinh. */
export class Judge0Unavailable extends Error {}

export class Judge0Rejected extends Error {}

const encode = (s: string) => Buffer.from(s, "utf8").toString("base64");
const decode = (s: string | null) =>
  s === null ? null : Buffer.from(s, "base64").toString("utf8");
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const COMPILER_OPTIONS: Partial<Record<LanguageCode, string>> = { cpp17: "-std=c++17 -O2" };
/** Trần mặc định của Judge0. Gửi quá trần thì cả lượt chạy bị từ chối. */
const MAX_WALL_SECONDS = 20;
const MAX_MEMORY_KB = 512_000;
const FIELDS = "status,stdout,stderr,compile_output,time,memory";

export class Judge0Client {
  readonly #options: Judge0Options;

  constructor(options: Judge0Options) {
    this.#options = options;
  }

  /** Ném lỗi khi không gọi được, sai token, hoặc máy chấm không có ngôn ngữ đã cấu hình. */
  async check(): Promise<string[]> {
    const ids = Object.values(this.#options.languages);
    const found = await Promise.all(
      ids.map((id) => this.#call(`/languages/${id}`, languageSchema)),
    );
    return found.map((language) => language.name);
  }

  async execute(request: ExecutionRequest): Promise<ExecutionResult> {
    const seconds = request.timeLimitMs / 1000;
    const { token } = await this.#call(
      "/submissions?base64_encoded=true&wait=false",
      createdSchema,
      {
        language_id: this.#options.languages[request.languageCode],
        source_code: encode(request.sourceCode),
        stdin: encode(request.stdin),
        compiler_options: COMPILER_OPTIONS[request.languageCode],
        cpu_time_limit: seconds,
        wall_time_limit: Math.min(seconds * 2 + 1, MAX_WALL_SECONDS),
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
        return {
          statusId: r.status.id,
          statusName: r.status.description,
          stdout: decode(r.stdout) ?? "",
          stderr: decode(r.stderr) ?? "",
          compileOutput: decode(r.compile_output),
          timeMs: r.time === null ? null : Math.round(Number(r.time) * 1000),
          memoryKb: r.memory === null ? null : Math.round(r.memory),
        };
      }
      delay = Math.min(delay * 1.5, 2000);
    }
    throw new Judge0Unavailable("Judge0 không trả kết quả trong thời gian cho phép");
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
      throw new Judge0Unavailable("Không gọi được Judge0", { cause });
    }
    // Không đưa nội dung phản hồi vào lỗi: có thể chứa mã nguồn học sinh.
    // 422: Judge0 từ chối đúng lượt này, gọi lại bao nhiêu lần cũng vậy.
    if (response.status === 422) throw new Judge0Rejected("Judge0 từ chối tham số chạy");
    if (!response.ok) throw new Judge0Unavailable(`Judge0 trả HTTP ${response.status}`);
    const parsed = schema.safeParse(await response.json().catch(() => null));
    if (!parsed.success) throw new Judge0Unavailable("Judge0 trả dữ liệu không đúng định dạng");
    return parsed.data;
  }
}
