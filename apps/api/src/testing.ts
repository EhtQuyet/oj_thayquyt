import type { AddressInfo } from "node:net";
import type { RunRecord } from "@thayquyt/contracts";
import type { Database } from "@thayquyt/db";
import { seed } from "@thayquyt/db/seed";
import { createTestDatabase } from "@thayquyt/db/testing";
import type { FileStorage } from "@thayquyt/db/storage";
import type { ServiceBroker } from "moleculer";
import { vi } from "vitest";
import { createApp } from "./app.ts";
import {
  AssistantFailure,
  type AssistantClient,
  type FailureKind,
} from "./assistant/openrouter.ts";
import { sendNextMail } from "./auth/account-mail.ts";
import { GoogleFailure, type GoogleClient, type GoogleIdentity } from "./auth/google.ts";
import type { JudgeGateway } from "./judge/gateway.ts";
import { loadConfig } from "./config.ts";
import type { Mail } from "./mailer.ts";

export const WEB_ORIGIN = "http://localhost:5173";
export const TEST_ENV = {
  NODE_ENV: "test",
  API_PORT: "0",
  WEB_ORIGIN,
  DATABASE_URL: "khong-dung",
  REDIS_URL: "khong-dung",
  AUTH_TOKEN_SECRET: "khoa-chi-dung-trong-test-0123456789",
  REGISTRATION_ENABLED: "true",
  SMTP_URL: "khong-dung",
  MAIL_FROM: "khong-dung",
  METRICS_TOKEN: "token-theo-doi-chi-dung-trong-test-01",
  GOOGLE_CLIENT_ID: "id-trong-test",
  GOOGLE_CLIENT_SECRET: "bi-mat-trong-test",
};

export interface Reply {
  status: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- test đọc nhiều dạng phản hồi
  body: any;
  cookie: string | null;
  setCookie: string | null;
}

export interface TestApi {
  base: string;
  broker: ServiceBroker;
  db: Database;
  ping: ReturnType<typeof vi.fn<() => Promise<string>>>;
  counts: Map<string, number>;
  /** Hàng đợi chấm giả: test đọc và đổi thẳng. */
  judge: { online: boolean; broken: boolean; queued: string[]; runs: Map<string, RunRecord> };
  /** Những lỗi API đã ghi log. */
  errors: { message: string; error: unknown }[];
  /** Kho tệp giả: khoá và ruột tệp. */
  files: Map<string, Uint8Array>;
  /** OpenRouter giả: các lần bot đã gọi, và lỗi muốn nó trả. */
  assistant: {
    asked: Parameters<AssistantClient["ask"]>[0][];
    fail: FailureKind | null;
    reply: string;
  };
  /** Google giả: mã uỷ quyền nào ứng với ai. */
  google: Map<string, GoogleIdentity>;
  /** Gửi hết thư đang chờ và trả về các thư đó. */
  mails(send?: (mail: Mail) => Promise<void>): Promise<Mail[]>;
  call(
    route: string,
    options?: { body?: unknown; token?: string; cookie?: string | null; origin?: string },
  ): Promise<Reply>;
  stop(): Promise<void>;
}

async function newDatabase() {
  const created = await createTestDatabase();
  await seed(created.db);
  return created;
}

/**
 * API thật chạy trên PostgreSQL trong bộ nhớ; chỉ Redis và SMTP là giả.
 * Truyền `shared` để chạy thêm một API trên database có sẵn, vì khởi động database mới khá chậm.
 */
