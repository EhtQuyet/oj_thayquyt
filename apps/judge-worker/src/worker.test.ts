import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { type RunRecord, runKey } from "@thayquyt/contracts";
import { afterEach, expect, test } from "vitest";
import { type ExecutionResult, Judge0Client, Judge0Unavailable } from "./judge0.ts";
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
  expect(classify({ statusId, memoryKb }, LIMIT, 0.9)).toBe(expected);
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
const record: RunRecord = {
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
  statusId: 3,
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
  const ctx = { store, memoryLimitRatio: 0.9, execute: async () => (calls++, ok) };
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
  await processRun(runId, { store, memoryLimitRatio: 0.9, execute: async () => ok });
  expect(current()).toBeNull();
});

test("lỗi hạ tầng được ném ra để thử lại, hết lượt mới là SYSTEM_ERROR", async () => {
  const { store, current } = memoryStore(record);
  const execute = async () => {
    throw new Judge0Unavailable("hỏng");
  };
  await expect(processRun(runId, { store, memoryLimitRatio: 0.9, execute })).rejects.toThrow(
    "hỏng",
  );
  expect(current()?.status).toBe("RUNNING");
  await failRun(runId, store);
  expect(current()).toMatchObject({ status: "FINAL", result: { outcome: "SYSTEM_ERROR" } });
});

let server: Server | undefined;
afterEach(() => void server?.close());

async function fakeJudge0(replies: { status: number; body: unknown }[]) {
  const seen: { url: string; token: unknown; body: string }[] = [];
  server = createServer((req, res) => {
    let body = "";
    req.on("data", (c: Buffer) => (body += c.toString()));
    req.on("end", () => {
      seen.push({ url: req.url ?? "", token: req.headers["x-auth-token"], body });
      const reply = replies.shift() ?? { status: 500, body: {} };
      res.writeHead(reply.status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(reply.body));
    });
  });
  await new Promise<void>((resolve) => server?.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  const client = new Judge0Client({
    baseUrl: `http://127.0.0.1:${port}`,
    authToken: "thu",
    languages: { cpp17: 1, python3: 2 },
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
  await expect(client.execute(record)).rejects.toBeInstanceOf(Judge0Unavailable);
});
