/**
 * Đo tải API. Tự dựng PostgreSQL và Redis tạm trong Docker, nạp dữ liệu bịa, chạy API ở tiến trình riêng
 * rồi cho nhiều người dùng giả bấm như thật. Không đọc .env, không chạm vào database nào có sẵn.
 * Dùng: pnpm load:test [số người, cách nhau bằng dấu phẩy] [số giây mỗi mức]
 */
import { type ChildProcess, execFile, spawn } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";
import { connect } from "@thayquyt/db";
import { migrateDatabase } from "@thayquyt/db/migrate";
import { seed } from "@thayquyt/db/seed";
import { accessTokens } from "../auth/access-token.ts";
import { hashPassword } from "../auth/crypto.ts";
import { EXAM_CLASSES, fill, PER_CLASS, SIZE } from "./data.ts";

const LEVELS = (process.argv[2] ?? "100,300,600").split(",").map(Number);
const SECONDS = Number(process.argv[3] ?? 15);
/** Trung bình một người bấm một lần mỗi ngần này giây. */
const THINK_MS = 4000;
const WARM_UP_MS = 3000;
/** docs/02 mục 5. */
const LIMIT_MS = { crud: 500, submit: 1000 };
if (![...LEVELS, SECONDS].every((n) => Number.isInteger(n) && n > 0)) {
  throw new Error("Dùng: pnpm load:test 100,300,600 15");
}

const uuid = (kind: string, n: number | string) => {
  const hex = createHash("md5").update(`${kind}-${n}`).digest("hex");
  return hex.replace(/^(.{8})(.{4}).(.{3}).(.{3})(.{12})$/, "$1-$2-4$3-8$4-$5");
};
const pick = (max: number) => 1 + Math.floor(Math.random() * max);
const docker = async (...args: string[]) =>
  (await promisify(execFile)("docker", args, { timeout: 60_000 })).stdout.trim();

const run = randomBytes(4).toString("hex");
const password = randomBytes(12).toString("hex");
const secret = randomBytes(32).toString("hex");
const names = { pg: `thayquyt-do-tai-pg-${run}`, redis: `thayquyt-do-tai-redis-${run}` };
const portOf = async (name: string, port: string) =>
  Number((await docker("port", name, port)).split(":").at(-1));

// ---- Đo ----

interface Sample {
  name: string;
  ms: number;
  status: number;
}
let samples: Sample[] = [];
let base = "";

