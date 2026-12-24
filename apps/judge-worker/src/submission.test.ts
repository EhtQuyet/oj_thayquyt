import { type Checker, type TestGroup, XP } from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { createTestDatabase } from "@thayquyt/db/testing";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test } from "vitest";
import { sameOutput } from "./compare.ts";
import { EngineUnavailable, type ExecutionRequest, type ExecutionResult } from "./engine.ts";
import { failSubmission, JudgeFault, processSubmission } from "./process-submission.ts";
import { findWaiting, submissionStore } from "./submission-store.ts";

const { problems, problemVersions, submissions, submissionTestResults, users } = schema;
let db: Database;
let close: () => Promise<void>;
let userId: string;
let versionId: string;
let problemId: string;

const groups: TestGroup[] = [
  {
    name: "Số nhỏ",
    points: 40,
    tests: [
      { input: "1 1", output: "2\n" },
      { input: "2 2", output: "4\n" },
    ],
  },
  { name: "Số lớn", points: 60, tests: [{ input: "9 9", output: "18\n" }] },
];

beforeAll(async () => {
  ({ db, close } = await createTestDatabase());
  const [user] = await db
    .insert(users)
    .values({ email: "hs@example.test", passwordHash: "x", displayName: "Thử" })
    .returning();
  userId = user?.id ?? "";
  const content = {
    title: "Tổng",
    difficulty: "basic",
    languages: ["python3"],
    timeLimitMs: 1000,
    memoryLimitMb: 128,
    allowCustomRun: true,
    statementJson: {},
    testGroupsJson: groups,
  };
  const [problem] = await db
    .insert(problems)
    .values({ ...content, slug: "tong", createdBy: userId })
    .returning();
  problemId = problem?.id ?? "";
  const [version] = await db
    .insert(problemVersions)
    .values({ ...content, problemId, version: 1, searchText: "tong", publishedBy: userId })
    .returning();
  versionId = version?.id ?? "";
});
afterAll(() => close());

async function submit(examAttemptId?: string) {
  const [row] = await db
    .insert(submissions)
    .values({
      problemId,
      problemVersionId: versionId,
      userId,
      examAttemptId,
      clientRequestId: crypto.randomUUID(),
      languageCode: "python3",
      sourceCode: "print(sum(map(int, input().split())))",
    })
    .returning();
  return row?.id ?? "";
}
const read = async (id: string) =>
  (await db.select().from(submissions).where(eq(submissions.id, id)))[0];

const result = (change: Partial<ExecutionResult> = {}): ExecutionResult => ({
  execution: "OK",
  judge0StatusId: 3,
  statusName: "Accepted",
  stdout: "",
  stderr: "",
  compileOutput: null,
  timeMs: 10,
  memoryKb: 3000,
  ...change,
});
const sum = (stdin: string) => stdin.split(" ").reduce((total, n) => total + Number(n), 0);

/** Máy chấm giả: `reply` chọn câu trả lời theo dữ liệu vào, mặc định là tính đúng. */
function judgeWith(reply: Record<string, () => ExecutionResult> = {}) {
  const seen: ExecutionRequest[] = [];
  const store = submissionStore(db);
  const execute = async (request: ExecutionRequest) => {
    seen.push(request);
    return reply[request.stdin]?.() ?? result({ stdout: `${sum(request.stdin)}` });
  };
  return {
    seen,
    store,
    run: (id: string) => processSubmission(id, { store, engine: { execute } }),
  };
}

test("đúng hết thì được 100 điểm; job lặp không chạy lại; đáp án không gửi sang máy chấm", async () => {
  const id = await submit();
  const { run, seen } = judgeWith({ "9 9": () => result({ stdout: "18", timeMs: 70 }) });
  await run(id);
  await run(id);
  expect(seen).toHaveLength(3);
  expect(Object.keys(seen[0] ?? {}).sort()).toEqual([
    "languageCode",
    "memoryLimitMb",
    "sourceCode",
    "stdin",
    "timeLimitMs",
  ]);
  expect(await read(id)).toMatchObject({
    status: "FINAL",
    verdict: "ACCEPTED",
    score: 100,
    executionTimeMs: 70,
  });
});

test("hỏng một nhóm chỉ mất điểm nhóm đó, và nhóm dừng ở test hỏng đầu tiên", async () => {
  const id = await submit();
  const { run, seen } = judgeWith({ "1 1": () => result({ stdout: "3" }) });
  await run(id);
  expect(seen.map((r) => r.stdin)).toEqual(["1 1", "9 9"]);
  expect(await read(id)).toMatchObject({
    verdict: "WRONG_ANSWER",
    score: 60,
    groupResultsJson: [
      { name: "Số nhỏ", points: 40, earned: 0, verdict: "WRONG_ANSWER" },
      { name: "Số lớn", points: 60, earned: 60, verdict: "ACCEPTED" },
    ],
  });
});

test("lỗi dịch dừng ngay và giữ thông báo, kể cả khi có ký tự NUL", async () => {
  const id = await submit();
  const broken = () => result({ execution: "COMPILATION_ERROR", compileOutput: "thiếu ;\0" });
  const { run, seen } = judgeWith({ "1 1": broken });
  await run(id);
  expect(seen).toHaveLength(1);
  expect(await read(id)).toMatchObject({
    verdict: "COMPILATION_ERROR",
    score: 0,
    compileOutput: "thiếu ;",
  });
});

test("máy chấm nghỉ giữa chừng: bài không mất, lần sau chỉ chấm phần còn thiếu", async () => {
  const id = await submit();
  const down = judgeWith({
    "2 2": () => {
      throw new EngineUnavailable("nghỉ");
    },
  });
  await expect(down.run(id)).rejects.toThrow("nghỉ");
  await down.store.requeue(id);
  expect(await read(id)).toMatchObject({ status: "QUEUED", verdict: null });

  const up = judgeWith();
  await up.run(id);
  expect(up.seen.map((r) => r.stdin)).toEqual(["2 2", "9 9"]);
  expect((await read(id))?.score).toBe(100);
});

