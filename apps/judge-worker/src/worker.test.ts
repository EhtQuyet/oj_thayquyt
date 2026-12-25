import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { type RunRecord, runKey } from "@thayquyt/contracts";
import { answer, ask, flag, forever, project, say } from "@thayquyt/scratch/testing";
import { afterEach, expect, test } from "vitest";
import { loadConfig } from "./config.ts";
import { withScratch } from "./create-engine.ts";
import {
  type CodeRequest,
  EngineRejected,
  EngineUnavailable,
  type ExecutionResult,
} from "./engine.ts";
import { GoJudgeClient } from "./go-judge.ts";
import { Judge0Client } from "./judge0.ts";
import { classify, toRunOutcome, truncate } from "./normalize.ts";
import { failRun, processRun, type RunStore } from "./process-run.ts";

const LIMIT = 128;
test.each([
  [3, 1000, "OK"],
  [4, 1000, "WRONG_ANSWER"],
  [5, 1000, "TIME_LIMIT"],
  [6, null, "COMPILATION_ERROR"],
  [7, 1000, "RUNTIME_ERROR"],
  [11, LIMIT * 1024 * 0.95, "MEMORY_LIMIT"],
  [12, null, "RUNTIME_ERROR"],
  [13, LIMIT * 1024, "SYSTEM_ERROR"],
  [14, 0, "SYSTEM_ERROR"],
  [99, 0, "SYSTEM_ERROR"],
])("status %i, bộ nhớ %s KB là %s", (statusId, memoryKb, expected) => {
  expect(classify(statusId, memoryKb, LIMIT, 0.9)).toBe(expected);
});

test("chạy thử không bao giờ báo sai đáp án", () => {
  expect(toRunOutcome("OK")).toBe("COMPLETED");
  expect(toRunOutcome("WRONG_ANSWER")).toBe("SYSTEM_ERROR");
});

test("cắt output không làm vỡ chữ có dấu", () => {
  expect(truncate("ằằằ", 4)).toEqual({ text: "ằ", truncated: true });
  expect(truncate("abc", 3)).toEqual({ text: "abc", truncated: false });
});

const runId = "0b8f6f0e-3c43-4c3b-9d53-0a4b2f7f1f10";
const record: RunRecord & CodeRequest = {
  runId,
  userId: "4a0b52a4-7a4f-4f5e-8f43-1f0b7f4d9c11",
  languageCode: "python3",
  sourceCode: "print(8)",
  stdin: "",
  timeLimitMs: 1000,
  memoryLimitMb: LIMIT,
  status: "QUEUED",
  result: null,
};
const ok: ExecutionResult = {
  execution: "OK",
  judge0StatusId: 3,
  statusName: "Accepted",
  stdout: "8\n",
  stderr: "",
  compileOutput: null,
  timeMs: 12,
  memoryKb: 3000,
};

function memoryStore(initial?: RunRecord) {
  const data = new Map<string, string>();
  if (initial) data.set(runKey(initial.runId), JSON.stringify(initial));
  const store: RunStore = {
    get: async (key) => data.get(key) ?? null,
    update: async (key, value) => void (data.has(key) && data.set(key, value)),
  };
  const current = () => JSON.parse(data.get(runKey(runId)) ?? "null") as RunRecord | null;
  return { store, current };
}

test("chạy xong thì ghi kết quả, job lặp không chạy lại", async () => {
  const { store, current } = memoryStore(record);
  let calls = 0;
  const ctx = { store, engine: { execute: async () => (calls++, ok) } };
  await processRun(runId, ctx);
  await processRun(runId, ctx);
  expect(calls).toBe(1);
  expect(current()).toMatchObject({
    status: "FINAL",
    result: { outcome: "COMPLETED", stdout: "8\n" },
  });
});

test("lượt chạy đã hết hạn thì bỏ qua", async () => {
  const { store, current } = memoryStore();
  await processRun(runId, { store, engine: { execute: async () => ok } });
  expect(current()).toBeNull();
});

test("lỗi hạ tầng được ném ra để thử lại, hết lượt mới là SYSTEM_ERROR", async () => {
  const { store, current } = memoryStore(record);
  const execute = async () => {
    throw new EngineUnavailable("hỏng");
  };
  await expect(processRun(runId, { store, engine: { execute } })).rejects.toThrow("hỏng");
  expect(current()?.status).toBe("RUNNING");
  await failRun(runId, store);
  expect(current()).toMatchObject({ status: "FINAL", result: { outcome: "SYSTEM_ERROR" } });
});

