import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import {
  askResponseSchema,
  assistantSettingsResponseSchema,
  assistantStatusResponseSchema,
  type RoleCode,
  type SaveAssistantBody,
} from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { eq, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from "vitest";
import { isWordsOnly } from "../judge/error-notebook.ts";
import { startTestApi, type TestApi } from "../testing.ts";
import { openKey, sealKey } from "./key.ts";
import { AssistantFailure, openRouter } from "./openrouter.ts";
import { systemPrompt } from "./prompt.ts";

const { assistantSettings, attempts, auditLogs, problems, problemVersions } = schema;
const KEY = "khoa-gia-chi-dung-trong-test-9876";
const CONFIG: SaveAssistantBody = {
  enabled: true,
  model: "hang/nho",
  dailyLimit: 3,
  totalDailyLimit: 100,
  instructions: "Nhắc các em uống nước.",
};
interface Person {
  id: string;
  token: string;
}
let api: TestApi;
let boss: Person;
let n = 0;

async function signUp(displayName: string, role?: RoleCode): Promise<Person> {
  const { body } = await api.call("POST /auth/register", {
    body: {
      email: `bot${++n}@example.test`,
      password: "mat-khau-thu-1",
      displayName,
      educationLevel: "thcs",
    },
  });
  const { accessToken, user } = body.data;
  if (role) {
    const [row] = await api.db.select().from(schema.roles).where(eq(schema.roles.code, role));
    await api.db.insert(schema.userRoles).values({ userId: user.id, roleId: row?.id ?? "" });
  }
  return { id: user.id, token: accessToken };
}
const as = (who: Person, route: string, body?: unknown) =>
  api.call(route, { token: who.token, body });
const ask = (who: Person, content = "Vòng lặp là gì?", problem?: string) =>
  as(who, "POST /assistant/messages", { messages: [{ role: "user", content }], problem });
const status = async (who: Person) =>
  assistantStatusResponseSchema.parse((await as(who, "GET /assistant")).body).data;
const save = (change: Partial<SaveAssistantBody> = {}) =>
  as(boss, "PUT /admin/assistant", { ...CONFIG, ...change });

beforeAll(async () => {
  api = await startTestApi();
  boss = await signUp("Quản Trị", "admin");
});
afterAll(() => api.stop());
beforeEach(() => {
  api.counts.clear();
  api.assistant.asked.length = 0;
  api.assistant.fail = null;
});

test("cấu hình: chỉ quản trị viên, khoá được mã hoá và không bao giờ trả về", async () => {
  const an = await signUp("An");
  const teacher = await signUp("Cô Hà", "teacher");
  for (const route of ["GET /admin/assistant", "GET /admin/assistant/models"]) {
    expect((await as(an, route)).status).toBe(403);
    expect((await as(teacher, route)).status).toBe(403);
  }
  expect((await as(an, "PUT /admin/assistant", CONFIG)).status).toBe(403);
  expect(await status(an)).toMatchObject({ ready: false });
  expect((await ask(an)).body.error.code).toBe("ASSISTANT_OFF");

  const noKey = await save();
  expect(noKey.status).toBe(422);
  expect(noKey.body.error.details[0].path).toBe("apiKey");

  const saved = await save({ apiKey: KEY });
  const { data } = assistantSettingsResponseSchema.parse(saved.body);
  expect(data).toMatchObject({ enabled: true, key: { state: "ok", lastFour: "9876" } });
  const again = await as(boss, "GET /admin/assistant");
  expect(JSON.stringify([saved.body, again.body])).not.toContain(KEY);
  const [row] = await api.db.select().from(assistantSettings);
  expect(row?.apiKeySealed).toBeTruthy();
  expect(JSON.stringify(row)).not.toContain(KEY);
  const logs = await api.db.select().from(auditLogs).where(eq(auditLogs.action, "assistant.save"));
  expect(logs).toHaveLength(1);
  expect(JSON.stringify(logs)).not.toContain(KEY);

  // Lưu mà bỏ trống khoá thì khoá cũ còn nguyên.
  await save({ model: "hang/khac" });
  await ask(an);
  expect(api.assistant.asked[0]).toMatchObject({ apiKey: KEY, model: "hang/khac" });
});

test("model chạy theo lô được đổi về bản trả lời ngay, kể cả khi đã lưu từ trước", async () => {
  const saved = await save({ apiKey: KEY, model: "hang/nho:batch" });
  expect(saved.body.data.model).toBe("hang/nho");
  await api.db.update(assistantSettings).set({ model: "hang/cu:batch" });
  await ask(await signUp("An"));
  expect(api.assistant.asked[0]?.model).toBe("hang/cu");
});

test("hỏi bot: đọc đúng đề, không gửi thông tin người hỏi, không lưu nội dung", async () => {
  await save({ apiKey: KEY });
  const an = await signUp("Nguyễn Tên Thật");
  const statement = {
    story: "Tính tổng hai số bí ẩn.",
    inputFormat: "Hai số",
    outputFormat: "Một số",
    constraints: "",
    samples: [{ input: "1 2", output: "3", note: "" }],
  };
  const content = {
    title: "Tổng hai số",
    difficulty: "basic",
    languages: ["python3"],
    timeLimitMs: 1000,
    memoryLimitMb: 256,
    allowCustomRun: true,
    statementJson: statement,
    testGroupsJson: [{ name: "Ẩn", points: 100, tests: [{ input: "BI-MAT", output: "X" }] }],
  };
  const [problem] = await api.db
    .insert(problems)
    .values({ slug: "tong-bot", createdBy: boss.id, ...content })
    .returning();
  const [version] = await api.db
    .insert(problemVersions)
    .values({
      ...content,
      problemId: problem?.id ?? "",
      version: 1,
      searchText: "",
      publishedBy: boss.id,
    })
    .returning();

  await ask(an, "Bài này làm sao?", "tong-bot");
  expect(api.assistant.asked[0]?.system).not.toContain("bí ẩn");
  await api.db
    .update(problems)
    .set({ publishedVersionId: version?.id })
    .where(eq(problems.slug, "tong-bot"));
  const { body } = await ask(an, "Bài này làm sao?", "tong-bot");
  expect(askResponseSchema.parse(body).data).toEqual({ reply: "Câu trả lời", remaining: 1 });
  const sent = api.assistant.asked[1];
  expect(sent?.system).toContain("bí ẩn");
  expect(sent?.system).toContain("uống nước");
  const everything = JSON.stringify(sent);
  for (const secret of ["BI-MAT", "Tên Thật", an.id, "@example.test"]) {
    expect(everything).not.toContain(secret);
  }
  const { data } = await as(boss, "GET /admin/assistant").then((r) =>
    assistantSettingsResponseSchema.parse(r.body),
  );
  expect(data.usage.today.costUsd).toBeGreaterThan(0);
  const mine = await as(an, "GET /me/data");
  expect(mine.body.data.assistantQuestions).toMatchObject([{ questions: 2 }]);
  expect(JSON.stringify(mine.body)).not.toContain("Bài này làm sao");
});

test("hạn mức: bấm nhiều lần cùng lúc cũng không vượt, lỗi thì trả lại lượt", async () => {
  await save({ apiKey: KEY });
  const an = await signUp("An");
  api.assistant.fail = "credit";
  const failed = await ask(an);
  expect(failed.body.error.code).toBe("ASSISTANT_OFF");
  // Học sinh không cần biết chuyện tiền nong của trang.
  expect(failed.body.error.message).not.toMatch(/tiền/);
  expect(await status(an)).toEqual({ ready: true, dailyLimit: 3, remaining: 3 });
  const told = await ask(boss);
  expect(told.body.error.code).toBe("ASSISTANT_FAILED");
  expect(told.body.error.message).toMatch(/hết tiền/);
  api.assistant.fail = null;

  const replies = await Promise.all(Array.from({ length: 5 }, () => ask(an)));
  expect(replies.map((r) => r.status).sort()).toEqual([200, 200, 200, 429, 429]);
  expect(await status(an)).toMatchObject({ remaining: 0 });
  await api.db.execute(sql`update assistant_usage set day = day - 1 where user_id = ${an.id}`);
  api.counts.clear();
  expect(await status(an)).toMatchObject({ remaining: 3 });

  await save({ totalDailyLimit: 1 });
  const binh = await signUp("Bình");
  expect((await ask(binh)).body.error.code).toBe("ASSISTANT_LIMIT");
});

test("đang làm bài có tính giờ thì không hỏi được, nộp xong hỏi lại được", async () => {
  await save({ apiKey: KEY });
  const an = await signUp("An");
  // Chỉ cần dòng lượt làm, không cần dựng cả lớp và kỳ thi.
  await api.db.transaction(async (tx) => {
    await tx.execute(sql`set local session_replication_role = replica`);
    await tx.insert(attempts).values({
      userId: an.id,
      examId: crypto.randomUUID(),
      questionsJson: [],
      startedAt: new Date(),
      deadlineAt: new Date(Date.now() + 60_000),
    });
  });
  expect((await ask(an)).body.error.code).toBe("IN_EXAM");
  expect(api.assistant.asked).toHaveLength(0);
  await api.db
    .update(attempts)
    .set({ status: "SUBMITTED", submittedAt: new Date(), questionScore: 0 })
    .where(eq(attempts.userId, an.id));
  expect((await ask(an)).status).toBe(200);
});

test("hỏi thử báo rõ lý do cho quản trị viên, xoá khoá thì bot tắt", async () => {
  await save({ apiKey: KEY, enabled: false });
  expect((await as(boss, "POST /admin/assistant/test")).body.data.reply).toBe("Câu trả lời");
  api.assistant.fail = "key";
  const failed = await as(boss, "POST /admin/assistant/test");
  expect(failed.status).toBe(502);
  expect(failed.body.error.message).toMatch(/không nhận khoá/);
  const models = await as(boss, "GET /admin/assistant/models");
  expect(models.body.data[0].id).toBe("hang/nho");

  await save({ enabled: true });
  const { body } = await as(boss, "DELETE /admin/assistant/key");
  expect(body.data).toMatchObject({ enabled: false, key: { state: "missing", lastFour: null } });
  expect((await as(boss, "POST /admin/assistant/test")).body.error.code).toBe("ASSISTANT_NO_KEY");
});

test("khoá: đổi secret hoặc sửa một chữ thì không mở được", () => {
  const sealed = sealKey("bi-mat-1", KEY);
  expect(sealKey("bi-mat-1", KEY)).not.toBe(sealed);
  expect(openKey("bi-mat-1", sealed)).toBe(KEY);
  expect(openKey("bi-mat-2", sealed)).toBeNull();
  expect(openKey("bi-mat-1", `${sealed.slice(0, 60)}AAAA`)).toBeNull();
  expect(systemPrompt("", null)).not.toContain("Lời dặn thêm");
});

// ---- Gọi OpenRouter, thử với một máy chủ giả trên máy này ----

let reply: { status: number; body: unknown } = { status: 200, body: {} };
let got: { auth: string | undefined; body: string } = { auth: undefined, body: "" };
const server = createServer((req, res) => {
  let body = "";
  req.on("data", (chunk: Buffer) => (body += chunk.toString()));
  req.on("end", () => {
    got = { auth: req.headers.authorization, body };
    res.writeHead(reply.status, { "content-type": "application/json" });
    res.end(JSON.stringify(reply.body));
  });
});
beforeAll(() => new Promise<void>((done) => server.listen(0, "127.0.0.1", done)));
afterAll(() => new Promise((done) => server.close(done)));
afterEach(() => (reply = { status: 200, body: {} }));

test("OpenRouter: gửi đúng khung, đọc câu trả lời, tiền và các kiểu lỗi", async () => {
  const client = openRouter(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
  const input = {
    apiKey: KEY,
    model: "hang/nho",
    system: "Lời dặn",
    messages: [{ role: "user" as const, content: "Chào" }],
  };
  reply.body = {
    choices: [{ message: { content: " Chào em " } }],
    usage: { total_tokens: 30, cost: 0.000012 },
  };
  expect(await client.ask(input)).toEqual({ text: "Chào em", tokens: 30, costMicros: 12 });
  expect(got.auth).toBe(`Bearer ${KEY}`);
  expect(JSON.parse(got.body)).toMatchObject({
    model: "hang/nho",
    messages: [{ role: "system" }, { role: "user", content: "Chào" }],
    provider: { data_collection: "deny" },
  });

  const kind = async (status: number, body: unknown) => {
    reply = { status, body };
    const error = await client.ask(input).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AssistantFailure);
    return (error as AssistantFailure).kind;
  };
  expect(await kind(401, {})).toBe("key");
  expect(await kind(402, {})).toBe("credit");
  expect(await kind(503, {})).toBe("provider");
  expect(await kind(200, { error: { code: 429, message: "chậm lại" } })).toBe("busy");
  expect(await kind(200, { choices: [{ error: { code: 502 } }] })).toBe("down");
  expect(await kind(200, { choices: [{ message: { content: "" } }] })).toBe("down");

  reply = {
    status: 200,
    body: {
      data: [
        { id: "hang/nho", name: "Nhỏ", pricing: { prompt: "0.0000001", completion: "0.0000005" } },
        { id: "hang/nho:batch", name: "Lô", pricing: { prompt: "0", completion: "0" } },
        { id: "hang/tu-chon", name: "Tự chọn", pricing: { prompt: "-1", completion: "-1" } },
      ],
    },
  };
  const models = await client.models();
  expect(models).toHaveLength(1);
  expect(models[0]?.inputPrice).toBeCloseTo(0.1);
});

test("gợi ý theo bài nộp của mình và sổ tay nhóm lỗi luyện tập", async () => {
  await save({ apiKey: KEY });
  const student = await signUp("An");
  const stranger = await signUp("Bình");
  const content = {
    title: "Bài luyện cho sổ tay",
    difficulty: "basic",
    languages: ["python3"],
    timeLimitMs: 1000,
    memoryLimitMb: 256,
    statementJson: {
      story: "Tính tổng.",
      inputFormat: "",
      outputFormat: "",
      constraints: "",
      samples: [],
    },
    testGroupsJson: [
      { name: "Ẩn", points: 100, tests: [{ input: "TEST_AN_KHONG_GUI", output: "99" }] },
    ],
    allowCustomRun: true,
    topics: ["basics"],
  };
  const [problem] = await api.db
    .insert(problems)
    .values({
      ...content,
      slug: "bai-luyen-so-tay",
      createdBy: boss.id,
    })
    .returning();
  if (!problem) throw new Error("Thiếu bài mẫu");
  const [version] = await api.db
    .insert(problemVersions)
    .values({
      ...content,
      problemId: problem.id,
      version: 1,
      searchText: "",
      publishedBy: boss.id,
    })
    .returning();
  if (!version) throw new Error("Thiếu bản đề mẫu");
  await api.db
    .update(problems)
    .set({ publishedVersionId: version.id })
    .where(eq(problems.id, problem.id));
  const before = Date.now() - 60_000;
  const [old, recent, accepted] = await api.db
    .insert(schema.submissions)
    .values(
      ["WRONG_ANSWER", "WRONG_ANSWER", "ACCEPTED"].map((verdict, index) => ({
        problemId: problem.id,
        problemVersionId: version.id,
        userId: student.id,
        clientRequestId: crypto.randomUUID(),
        languageCode: "python3",
        status: "FINAL",
        verdict,
        score: verdict === "ACCEPTED" ? 100 : 0,
        sourceCode: "print(7)",
        submittedAt: new Date(before + 1000 * index),
      })),
    )
    .returning();
  if (!old || !recent || !accepted) throw new Error("Thiếu bài nộp mẫu");

  const hint = "POST /assistant/submissions/" + recent.id + "/hint";
  expect((await as(stranger, hint, { step: 1 })).status).toBe(404);
  expect((await as(student, hint, { step: 4 })).status).toBe(422);
  expect(
    (await as(student, "POST /assistant/submissions/" + accepted.id + "/hint", { step: 1 })).status,
  ).toBe(404);
  expect((await as(student, "GET /submissions/" + recent.id)).body.data.canGetHints).toBe(true);
  expect((await as(student, hint, { step: 2 })).status).toBe(422);
  for (const step of [1, 2, 3]) {
    api.assistant.reply = "Gợi ý số " + step;
    const response = await as(student, hint, { step });
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ source: "ai", remaining: 3 - step });
    const asked = api.assistant.asked.at(-1);
    expect(asked?.messages[0]?.content).toContain("bước " + step + "/3");
    expect(asked?.messages[0]?.content).toContain("print(7)");
    expect(JSON.stringify(asked)).not.toContain("TEST_AN_KHONG_GUI");
    if (step > 1) expect(asked?.messages[0]?.content).toContain("Gợi ý số " + (step - 1));
  }
  // Mở lại thì nhận đúng câu cũ, không hỏi AI thêm lần nào.
  expect((await as(student, hint, { step: 1 })).body.data).toEqual({
    text: "Gợi ý số 1",
    source: "ai",
    remaining: null,
  });
  expect((await as(student, "GET /submissions/" + recent.id)).body.data.hints).toHaveLength(3);
  // Hết lượt trong ngày thì dùng hướng dẫn soạn sẵn.
  const oldHint = "POST /assistant/submissions/" + old.id + "/hint";
  expect((await as(student, oldHint, { step: 1 })).body.data).toMatchObject({
    source: "guide",
    remaining: 0,
  });
  expect(api.assistant.asked).toHaveLength(3);

  const notebook = await as(student, "GET /me/error-notebook");
  expect(notebook.status).toBe(200);
  expect(notebook.body.data).toMatchObject([
    {
      submissionId: recent.id,
      occurrences: 2,
      verdict: "WRONG_ANSWER",
      topics: ["basics"],
      solvedAfter: true,
      problemOpen: true,
    },
  ]);
  expect((await as(stranger, "GET /me/error-notebook")).body.data).toEqual([]);

  await api.db.transaction(async (tx) => {
    await tx.execute(sql`set local session_replication_role = replica`);
    await tx.insert(attempts).values({
      userId: student.id,
      examId: crypto.randomUUID(),
      questionsJson: [],
      startedAt: new Date(),
      deadlineAt: new Date(Date.now() + 60_000),
    });
  });
  expect((await as(student, hint, { step: 1 })).body.error.code).toBe("IN_EXAM");
});

test("gợi ý của AI có cả đoạn code thì không đưa cho học sinh", () => {
  for (const fine of [
    "So sánh phép toán trong dòng in với yêu cầu của đề.",
    "`print(a - b)` đang làm phép trừ, đề yêu cầu phép gì?",
    "- Thử n = 1 rồi n = 100.\n- Vòng `for` của em dừng ở đâu?",
  ]) {
    expect([fine, isWordsOnly(fine)]).toEqual([fine, true]);
  }
  for (const code of [
    "",
    "Em sửa thành:\n```\nprint(a + b)\n```",
    "Em sửa thành:\na, b = map(int, input().split())\nprint(a + b)",
    "Em thử:\nfor i in range(n):  # chạy hết dãy\n    s += i",
    "Em viết int a, b; cin >> a >> b; cout << a + b; là xong.",
    "Em thử:\n    cout << a + b;  // in tổng",
  ]) {
    expect([code, isWordsOnly(code)]).toEqual([code, false]);
  }
});
