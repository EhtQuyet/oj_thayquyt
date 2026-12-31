import {
  type BankItem,
  bankResponseSchema,
  drawResponseSchema,
  publicQuestion,
  questionSchema,
  type RoleCode,
} from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { readTags, tagPrompt } from "./assistant/tags.ts";
import { fillRows } from "./classes/bank.ts";
import { startTestApi, type TestApi } from "./testing.ts";

type Who = { token: string; id: string };
let api: TestApi;
let teacher: Who;
let other: Who;
let editor: Who;
let admin: Who;
let student: Who;
let n = 0;

async function signUp(role?: RoleCode): Promise<Who> {
  const reply = await api.call("POST /auth/register", {
    body: {
      email: `kho${++n}@example.test`,
      password: "mat-khau-thu-1",
      displayName: `Người ${n}`,
      educationLevel: "thcs",
    },
  });
  const { accessToken: token, user } = reply.body.data;
  if (role) {
    const [row] = await api.db.select().from(schema.roles).where(eq(schema.roles.code, role));
    await api.db.insert(schema.userRoles).values({ userId: user.id, roleId: row?.id ?? "" });
  }
  return { token, id: user.id };
}
beforeAll(async () => {
  api = await startTestApi();
  teacher = await signUp("teacher");
  other = await signUp("teacher");
  editor = await signUp("content_editor");
  admin = await signUp("admin");
  student = await signUp();
});
afterAll(() => api.stop());
beforeEach(() => api.counts.clear());

const send = (who: Who, route: string, body?: unknown) =>
  api.call(route, { token: who.token, body });
async function done(who: Who, route: string, body?: unknown) {
  const reply = await send(who, route, body);
  expect([route, reply.status < 300, reply.status >= 400 ? reply.body : null]).toEqual([
    route,
    true,
    null,
  ]);
  return reply.body.data;
}
const question = (prompt: string, tag: { topic?: string; level?: string | null } = {}) => ({
  id: crypto.randomUUID() as string,
  type: "single",
  prompt,
  code: "",
  options: [
    { id: "a", text: "5", correct: true },
    { id: "b", text: "6", correct: false },
  ],
  accepted: [],
  explanation: "",
  points: 1,
  ...tag,
});
async function quizOf(who: Who, title: string, questions: unknown[], grade = 7) {
  const { id } = await done(who, "POST /teacher/quizzes", { title, subject: "math", grade });
  return done(who, `PUT /teacher/quizzes/${id}`, {
    title,
    subject: "math",
    grade,
    durationMinutes: null,
    reveal: "submit",
    questions,
  });
}
const bank = async (who: Who, query = "") => {
  const reply = await send(who, `GET /teacher/questions?subject=math${query}`);
  expect(reply.status).toBe(200);
  return bankResponseSchema.parse(reply.body);
};
const prompts = ({ data }: Awaited<ReturnType<typeof bank>>) =>
  data.items.map((i) => i.question.prompt).sort();