export async function startTestApi(
  env: Record<string, string> = {},
  shared?: Database,
): Promise<TestApi> {
  const { db, close } = shared
    ? { db: shared, close: () => Promise.resolve() }
    : await newDatabase();
  const ping = vi.fn(async () => "PONG");
  const counts = new Map<string, number>();
  const limiter = {
    async hit(key: string) {
      const count = (counts.get(key) ?? 0) + 1;
      counts.set(key, count);
      return { count, retryAfter: 60 };
    },
  };
  const judge: TestApi["judge"] = { online: true, broken: false, queued: [], runs: new Map() };
  const reach = async () => {
    if (judge.broken) throw new Error("Redis hỏng");
  };
  const gatewayToJudge: JudgeGateway = {
    online: async () => (await reach(), judge.online),
    enqueueSubmission: async (id) => (await reach(), void judge.queued.push(id)),
    async startRun(record) {
      await reach();
      const busy = [...judge.runs.values()].some(
        (r) => r.userId === record.userId && r.status !== "FINAL",
      );
      if (busy) return null;
      judge.runs.set(record.runId, record);
      return record;
    },
    getRun: async (id) => (await reach(), judge.runs.get(id) ?? null),
    async counts() {
      await reach();
      const idle = { waiting: 0, active: 0, delayed: 0 };
      return { submissions: { ...idle, waiting: judge.queued.length }, runs: idle };
    },
  };
  const files = new Map<string, Uint8Array>();
  const storage: FileStorage = {
    put: async (key, body) => void files.set(key, body),
    remove: async (key) => void files.delete(key),
    link: async (key, { name }) => `https://kho.test/${key}?ten=${encodeURIComponent(name)}`,
  };
  const bot: TestApi["assistant"] = { asked: [], fail: null, reply: "Câu trả lời" };
  const assistant: AssistantClient = {
    async ask(input) {
      bot.asked.push(input);
      if (bot.fail) throw new AssistantFailure(bot.fail);
      return { text: bot.reply, tokens: 120, costMicros: 45 };
    },
    models: async () => [{ id: "hang/nho", name: "Nhỏ", inputPrice: 0.1, outputPrice: 0.5 }],
  };
  const people: TestApi["google"] = new Map();
  const google: GoogleClient = {
    async identify({ code }) {
      const found = people.get(code);
      if (!found) throw new GoogleFailure("code");
      return found;
    },
  };
  const errors: TestApi["errors"] = [];
  const broker = createApp({
    config: loadConfig({ ...TEST_ENV, ...env }),
    db,
    redis: { ping },
    limiter,
    judge: gatewayToJudge,
    storage,
    assistant,
    google: env.GOOGLE_CLIENT_ID === "" ? null : google,
    onError: (message, error) => void errors.push({ message, error }),
  });
  await broker.start();
  const gateway = broker.getLocalService("gateway") as unknown as {
    server: { address(): AddressInfo };
  };
  const base = `http://127.0.0.1:${gateway.server.address().port}`;

  return {
    base,
    broker,
    db,
    ping,
    counts,
    judge,
    errors,
    files,
    assistant: bot,
    google: people,
    async mails(send) {
      const sent: Mail[] = [];
      const mailer = {
        verify: async () => undefined,
        close: () => undefined,
        send: async (mail: Mail) => {
          await send?.(mail);
          sent.push(mail);
        },
      };
      while (await sendNextMail(db, mailer, WEB_ORIGIN, () => undefined));
      return sent;
    },
    async call(route, { body, token, cookie, origin } = {}) {
      const [method = "GET", path = ""] = route.split(" ");
      const headers: Record<string, string> = {};
      const raw = body instanceof Uint8Array;
      if (body !== undefined) {
        headers["Content-Type"] = raw ? "application/octet-stream" : "application/json";
      }
      if (token) headers.Authorization = `Bearer ${token}`;
      if (cookie) headers.Cookie = cookie;
      if (origin) headers.Origin = origin;
      const res = await fetch(`${base}/api/v1${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : raw ? new Uint8Array(body) : JSON.stringify(body),
      });
      const setCookie = res.headers.get("set-cookie");
      return {
        status: res.status,
        body: await res.json(),
        setCookie,
        cookie: setCookie?.split(";")[0] ?? null,
      };
    },
    async stop() {
      await broker.stop();
      await close();
    },
  };
}