test("máy chấm báo hỏng thì thử lại chứ không tính là sai, hết lượt mới là SYSTEM_ERROR", async () => {
  const id = await submit();
  const { run, store } = judgeWith({ "1 1": () => result({ execution: "SYSTEM_ERROR" }) });
  await expect(run(id)).rejects.toBeInstanceOf(JudgeFault);
  const saved = eq(submissionTestResults.submissionId, id);
  expect(await db.$count(submissionTestResults, saved)).toBe(0);
  await failSubmission(id, store);
  expect(await read(id)).toMatchObject({ verdict: "SYSTEM_ERROR", score: 0 });
  // Kết quả đã chốt không bị ghi đè.
  await judgeWith().run(id);
  expect((await read(id))?.verdict).toBe("SYSTEM_ERROR");
});

test("giải được bài thì được XP đúng một lần; bài thi và bài sai thì không", async () => {
  const { attempts, classrooms, exams, xpTransactions } = schema;
  await db.delete(xpTransactions);
  const entries = () => db.select().from(xpTransactions);
  const wrong = await submit();
  await judgeWith({ "1 1": () => result({ stdout: "3" }) }).run(wrong);
  expect(await entries()).toEqual([]);

  const owner = { createdBy: userId };
  const [room] = await db
    .insert(classrooms)
    .values({ name: "9A", teacherId: userId, joinCode: "ABC234" })
    .returning();
  const [exam] = await db
    .insert(exams)
    .values({ ...owner, classroomId: room?.id ?? "", title: "Thi" })
    .returning();
  const [attempt] = await db
    .insert(attempts)
    .values({ userId, examId: exam?.id, questionsJson: [], startedAt: new Date() })
    .returning();
  const inExam = await submit(attempt?.id);
  await judgeWith().run(inExam);
  expect((await read(inExam))?.verdict).toBe("ACCEPTED");
  expect(await entries()).toEqual([]);

  const [first, second] = [await submit(), await submit()];
  await Promise.all([judgeWith().run(first), judgeWith().run(second)]);
  expect(await entries()).toMatchObject([
    {
      userId,
      sourceType: "problem",
      sourceId: problemId,
      points: XP.problem.basic,
      reason: "Tổng",
      difficulty: "basic",
    },
  ]);
});

test("bài đứng yên lâu mà chưa xong thì được nhặt lại, bài đã xong thì không", async () => {
  const [waiting, done] = [await submit(), await submit()];
  await judgeWith().run(done);
  const found = await findWaiting(db, -1000);
  expect(found).toContain(waiting);
  expect(found).not.toContain(done);
  expect(await findWaiting(db, 60_000)).toEqual([]);
});

test.each([
  ["18\n", "18", true],
  ["1 \n2\r\n\n", "1\n2", true],
  ["1 2", "1  2", false],
  ["1\n2", "1\n\n2", false],
  [" 1", "1", false],
  ["1.0", "1", false],
])("so đáp án %j với %j là %s", (expected, actual, same) => {
  expect(sameOutput(expected, actual)).toBe(same);
});

test.each<[Checker["mode"], string, string, boolean]>([
  ["nocase", "YES\nNo", "yes\nNO\n", true],
  ["nocase", "YES", "Y E S", false],
  ["real", "3.14159", "3.1416", true],
  ["real", "3.14159", "3.15", false],
  ["real", "2", "2.000", true],
  ["real", "1e3 0.5", "1000\n.5", true],
  ["real", "1000000.5", "1000100.5", true],
  ["real", "0", "-0.001", true],
  ["real", "0", "0.0011", false],
  ["real", "1000000007", "1000000008", false],
  ["real", "007", "7", true],
  ["real", "1.5", "nan", false],
  ["real", "1.5", "0x1", false],
  ["real", "1.5 m", "1.5 cm", false],
  ["real", "1.5", "1.5 1.5", false],
  ["lines", "1 2\n3 4\n", "3  4\n\n1 2", true],
  ["lines", "1 2\n3 4", "2 1\n3 4", false],
  ["lines", "a\na\nb", "a\nb\nb", false],
  ["words", "1 2 3", "3\n1 2", true],
  ["words", "1 2 3", "1 2 2", false],
])("cách so %s: %j với %j là %s", (mode, expected, actual, expectation) => {
  expect(sameOutput(expected, actual, { mode, digits: 3 })).toBe(expectation);
});

test("chuỗi rất dài không làm chậm cách so số thực", () => {
  const long = `${"1".repeat(1_000_000)}x`;
  const start = performance.now();
  expect(sameOutput("1.5", long, { mode: "real", digits: 6 })).toBe(false);
  expect(performance.now() - start).toBeLessThan(500);
});

test("bài nộp được so theo cách ghi trong phiên bản của đề", async () => {
  const use = (checkerJson: Checker) =>
    db.update(problemVersions).set({ checkerJson }).where(eq(problemVersions.id, versionId));
  await use({ mode: "real", digits: 2 });
  const id = await submit();
  await judgeWith({ "9 9": () => result({ stdout: "18.001" }) }).run(id);
  expect(await read(id)).toMatchObject({ verdict: "ACCEPTED", score: 100 });
  await use({ mode: "exact", digits: 6 });
  const strict = await submit();
  await judgeWith({ "9 9": () => result({ stdout: "18.001" }) }).run(strict);
  expect(await read(strict)).toMatchObject({ verdict: "WRONG_ANSWER", score: 40 });
});