test("tìm câu trong mọi bộ dùng được, mỗi câu một lần, không thấy bộ riêng của người khác", async () => {
  const tong = question("Tổng hai số", { topic: "Phân số", level: "recall" });
  const hieu = question("Hiệu hai số", { topic: "phân  số", level: "apply" });
  const cu = question("Câu soạn từ trước");
  const quiz = await quizOf(teacher, "Đề của tôi", [tong, hieu, cu]);
  await done(teacher, `POST /teacher/quizzes/${quiz.id}/copy`);
  await quizOf(teacher, "Soạn lại", [{ ...tong, id: crypto.randomUUID() }], 8);
  const secret = await quizOf(other, "Riêng của người khác", [question("Câu bí mật")]);

  const all = await bank(teacher);
  expect(prompts(all)).toEqual(["Câu soạn từ trước", "Hiệu hai số", "Tổng hai số"]);
  expect(all.data.topics).toEqual([
    { topic: "Phân số", recall: 1, understand: 0, apply: 1, unknown: 0 },
  ]);
  expect(all.data.untagged).toBe(1);
  expect(prompts(await bank(teacher, "&q=tong%20hai"))).toEqual(["Tổng hai số"]);
  expect(prompts(await bank(teacher, "&level=apply"))).toEqual(["Hiệu hai số"]);
  expect(prompts(await bank(teacher, "&untagged=1"))).toEqual(["Câu soạn từ trước"]);
  expect((await bank(teacher, `&topic=${encodeURIComponent("PHÂN SỐ")}`)).meta.total).toBe(2);
  expect(prompts(await bank(editor))).toEqual([]);
  expect((await send(student, "GET /teacher/questions?subject=math")).status).toBe(403);

  // Mở cho cả trang rồi thì giáo viên khác lấy dùng được, nhưng không sửa được.
  const share = `POST /teacher/quizzes/${secret.id}/share`;
  await done(other, share, { action: "open" });
  expect((await bank(teacher)).meta.total).toBe(3);
  await done(editor, share, { action: "open" });
  const shown = (await bank(teacher)).data.items.find((i) => i.question.prompt === "Câu bí mật");
  expect(shown).toMatchObject({ editable: false, open: true });
  expect(prompts(await bank(teacher, "&mine=1"))).not.toContain("Câu bí mật");
  const tags = [{ id: shown?.question.id, topic: "Của tôi", level: null }];
  expect((await send(teacher, "PUT /teacher/questions/tags", { tags })).status).toBe(404);
});

test("gắn chủ đề: ghi vào mọi bản sao, bộ đang mở không phải duyệt lại, học sinh không thấy", async () => {
  const q = question("Gắn nhãn cho tôi");
  const quiz = await quizOf(teacher, "Gắn nhãn", [q]);
  const copy = await done(teacher, `POST /teacher/quizzes/${quiz.id}/copy`);
  await done(teacher, `POST /teacher/quizzes/${quiz.id}/share`, { action: "open" });
  await done(editor, `POST /teacher/quizzes/${quiz.id}/share`, { action: "open" });
  await done(teacher, "PUT /teacher/questions/tags", {
    tags: [{ id: q.id, topic: " Số  học ", level: "understand" }],
  });
  for (const id of [quiz.id, copy.id]) {
    const { questions } = await done(teacher, `GET /teacher/quizzes/${id}`);
    expect(questions[0]).toMatchObject({ topic: "Số học", level: "understand" });
  }
  expect((await done(teacher, `GET /teacher/quizzes/${quiz.id}`)).share).toBe("open");
  const { id } = await done(student, `POST /practice/${quiz.id}/attempts`);
  const attempt = await done(student, `GET /attempts/${id}`);
  expect(JSON.stringify(attempt)).not.toContain("Số học");
  expect(JSON.stringify(attempt)).not.toContain("understand");
});

test("bốc đề theo ma trận rồi gom thành bộ mới", async () => {
  const pick = (topic: string, level: string, count: number) =>
    Array.from({ length: count }, (_, i) => question(`${topic} ${level} ${i}`, { topic, level }));
  await quizOf(
    teacher,
    "Nguồn",
    [...pick("Tam giác", "recall", 3), ...pick("Tam giác", "apply", 2)],
    9,
  );
  const row = { topic: "Tam giác", level: "recall", type: null, count: 2 };
  const ask = {
    subject: "math",
    grade: 9,
    mine: true,
    unseen: false,
    rows: [row, { ...row, level: "apply", count: 3 }],
    taken: [] as string[],
  };
  const reply = await send(teacher, "POST /teacher/questions/draw", ask);
  const { data } = drawResponseSchema.parse(reply.body);
  expect(data.missing).toEqual([0, 1]);
  expect(data.items.map((i) => i.question.level)).toEqual(["recall", "recall", "apply", "apply"]);
  const ids = data.items.map((i) => i.question.id);
  // Các câu đã có trong đề thì không bốc lại.
  const more = await done(teacher, "POST /teacher/questions/draw", {
    ...ask,
    rows: [{ ...row, count: 3 }],
    taken: ids,
  });
  expect(more).toMatchObject({ missing: [2] });
  const many = { ...ask, rows: [{ ...row, count: 60 }], taken: ids };
  expect((await send(teacher, "POST /teacher/questions/draw", many)).status).toBe(422);

  const body = { title: "Kiểm tra 15 phút", subject: "math", grade: 9, questionIds: ids };
  const made = await done(teacher, "POST /teacher/questions/quiz", body);
  expect(made).toMatchObject({ title: "Kiểm tra 15 phút", share: "private", own: true });
  expect(made.questions.map((q: { id: string }) => q.id)).toEqual(ids);
  // Người khác không lấy được câu trong bộ riêng.
  expect((await send(other, "POST /teacher/questions/quiz", body)).status).toBe(422);
  expect((await send(student, "POST /teacher/questions/quiz", body)).status).toBe(403);
});

