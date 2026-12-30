import { draftResponseSchemas, type RunResult, TOTAL_POINTS } from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { startTestApi, type TestApi } from "../testing.ts";
import { draftPrompt } from "./draft-prompt.ts";
import {
  DraftUnreadable,
  readDraft,
  readJson,
  readParts,
  readProblem,
  toHundred,
} from "./drafts.ts";
import { activeSettings, usedToday } from "./store.ts";

const result = (stdout: string, outcome: RunResult["outcome"] = "COMPLETED"): RunResult => ({
  outcome,
  stdout,
  stderr: "",
  compileOutput: null,
  stdoutTruncated: false,
  stderrTruncated: false,
  executionTimeMs: 1,
  memoryKb: 1,
});
const problem = {
  story: "Tính tổng hai số.",
  inputFormat: "Hai số a và b.",
  outputFormat: "Tổng a + b.",
  constraints: "a, b ≤ 1000",
  samples: [{ input: "1 2", output: "4", note: "" }],
  groups: [
    { name: "Nhỏ", points: 1, inputs: ["1 1", "2 5"] },
    { name: "Âm", points: 2, inputs: ["-1 -4"] },
    { name: "Trống", points: 5, inputs: [] },
  ],
  solutionText: "Cộng hai số.",
  solutionCode: "a, b = map(int, input().split())\nprint(a + b)",
};
const add = async (_: string, stdin: string) =>
  result(`${stdin.split(" ").reduce((sum, v) => sum + Number(v), 0)}\n`);