let server: Server | undefined;
afterEach(() => void server?.close());

const tokenOf = (req: IncomingMessage) => req.headers["x-auth-token"] ?? req.headers.authorization;
type Reply = { status: number; body: unknown };
async function fakeServer(replies: Reply[]) {
  const seen: { call: string; token: unknown; body: string }[] = [];
  server = createServer((req, res) => {
    let body = "";
    req.on("data", (c: Buffer) => (body += c.toString()));
    req.on("end", () => {
      seen.push({ call: `${req.method} ${req.url}`, token: tokenOf(req), body });
      const reply = replies.shift() ?? { status: 500, body: {} };
      res.writeHead(reply.status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(reply.body));
    });
  });
  await new Promise<void>((resolve) => server?.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return { baseUrl: `http://127.0.0.1:${port}`, seen };
}
async function fakeJudge0(replies: Reply[]) {
  const { baseUrl, seen } = await fakeServer(replies);
  const client = new Judge0Client({
    baseUrl,
    authToken: "thu",
    languages: { cpp17: 1, python3: 2 },
    memoryLimitRatio: 0.9,
    pollMs: 1,
  });
  return { client, seen };
}
const b64 = (s: string) => Buffer.from(s).toString("base64");

test("client chờ tới khi Judge0 xong và giải mã tiếng Việt", async () => {
  const empty = { stdout: null, stderr: null, compile_output: null, time: null, memory: null };
  const { client, seen } = await fakeJudge0([
    { status: 201, body: { token: "t1" } },
    { status: 200, body: { ...empty, status: { id: 2, description: "Processing" } } },
    {
      status: 200,
      body: {
        ...empty,
        status: { id: 3, description: "Accepted" },
        stdout: b64("Xin chào"),
        time: "0.012",
        memory: 3420,
      },
    },
  ]);
  await expect(client.execute(record)).resolves.toMatchObject({
    stdout: "Xin chào",
    timeMs: 12,
    memoryKb: 3420,
  });
  expect(seen).toHaveLength(3);
  expect(seen.every((s) => s.token === "thu")).toBe(true);
  expect(JSON.parse(seen[0]?.body ?? "{}")).toMatchObject({
    language_id: 2,
    memory_limit: LIMIT * 1024,
    enable_network: false,
  });
  expect(seen[0]?.body).not.toContain("expected_output");
});

test("HTTP lỗi là lỗi hạ tầng", async () => {
  const { client } = await fakeJudge0([{ status: 503, body: {} }]);
  await expect(client.execute(record)).rejects.toBeInstanceOf(EngineUnavailable);
});

const cpp: RunRecord & CodeRequest = {
  ...record,
  languageCode: "cpp17",
  sourceCode: "int main(){}",
};
const ran = (status: string, change: object = {}): Reply => ({
  status: 200,
  body: [
    { status, time: 12_000_000, memory: 3_145_728, files: { stdout: "", stderr: "" }, ...change },
  ],
});
const compiledAs = (id: string) => ran("Accepted", { fileIds: { main: id } });
async function fakeGoJudge(replies: Reply[]) {
  const { baseUrl, seen } = await fakeServer(replies);
  return { client: new GoJudgeClient({ baseUrl, authToken: "thu" }), seen };
}

test("go-judge: C++ chỉ dịch một lần cho mọi test, mất bản dịch thì dịch lại", async () => {
  const { client, seen } = await fakeGoJudge([
    compiledAs("a1"),
    ran("Accepted", { files: { stdout: "8", stderr: "" } }),
    ran("Accepted"),
    { status: 404, body: "file" },
    compiledAs("a2"),
    ran("Accepted"),
  ]);
  await expect(client.execute(cpp)).resolves.toMatchObject({
    execution: "OK",
    stdout: "8",
    timeMs: 12,
    memoryKb: 3072,
    judge0StatusId: null,
  });
  await client.execute(cpp);
  await expect(client.execute(cpp)).resolves.toMatchObject({ execution: "OK" });
  const compiles = seen.map((s) => s.body.includes("g++"));
  expect(compiles).toEqual([true, false, false, false, true, false]);
  expect(seen[5]?.body).toContain('"fileId":"a2"');
  expect(seen.every((s) => s.token === "Bearer thu")).toBe(true);
});

test("go-judge: lỗi dịch trả thông báo và không chạy tiếp", async () => {
  const { client, seen } = await fakeGoJudge([
    ran("Nonzero Exit Status", { files: { stdout: "", stderr: "thiếu ;" } }),
  ]);
  await expect(client.execute(cpp)).resolves.toMatchObject({
    execution: "COMPILATION_ERROR",
    compileOutput: "thiếu ;",
  });
  expect(seen).toHaveLength(1);
});

test("go-judge: giữ tối đa 8 bản dịch, bản cũ bị xoá khỏi máy chấm", async () => {
  const { client, seen } = await fakeGoJudge(
    Array.from({ length: 20 }, () => ran("Accepted", { fileIds: { main: "x" } })),
  );
  for (let i = 0; i < 9; i++) await client.execute({ ...cpp, sourceCode: `// ${i}` });
  await expect.poll(() => seen.filter((s) => s.call === "DELETE /file/x").length).toBe(1);
});

test.each([
  ["Accepted", "OK"],
  ["Time Limit Exceeded", "TIME_LIMIT"],
  ["Memory Limit Exceeded", "MEMORY_LIMIT"],
  ["Output Limit Exceeded", "RUNTIME_ERROR"],
  ["Nonzero Exit Status", "RUNTIME_ERROR"],
  ["Signalled", "RUNTIME_ERROR"],
  ["Internal Error", "SYSTEM_ERROR"],
  ["Trạng thái lạ", "SYSTEM_ERROR"],
])("go-judge: %s là %s", async (status, execution) => {
  const { client } = await fakeGoJudge([ran(status)]);
  await expect(client.execute(record)).resolves.toMatchObject({ execution });
});

test("go-judge: sai token là lỗi hạ tầng, tham số bị từ chối thì không thử lại mãi", async () => {
  const { client } = await fakeGoJudge([
    { status: 401, body: {} },
    { status: 400, body: {} },
  ]);
  await expect(client.execute(record)).rejects.toBeInstanceOf(EngineUnavailable);
  await expect(client.execute(record)).rejects.toBeInstanceOf(EngineRejected);
});

test("cấu hình: chỉ đòi biến của máy chấm đang chọn", () => {
  const env = { REDIS_URL: "redis://x", DATABASE_URL: "postgres://x", JUDGE0_BASE_URL: "" };
  expect(() => loadConfig(env)).toThrow("JUDGE0_BASE_URL, JUDGE0_AUTH_TOKEN");
  const local = { GOJUDGE_BASE_URL: "http://127.0.0.1:5050/", GOJUDGE_AUTH_TOKEN: "t" };
  expect(loadConfig({ ...env, ...local, JUDGE_ENGINE: "go-judge" }).engine).toEqual({
    type: "go-judge",
    baseUrl: "http://127.0.0.1:5050",
    authToken: "t",
  });
});

test("Scratch chạy tại chỗ, ngôn ngữ khác vẫn sang máy chấm", async () => {
  const sent: string[] = [];
  const engine = withScratch({
    check: async () => ["Python"],
    execute: async ({ languageCode }) => (sent.push(languageCode), ok),
  });
  const scratch = (sourceCode: string, change: Partial<RunRecord> = {}) =>
    engine.execute({ ...record, languageCode: "scratch3", sourceCode, stdin: "3 5", ...change });
  const echo = project([flag(ask(), say(answer()))]);
  expect(await scratch(echo)).toMatchObject({ execution: "OK", stdout: "3\n", stderr: "" });
  expect(await scratch(echo, { scratchAsk: "line" })).toMatchObject({ stdout: "3 5\n" });
  expect(await scratch(echo, { stdin: "" })).toMatchObject({
    execution: "RUNTIME_ERROR",
    stderr: "Dự án hỏi nhưng bài này không có dữ liệu vào.",
  });
  expect(await scratch(project([flag(forever())]), { timeLimitMs: 100 })).toMatchObject({
    execution: "TIME_LIMIT",
  });
  expect(await scratch("{}")).toMatchObject({ execution: "COMPILATION_ERROR", timeMs: null });
  expect(await engine.check()).toEqual(["Python", "Scratch 3"]);
  expect(sent).toEqual([]);
  await engine.execute(record);
  expect(sent).toEqual(["python3"]);
});