const item = (prompt: string, tag: { topic?: string; level?: string }): BankItem => ({
  question: questionSchema.parse(question(prompt, tag)),
  quiz: { id: crypto.randomUUID(), title: "" },
  grade: null,
  author: "",
  open: false,
  editable: true,
});

test("một câu hợp nhiều dòng thì nhường cho dòng ít lựa chọn hơn", () => {
  const items = [
    item("a", { topic: "A", level: "recall" }),
    item("b", { topic: "B", level: "recall" }),
  ];
  const any = { topic: null, level: null, type: null, count: 1 };
  for (let i = 0; i < 20; i++) {
    const { missing, items: got } = fillRows([any, { ...any, topic: "a" }], items);
    expect(missing).toEqual([0, 0]);
    expect(got[1]?.question.prompt).toBe("a");
  }
});

test("AI gợi ý: dùng lại tên chủ đề đang có, bỏ câu trả sai, không gửi tên người", async () => {
  const items = [item("Một", {}), item("Hai", {})];
  expect(
    readTags(
      {
        tags: [
          { n: 1, topic: "PHÂN SỐ", level: "easy" },
          { n: 9, topic: "Lạc", level: "recall" },
          { n: 2, topic: "" },
        ],
      },
      items,
      ["Phân số"],
    ),
  ).toEqual([{ id: items[0]?.question.id, topic: "Phân số", level: null }]);
  expect(() => readTags({ tags: [] }, items, [])).toThrow();
  expect(tagPrompt(items, [], "Toán").content).toContain("CÂU 2: Hai");

  const q = question("Câu nhờ AI");
  await quizOf(teacher, "Tên bộ riêng tư", [q]);
  const body = { subject: "math", questionIds: [q.id] };
  const route = "POST /teacher/questions/tags/suggest";
  expect((await send(teacher, route, body)).body.error.code).toBe("ASSISTANT_OFF");
  await done(admin, "PUT /admin/assistant", {
    enabled: true,
    model: "hang/nho",
    dailyLimit: 3,
    totalDailyLimit: 100,
    instructions: "",
    apiKey: "khoa-gia-chi-dung-trong-test-1234",
  });
  api.assistant.reply = '{"tags":[{"n":1,"topic":"Số tự nhiên","level":"recall"}]}';
  expect(await done(teacher, route, body)).toEqual([
    { id: q.id, topic: "Số tự nhiên", level: "recall" },
  ]);
  expect(JSON.stringify(api.assistant.asked)).not.toContain("Tên bộ riêng tư");
  // Chỉ gợi ý, chưa ghi gì.
  expect((await bank(teacher, "&q=nho%20AI")).data.items[0]?.question.topic).toBeUndefined();
  expect((await send(other, route, body)).status).toBe(404);
});

test("đề phát cho học sinh không kèm chủ đề và mức độ", () => {
  const q = questionSchema.parse(question("x", { topic: "Lộ", level: "apply" }));
  expect(publicQuestion(q)).not.toHaveProperty("topic");
  expect(publicQuestion(q)).not.toHaveProperty("level");
});