test("đọc JSON dù model bọc trong khối code; chữ thường thì báo không đọc được", () => {
  expect(readJson('Đây ạ:\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
  expect(() => readJson("Xin lỗi, mình không làm được")).toThrow(DraftUnreadable);
});

test("code viết ngoài JSON được đặt lại nguyên văn, kể cả khi bọc trong ```", () => {
  const program = 'int main() {\n    cout << "a\\n" << \'"\';\n}';
  const json = '{"solutionCode":"CODE 1","blocks":[{"code":"CODE 2"}],"note":"xem CODE 1"}';
  const want = { solutionCode: program, blocks: [{ code: "x = 1" }], note: "xem CODE 1" };
  expect(readJson(`${json}=== CODE 1 ===\n${program}\n\n=== CODE 2 ===\nx = 1\n`)).toEqual(want);
  const fenced = `\`\`\`json\n${json}\n\`\`\`\n=== CODE 1 ===\n\`\`\`cpp\n${program}\n\`\`\`\n=== CODE 2 ===\nx = 1`;
  expect(readJson(fenced)).toEqual(want);
  expect(() => readJson('{"solutionCode":"CODE 1"}')).toThrow(DraftUnreadable);
});

test("bài code viết thành từng phần: giữ nguyên code và dữ liệu, bỏ test viết tắt", async () => {
  const reply = `Đây ạ:
=== STORY ===
Tính tổng "a" và b.
=== INPUT ===
Hai số.
=== OUTPUT ===
Tổng.
=== CONSTRAINTS ===
a ≤ 9
=== SAMPLE INPUT ===
1 2
=== SAMPLE OUTPUT ===
3
=== SAMPLE NOTE ===
1 + 2 = 3
=== GROUP 40 | a - b ≤ 9 ===
=== TEST ===
1 1
=== TEST ===
"1 " * 1000
=== GROUP 60 | Lớn ===
=== TEST ===
\`\`\`
5 6
\`\`\`
=== IDEA ===
Cộng.
=== CODE ===
\`\`\`python
a, b = map(int, input().split())
print(a + b)  # "\\n"
\`\`\`
=== END ===
Chúc thầy cô dạy vui.`;
  const draft = await readProblem(readParts(reply), "python3", add);
  expect(draft.ran).toBe(true);
  expect(draft.statement).toMatchObject({
    story: 'Tính tổng "a" và b.',
    samples: [{ input: "1 2", output: "3", note: "1 + 2 = 3" }],
  });
  expect(draft.solution.python3).toBe('a, b = map(int, input().split())\nprint(a + b)  # "\\n"');
  expect(draft.groups).toEqual([
    { name: "a - b ≤ 9", points: 40, tests: [{ input: "1 1", output: "2" }] },
    { name: "Lớn", points: 60, tests: [{ input: "5 6", output: "11" }] },
  ]);
  expect(draft.warnings).toEqual(["Đã bỏ 1 test vì AI viết tắt, không ghi đủ dữ liệu."]);
  expect(readParts(JSON.stringify(problem))).toEqual(problem);
});

test("vá được lỗi JSON nhỏ: thiếu phẩy, thừa phẩy, nối chuỗi", () => {
  expect(readJson('{"inputs":["1 2" "3 4", "5\\n" + "6",],"points":40,}')).toEqual({
    inputs: ["1 2", "3 4", "5\n6"],
    points: 40,
  });
});

test("chịu được dấu xuống dòng để nguyên trong chuỗi, code và dấu Markdown lẫn trong câu hỏi", () => {
  const reply = String.raw`{"questions":[{"type":"short","prompt":"Xem code:
\`\`\`cpp
int **p; cout << \"a\\n\";
	x++;
\`\`\`
Biến **x** kiểu \`int\` là bao nhiêu, và 2**3**2?","accepted":["1"]}]}`.replaceAll("\\`", "`");
  const { questions } = readDraft("quiz", readJson(reply));
  expect(questions[0]).toMatchObject({
    prompt: "Xem code:\nBiến x kiểu int là bao nhiêu, và 2**3**2?",
    code: 'int **p; cout << "a\\n";\n\tx++;',
  });
});

test("chia điểm luôn tròn 100 và không phần nào bằng 0", () => {
  for (const parts of [
    [1, 1, 1],
    [30, 30],
    [1000, 1, 1],
    [40, 60],
  ]) {
    const shares = toHundred(parts);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(TOTAL_POINTS);
    expect(Math.min(...shares)).toBeGreaterThanOrEqual(1);
  }
});

test("trắc nghiệm: câu hỏng bị bỏ, câu dùng được có đủ mã và đúng một đáp án", () => {
  const { questions } = readDraft("quiz", {
    questions: [
      {
        type: "single",
        prompt: "Kiểu nào lưu số nguyên?",
        options: [{ text: "int", correct: true }, { text: "string" }, { text: 7 }],
        points: "2",
      },
      { type: "true_false", prompt: "for là vòng lặp", options: [{ text: "Đúng", correct: true }] },
      { type: "short", prompt: "1 + 1 = ?", accepted: [2] },
      { type: "single", prompt: "Không có đáp án đúng", options: [{ text: "a" }, { text: "b" }] },
      "rác",
    ],
  });
  expect(questions.map((q) => q.type)).toEqual(["single", "true_false", "short"]);
  expect(questions[0]?.options.find((o) => o.correct)?.text).toBe("int");
  expect(questions[0]?.points).toBe(2);
  expect(questions[1]?.options.map((o) => [o.text, o.correct])).toEqual([
    ["Đúng", true],
    ["Sai", false],
  ]);
  expect(questions[2]?.accepted).toEqual(["2"]);
  expect(() => readDraft("quiz", { questions: [] })).toThrow(DraftUnreadable);
});

test("trắc nghiệm: câu bốn ý giữ nguyên thứ tự ý; thiếu ý thì bỏ câu đó", () => {
  const ideas = ["a", "b", "c", "d"].map((text, i) => ({ text, correct: i === 1 }));
  const raw = { type: "statements", prompt: "Xét đoạn code", points: 1 };
  const { questions } = readDraft("quiz", {
    questions: [
      { ...raw, options: ideas },
      { ...raw, options: ideas.slice(0, 3) },
    ],
  });
  expect(questions).toHaveLength(1);
  expect(questions[0]?.options.map((o) => [o.text, o.correct])).toEqual([
    ["a", false],
    ["b", true],
    ["c", false],
    ["d", false],
  ]);
});

test("Scratch: nhận cả bước viết thành đối tượng, bỏ số thứ tự thừa, điểm chia lại đủ 100", () => {
  const draft = readDraft("scratch", {
    goal: "Mèo hứng táo",
    steps: [{ step: 1, text: "Kéo khối cờ xanh ra" }, "Bước 2: Thêm khối lặp", ""],
    criteria: [
      { text: "Mèo chạy được", points: 5 },
      { text: "Có tính điểm", points: 5 },
    ],
  });
  expect(draft.steps).toEqual(["Kéo khối cờ xanh ra", "Thêm khối lặp"]);
  expect(draft.criteria.map((c) => c.points)).toEqual([50, 50]);
});

test("bài học chỉ nhận chữ và code, bỏ liên kết AI tự nghĩ ra", () => {
  const { blocks } = readDraft("lesson", {
    blocks: [
      { type: "paragraph", text: "Biến là chiếc hộp." },
      { type: "video", title: "Xem thêm", videoId: "abcdefghijk" },
      { type: "link", title: "Sách", url: "https://khong-co.example" },
      { type: "code", language: "cpp", code: "\n  int a;\n" },
    ],
  });
  expect(blocks).toEqual([
    { type: "paragraph", text: "Biến là chiếc hộp." },
    { type: "code", language: "cpp", code: "  int a;" },
  ]);
});

test("bài code: đáp án lấy từ chạy thật, ví dụ AI tính sai được sửa và nhắc", async () => {
  const draft = await readProblem(problem, "python3", add);
  expect(draft.ran).toBe(true);
  expect(draft.statement.samples[0]?.output).toBe("3");
  expect(draft.warnings).toHaveLength(1);
  expect(draft.warnings[0]).toContain("Ví dụ 1");
  expect(draft.groups.map((g) => [g.name, g.points, g.tests.map((t) => t.output)])).toEqual([
    ["Nhỏ", 33, ["2", "7"]],
    ["Âm", 67, ["-5"]],
  ]);
  expect(draft.solution).toMatchObject({ cpp17: "", python3: problem.solutionCode });
});

test("bài code: không chạy được thì để trống đáp án test chứ không đoán", async () => {
  const off = await readProblem(problem, "cpp17", null);
  expect(off.ran).toBe(false);
  expect(off.warnings[0]).toContain("Máy chấm đang nghỉ");
  expect(off.groups.flatMap((g) => g.tests).every((t) => t.output === "")).toBe(true);

  let runs = 0;
  const broken = await readProblem(problem, "cpp17", async () => {
    runs++;
    return result("", "COMPILATION_ERROR");
  });
  expect(runs).toBe(1);
  expect(broken.warnings[0]).toContain("không dịch được");

  const half = await readProblem(problem, "cpp17", async (code, stdin) =>
    stdin === "-1 -4" ? result("", "RUNTIME_ERROR") : add(code, stdin),
  );
  expect(half.ran).toBe(false);
  expect(half.warnings[0]).toContain("1 trên 4");
  expect(half.groups[1]?.tests[0]?.output).toBe("");
});

// ---- Qua API ----

let api: TestApi;
let n = 0;
async function signUp(role?: "teacher" | "admin") {
  const { body } = await api.call("POST /auth/register", {
    body: {
      email: `nhap${++n}@example.test`,
      password: "mat-khau-thu-1",
      displayName: "Người Soạn",
      educationLevel: "thcs",
    },
  });
  const { accessToken, user } = body.data;
  if (role) {
    const [row] = await api.db.select().from(schema.roles).where(eq(schema.roles.code, role));
    await api.db.insert(schema.userRoles).values({ userId: user.id, roleId: row?.id ?? "" });
  }
  return { id: user.id as string, token: accessToken as string };
}
beforeAll(async () => {
  api = await startTestApi();
});
afterAll(() => api.stop());
beforeEach(() => {
  api.counts.clear();
  api.assistant.asked.length = 0;
  api.assistant.fail = null;
  api.judge.online = true;
});
const QUIZ = { kind: "quiz", title: "", brief: "Vòng lặp for trong C++", level: "lower", count: 5 };

test("soạn nháp: chỉ người soạn bài, tính một lượt, hỏng phía AI thì trả lại lượt", async () => {
  const boss = await signUp("admin");
  const teacher = await signUp("teacher");
  const student = await signUp();
  const draft = (who: { token: string }, body: object = QUIZ) =>
    api.call("POST /teacher/drafts", { token: who.token, body });

  expect((await draft(student)).status).toBe(403);
  expect((await draft(teacher)).body.error.code).toBe("ASSISTANT_OFF");
  await api.call("PUT /admin/assistant", {
    token: boss.token,
    body: {
      enabled: true,
      model: "hang/nho",
      dailyLimit: 4,
      totalDailyLimit: 100,
      instructions: "",
      apiKey: "khoa-gia-chi-dung-trong-test-9876",
    },
  });
  expect((await activeSettings(api.db, "sai-khoa")).ready).toBe(false);
  expect((await draft(teacher, { ...QUIZ, brief: "ngắn" })).status).toBe(422);
  expect((await draft(teacher, { ...QUIZ, count: 500 })).status).toBe(422);

  api.assistant.reply = JSON.stringify({
    questions: [{ type: "short", prompt: "1 + 1 = ?", accepted: ["2"] }],
  });
  const good = await draft(teacher);
  const { data } = draftResponseSchemas.quiz.parse(good.body);
  expect(data.draft.questions[0]?.prompt).toBe("1 + 1 = ?");
  expect(data.remaining).toBe(3);
  // Không gửi tên hay email của người soạn ra ngoài.
  expect(api.assistant.asked[0]).toMatchObject({ draft: true });
  expect(JSON.stringify(api.assistant.asked)).not.toMatch(/Người Soạn|example\.test/);

  api.assistant.reply = "Mình chịu";
  api.assistant.asked.length = 0;
  expect((await draft(teacher)).body.error.code).toBe("DRAFT_UNREADABLE");
  // Tự hỏi lại một lần rồi mới báo, và trả lại lượt.
  expect(api.assistant.asked).toHaveLength(2);
  expect(await usedToday(api.db, teacher.id)).toBe(1);

  api.assistant.fail = "credit";
  expect((await draft(teacher)).body.error.code).toBe("ASSISTANT_OFF");
  expect((await draft(boss)).body.error.code).toBe("ASSISTANT_FAILED");
  expect(await usedToday(api.db, teacher.id)).toBe(1);
});

test("bài code: chạy lời giải mẫu trên máy chấm bằng mã người riêng", async () => {
  const teacher = await signUp("teacher");
  api.assistant.reply = JSON.stringify(problem);
  const worker = setInterval(() => {
    for (const [id, run] of api.judge.runs) {
      if (run.status === "FINAL") continue;
      const sum = run.stdin.split(" ").reduce((s, v) => s + Number(v), 0);
      api.judge.runs.set(id, { ...run, status: "FINAL", result: result(`${sum}\n`) });
    }
  }, 20);
  const { body } = await api.call("POST /teacher/drafts", {
    token: teacher.token,
    body: { ...QUIZ, kind: "problem", difficulty: "basic", language: "python3" },
  });
  clearInterval(worker);
  const { draft } = draftResponseSchemas.problem.parse(body).data;
  expect(draft.ran).toBe(true);
  expect(draft.groups[1]?.tests[0]).toEqual({ input: "-1 -4", output: "-5" });
  expect([...api.judge.runs.values()].some((r) => r.userId === teacher.id)).toBe(false);
});

test("công thức viết thiếu dấu gạch chéo trong JSON vẫn đọc đúng", () => {
  const reply = String.raw`{"prompt": "Tính $\frac{1}{2} \times 4$ rồi\nđổi $\\text{cm}$", "note": "\ta"}`;
  expect(readJson(reply, true)).toEqual({
    prompt: "Tính $\\frac{1}{2} \\times 4$ rồi\nđổi $\\text{cm}$",
    note: "\ta",
  });
});

test("lời dặn AI theo môn: Hoá học có công thức, Tin học thì không", () => {
  const input = { kind: "quiz", title: "Mol", brief: "", level: "upper", count: 3 } as const;
  const chemistry = draftPrompt({ ...input, subject: "chemistry" }, "Hoá học");
  expect(chemistry.system).toContain("giáo viên Hoá học");
  expect(chemistry.system).toContain("\\ce{");
  expect(chemistry.content).not.toContain("CODE 1");
  expect(draftPrompt({ ...input, subject: "informatics" }, "Tin học").system).toContain(
    "không LaTeX",
  );
});