async function call(name: string, method: string, path: string, token = "", body?: unknown) {
  const started = performance.now();
  let status = 0;
  let reply: unknown = null;
  try {
    const response = await fetch(`${base}${path}`, {
      method,
      signal: AbortSignal.timeout(15_000),
      headers: {
        ...(token && { authorization: `Bearer ${token}` }),
        ...(body !== undefined && { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    reply = await response.json().catch(() => null);
    status = response.status;
  } catch {
    // Hết giờ hoặc đứt kết nối: status giữ 0 và tính là lỗi.
  }
  samples.push({ name, ms: performance.now() - started, status });
  return reply as { data?: { id?: string } } | null;
}

type Step = () => Promise<unknown>;

/** Một trang của web thường gọi vài API cùng lúc, nên gom theo trang. */
function studentPages(n: number, token: string): Step[] {
  const get = (name: string, path: string) => call(name, "GET", path, token);
  const course = 1 + ((n + pick(3) - 1) % SIZE.courses);
  const lesson = () =>
    uuid("lesson", (course - 1) * SIZE.lessonsPerCourse + pick(SIZE.lessonsPerCourse));
  const room = Math.ceil(n / PER_CLASS);
  return [
    () =>
      Promise.all([
        get("Đang học: khoá", "/me/enrollments"),
        get("Đang học: bài giao", "/me/assignments"),
        get("Thông báo", "/me/notifications"),
      ]),
    () => get("Danh mục khoá", `/catalog/courses?page=${pick(3)}`),
    async () => {
      await get("Mục lục khoá", `/courses/${uuid("course", course)}/content`);
      const id = lesson();
      await get("Mở bài học", `/lessons/${id}`);
      await call("Lưu tiến độ", "PUT", `/lessons/${id}/progress`, token, { status: "completed" });
    },
    () =>
      Promise.all([
        get("Danh sách bài tập", `/problems?page=${pick(8)}`),
        get("Bài em đã làm", "/me/problems"),
      ]),
    () => get("Tìm bài tập", `/problems?q=tai%20${pick(SIZE.problems)}&difficulty=basic`),
    async () => {
      const problem = pick(SIZE.problems);
      await get("Mở đề bài", `/problems/bai-${problem}`);
      const sent = await call(
        "Nộp bài",
        "POST",
        `/problems/${uuid("problem", problem)}/submissions`,
        token,
        {
          clientRequestId: randomUUID(),
          languageCode: "cpp17",
          sourceCode: "int main() { return 0; }\n".repeat(30),
        },
      );
      const id = sent?.data?.id;
      for (let i = 0; id && i < 3; i++) {
        await sleep(1000);
        await get("Hỏi kết quả", `/submissions/${id}`);
      }
    },
    () => get("Lịch sử nộp", "/me/submissions"),
    () => get("Bảng xếp hạng", `/leaderboards?period=${["week", "month", "all"][pick(3) - 1]}`),
    () => get("Thành tích", "/me/achievements"),
    () => get("Lớp của em", `/classrooms/${uuid("class", room)}`),
    () =>
      get(
        "Bài được giao",
        `/assignments/${uuid("assignment", `${room}-${pick(SIZE.assignmentsPerClass)}`)}`,
      ),
  ];
}
function examPages(n: number, token: string): Step[] {
  const answers = () =>
    Object.fromEntries([1, 2, 3, 4, 5].map((q) => [uuid("question", q), ["a"]]));
  const path = `/attempts/${uuid("attempt", n)}`;
  const save = () => call("Thi: tự lưu", "PUT", `${path}/answers`, token, { answers: answers() });
  return [() => call("Thi: mở bài", "GET", path, token), save, save, save, save];
}
function teacherPages(n: number, token: string): Step[] {
  const get = (name: string, path: string) => call(name, "GET", path, token);
  const room = uuid("class", n);
  return [
    () =>
      Promise.all([
        get("GV: danh sách lớp", "/teacher/classrooms"),
        get("GV: việc chờ", "/teacher/desk"),
      ]),
    () => get("GV: theo dõi lớp", `/teacher/classrooms/${room}`),
    () => get("GV: báo cáo lớp", `/teacher/classrooms/${room}/report`),
    () => get("GV: bài giao", `/teacher/assignments/${uuid("assignment", `${n}-${pick(3)}`)}`),
  ];
}

async function visit(pages: () => Step[], until: number) {
  await sleep(Math.random() * THINK_MS);
  while (Date.now() < until) {
    const list = pages();
    await list[pick(list.length) - 1]?.();
    await sleep(Math.min(-Math.log(1 - Math.random()) * THINK_MS, THINK_MS * 4));
  }
}

function groupBy(list: Sample[], by: (s: Sample) => string) {
  const groups = new Map<string, Sample[]>();
  for (const item of list) {
    const name = by(item);
    const group = groups.get(name);
    if (group) group.push(item);
    else groups.set(name, [item]);
  }
  return groups;
}

const quantile = (sorted: number[], q: number) =>
  sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0;

/** In bảng và trả về true nếu mọi thứ trong ngưỡng. */
function report(title: string, seconds: number): boolean {
  const summary = (list: Sample[]) => {
    const ms = list.map((s) => s.ms).sort((a, b) => a - b);
    const failed = list.filter((s) => s.status === 0 || s.status >= 400).length;
    return {
      count: list.length,
      p50: quantile(ms, 0.5),
      p95: quantile(ms, 0.95),
      p99: quantile(ms, 0.99),
      failed,
    };
  };
  const line = (name: string, s: ReturnType<typeof summary>) =>
    `| ${name} | ${s.count} | ${s.p50.toFixed(0)} | ${s.p95.toFixed(0)} | ${s.p99.toFixed(0)} | ${s.failed} |`;
  const groups = groupBy(samples, (s) => s.name);
  const submits = samples.filter((s) => s.name === "Nộp bài");
  const crud = summary(samples.filter((s) => s.name !== "Nộp bài"));
  const submit = summary(submits);
  console.log(`\n### ${title}: ${(samples.length / seconds).toFixed(0)} lượt gọi mỗi giây\n`);
  console.log(
    "| Việc | Số lượt | p50 (ms) | p95 (ms) | p99 (ms) | Lỗi |\n|---|--:|--:|--:|--:|--:|",
  );
  console.log(line("**Chung, trừ nộp bài**", crud));
  if (submits.length > 0) console.log(line("**Nộp bài**", submit));
  const rows = [...groups]
    .filter(([name]) => name !== "Nộp bài")
    .map(([name, list]) => ({ name, ...summary(list) }));
  for (const row of rows.sort((a, b) => b.p95 - a.p95)) console.log(line(row.name, row));
  const codes = groupBy(
    samples.filter((s) => s.status === 0 || s.status >= 400),
    (s) => `${s.name} ${s.status}`,
  );
  if (codes.size > 0)
    console.log(`\nLỗi: ${[...codes].map(([c, l]) => `${c} × ${l.length}`).join(", ")}`);
  return (
    crud.failed + submit.failed === 0 && crud.p95 < LIMIT_MS.crud && submit.p95 < LIMIT_MS.submit
  );
}

// ---- Dựng và dọn ----

let api: ChildProcess | undefined;
async function cleanUp() {
  if (api && api.exitCode === null) {
    api.kill();
    await Promise.race([once(api, "exit"), sleep(5000)]);
  }
  // -v để bỏ luôn ổ dữ liệu tạm của container.
  await docker("rm", "-f", "-v", names.pg, names.redis).catch(() => undefined);
}
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => void cleanUp().finally(() => process.exit(130)));
}

async function retry(work: () => Promise<unknown>, tries = 60) {
  for (let i = 0; ; i++) {
    try {
      return await work();
    } catch (error) {
      if (i >= tries) throw error;
      await sleep(500);
    }
  }
}

try {
  await docker(
    ...[
      "run",
      "-d",
      "--rm",
      "--name",
      names.pg,
      "-p",
      "127.0.0.1::5432",
      "-e",
      `POSTGRES_PASSWORD=${password}`,
    ],
    ...["-e", "POSTGRES_USER=do_tai", "postgres:17-alpine", "-c", "max_wal_size=4GB"],
  );
  await docker(
    "run",
    "-d",
    "--rm",
    "--name",
    names.redis,
    "-p",
    "127.0.0.1::6379",
    "redis:7-alpine",
  );
  const url = `postgres://do_tai:${password}@127.0.0.1:${await portOf(names.pg, "5432/tcp")}/do_tai`;
  await retry(() => migrateDatabase(url));
  const from = Date.now();
  const { db, close } = connect(url);
  await seed(db);
  // Lúc nạp thì bỏ chờ đĩa cho nhanh, lúc đo thì bật lại như thật.
  await db.execute("alter system set fsync = off");
  await db.execute("select pg_reload_conf()");
  await fill(db, await hashPassword(password));
  await db.execute("alter system set fsync = on");
  await db.execute("select pg_reload_conf()");
  await db.execute("checkpoint");
  await close();
  console.log(
    `Nạp ${SIZE.students} học sinh, ${SIZE.submissions} bài nộp trong ${((Date.now() - from) / 1000).toFixed(0)} giây.`,
  );

  const port = 20_000 + Math.floor(Math.random() * 20_000);
  base = `http://127.0.0.1:${port}/api/v1`;
  api = spawn(process.execPath, [fileURLToPath(new URL("../main.ts", import.meta.url))], {
    stdio: ["ignore", "inherit", "inherit"],
    env: {
      ...{
        PATH: process.env.PATH,
        SystemRoot: process.env.SystemRoot,
        NODE_ENV: "production",
        LOG_LEVEL: "fatal",
      },
      ...{ API_PORT: String(port), WEB_ORIGIN: "https://do-tai.test", DATABASE_URL: url },
      REDIS_URL: `redis://127.0.0.1:${await portOf(names.redis, "6379/tcp")}`,
      ...{
        AUTH_TOKEN_SECRET: secret,
        SMTP_URL: "smtp://127.0.0.1:9",
        MAIL_FROM: "do-tai@do-tai.test",
      },
    },
  });
  await retry(async () => {
    if (!(await fetch(`${base}/health/ready`)).ok) throw new Error("API chưa sẵn sàng");
  });

  const { sign } = accessTokens(secret);
  const tokenOf = (kind: string, n: number) => {
    const userId = uuid(kind, n);
    return sign({ userId, sessionId: uuid("session", userId) });
  };
  let good = true;
  for (const people of LEVELS) {
    // Cứ 20 người thì có 1 giáo viên và 3 em đang thi, còn lại đang học.
    const users = await Promise.all(
      Array.from({ length: people }, async (_, i) => {
        if (i % 20 === 0) {
          const n = 1 + ((i / 20) % SIZE.classes);
          const token = await tokenOf("teacher", n);
          return () => teacherPages(n, token);
        }
        const inExam = i % 20 <= 3;
        const n = inExam ? 1 + (i % (EXAM_CLASSES * PER_CLASS)) : EXAM_CLASSES * PER_CLASS + 1 + i;
        const token = await tokenOf("user", n);
        return () => (inExam ? examPages(n, token) : studentPages(n, token));
      }),
    );
    const until = Date.now() + WARM_UP_MS + SECONDS * 1000;
    const all = users.map((pages) => visit(pages, until));
    await sleep(WARM_UP_MS);
    samples = [];
    await sleep(SECONDS * 1000);
    const measured = samples;
    await Promise.all(all);
    samples = measured;
    good = report(`${people} người cùng lúc`, SECONDS) && good;
  }

  // Cả lớp đăng nhập cùng một lúc ở đầu giờ, chung một IP. Argon2 cố ý chậm nên đo riêng.
  samples = [];
  const started = Date.now();
  await Promise.all(
    Array.from({ length: PER_CLASS }, (_, i) =>
      call("Đăng nhập", "POST", "/auth/login", "", { email: `hs${i + 1}@do-tai.test`, password }),
    ),
  );
  report(`${PER_CLASS} em bấm đăng nhập cùng lúc`, (Date.now() - started) / 1000);
  if (samples.some((s) => s.status !== 200)) good = false;

  console.log(
    `\n${good ? "Đạt" : "Chưa đạt"}: p95 dưới ${LIMIT_MS.crud} ms, nộp bài dưới ${LIMIT_MS.submit} ms, không lỗi.`,
  );
  if (!good) process.exitCode = 1;
} finally {
  await cleanUp();
}
