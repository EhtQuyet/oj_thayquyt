import {
  nextProblemResponseSchema,
  problemDetailResponseSchema,
  problemListResponseSchema,
  type RoleCode,
  type SaveProblemBody,
  teacherProblemResponseSchema,
  topicCountsResponseSchema,
} from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { startTestApi, type TestApi } from "./testing.ts";

let api: TestApi;
let teacher: string;
let other: string;
let editor: string;
let student: string;
let n = 0;

async function signUp(role?: RoleCode): Promise<string> {
  const reply = await api.call("POST /auth/register", {
    body: {
      email: `bt${++n}@example.test`,
      password: "mat-khau-thu-1",
      displayName: `Người ${n}`,
      educationLevel: "thcs",
    },
  });
  const { accessToken, user } = reply.body.data;
  if (role) {
    const [row] = await api.db.select().from(schema.roles).where(eq(schema.roles.code, role));
    if (!row) throw new Error(`Thiếu vai trò ${role}`);
    await api.db.insert(schema.userRoles).values({ userId: user.id, roleId: row.id });
  }
  return accessToken;
}

beforeAll(async () => {
  api = await startTestApi();
  teacher = await signUp("teacher");
  other = await signUp("teacher");
  editor = await signUp("content_editor");
  student = await signUp();
});
afterAll(() => api.stop());
beforeEach(() => api.counts.clear());

const send = (token: string, route: string, body?: unknown) => api.call(route, { token, body });
const move = (token: string, id: string, action: string, note?: string) =>
  send(token, `POST /teacher/problems/${id}/transition`, { action, note });
const save = (token: string, id: string, body: SaveProblemBody) =>
  send(token, `PUT /teacher/problems/${id}`, body);

const full = (title: string, change: Partial<SaveProblemBody> = {}): SaveProblemBody => ({
  title,
  difficulty: "basic",
  topics: [],
  languages: ["cpp17", "python3"],
  timeLimitMs: 1000,
  memoryLimitMb: 256,
  allowCustomRun: true,
  checker: { mode: "exact", digits: 6 },
  solution: { text: "", cpp17: "", python3: "" },
  statement: {
    story: "Cho hai số a và b.",
    inputFormat: "Một dòng gồm a và b.",
    outputFormat: "Tổng của hai số.",
    constraints: "",
    samples: [{ input: "1 2\n", output: "3\n", note: "" }],
  },
  groups: [
    { name: "Số nhỏ", points: 40, tests: [{ input: "BI-MAT-1", output: "DAP-AN-1" }] },
    { name: "Số lớn", points: 60, tests: [{ input: "BI-MAT-2", output: "DAP-AN-2" }] },
  ],
  ...change,
});

async function newProblem(title: string, token = teacher) {
  const reply = await send(token, "POST /teacher/problems", { title, difficulty: "basic" });
  expect(reply.status).toBe(201);
  return teacherProblemResponseSchema.parse(reply.body).data;
}
async function published(title: string, change: Partial<SaveProblemBody> = {}) {
  const problem = await newProblem(title, editor);
  expect((await save(editor, problem.id, full(title, change))).status).toBe(200);
  expect((await move(editor, problem.id, "publish")).status).toBe(200);
  return problem;
}

test("khách và học sinh không vào được khu soạn; giáo viên khác nhận 404", async () => {
  const { id } = await newProblem("Bài riêng");
  expect((await api.call("GET /teacher/problems")).status).toBe(401);
  expect((await send(student, "GET /teacher/problems")).status).toBe(403);
  expect((await send(student, `GET /teacher/problems/${id}`)).status).toBe(403);
  const attempts = [
    send(other, `GET /teacher/problems/${id}`),
    save(other, id, full("Của tôi")),
    move(other, id, "archive"),
  ];
  expect((await Promise.all(attempts)).map((r) => r.status)).toEqual([404, 404, 404]);
  expect((await send(other, "GET /teacher/problems")).body.data).toEqual([]);
});

test("bài còn thiếu vẫn lưu được nhưng không gửi duyệt được, và API nói rõ thiếu gì", async () => {
  const { id } = await newProblem("Bài dở");
  const groups = [{ name: "Nhóm 1", points: 30, tests: [] }];
  expect((await save(teacher, id, full("Bài dở", { groups }))).status).toBe(200);
  const reply = await move(teacher, id, "submit");
  expect(reply.status).toBe(422);
  expect(reply.body.error.code).toBe("PROBLEM_NOT_READY");
  expect(reply.body.error.details).toEqual([
    { path: "tests", message: 'Nhóm "Nhóm 1" chưa có test.' },
    { path: "points", message: "Tổng điểm đang là 30, cần đúng 100." },
  ]);
});

test("giáo viên gửi duyệt, người duyệt xuất bản; giáo viên không tự xuất bản được", async () => {
  const { id, slug } = await newProblem("Tổng hai số");
  await save(teacher, id, full("Tổng hai số"));
  expect((await move(teacher, id, "publish")).status).toBe(409);
  expect((await move(teacher, id, "submit")).status).toBe(200);
  expect((await save(teacher, id, full("Đổi lúc chờ duyệt"))).body.error.code).toBe(
    "PROBLEM_LOCKED",
  );
  expect((await api.call(`GET /problems/${slug}`)).status).toBe(404);

  expect((await move(editor, id, "reject")).status).toBe(422);
  expect((await move(editor, id, "reject", "Thêm ràng buộc")).body.data.reviewNote).toBe(
    "Thêm ràng buộc",
  );
  await move(teacher, id, "submit");
  expect((await move(editor, id, "publish")).body.data).toMatchObject({
    status: "published",
    liveVersion: 1,
    reviewNote: null,
  });
  const logs = await api.db
    .select({ action: schema.auditLogs.action })
    .from(schema.auditLogs)
    .where(eq(schema.auditLogs.resourceId, id));
  expect(logs.map((l) => l.action).sort()).toEqual([
    "problem.publish",
    "problem.reject",
    "problem.submit",
    "problem.submit",
  ]);
});

test("trang công khai không bao giờ có test ẩn", async () => {
  const { slug } = await published("Không lộ test");
  const reply = await api.call(`GET /problems/${slug}`);
  const detail = problemDetailResponseSchema.parse(reply.body).data;
  expect(detail.statement.samples).toHaveLength(1);
  expect(detail.scoring).toEqual([
    { name: "Số nhỏ", points: 40 },
    { name: "Số lớn", points: 60 },
  ]);
  const list = await api.call("GET /problems");
  for (const { body } of [reply, list]) {
    expect(JSON.stringify(body)).not.toMatch(/BI-MAT|DAP-AN|test_groups|testGroups/);
  }
});

test("sửa bài đã xuất bản: học sinh vẫn thấy bản cũ tới lần xuất bản sau", async () => {
  const { id, slug } = await published("Bản một");
  expect((await save(editor, id, full("Bản hai"))).body.data.status).toBe("draft");
  const title = async () => (await api.call(`GET /problems/${slug}`)).body.data.title;
  expect(await title()).toBe("Bản một");
  await move(editor, id, "publish");
  expect(await title()).toBe("Bản hai");
  await move(editor, id, "archive");
  expect((await api.call(`GET /problems/${slug}`)).status).toBe(404);
});

test("lọc theo độ khó, ngôn ngữ và tên không dấu", async () => {
  await published("Đếm chữ số lẻ", { difficulty: "advanced", languages: ["python3"] });
  await published("Đếm chữ số chẵn", { difficulty: "advanced", languages: ["cpp17"] });
  const titles = async (query: string) =>
    problemListResponseSchema
      .parse((await api.call(`GET /problems?${query}`)).body)
      .data.map((p) => p.title)
      .sort();
  expect(await titles("difficulty=advanced")).toEqual(["Đếm chữ số chẵn", "Đếm chữ số lẻ"]);
  expect(await titles("difficulty=advanced&language=python3")).toEqual(["Đếm chữ số lẻ"]);
  expect(await titles("q=dem%20chu%20so%20chan")).toEqual(["Đếm chữ số chẵn"]);
  expect(await titles("q=%25")).toEqual([]);
});

test("dữ liệu test giữ nguyên khoảng trắng, chỉ đổi kiểu xuống dòng", async () => {
  const { id } = await newProblem("Khoảng trắng");
  const groups = [{ name: "A", points: 100, tests: [{ input: "  1\r\n 2 \r\n", output: "3" }] }];
  const reply = await save(teacher, id, full("Khoảng trắng", { groups }));
  expect(reply.body.data.groups[0].tests[0].input).toBe("  1\n 2 \n");
});

test("bộ test lớn hết mức vẫn lưu được, vượt mức hoặc có ký tự NUL thì bị từ chối", async () => {
  const { id } = await newProblem("Test lớn");
  // Tiếng Việt và xuống dòng làm request nặng nhất so với số ký tự.
  const big = "ế\n".repeat(10_000);
  const groups = (tests: number) => [
    {
      name: "A",
      points: 100,
      tests: Array.from({ length: tests }, () => ({ input: big, output: "1" })),
    },
  ];
  expect((await save(teacher, id, full("Test lớn", { groups: groups(14) }))).status).toBe(200);
  expect((await save(teacher, id, full("Test lớn", { groups: groups(15) }))).status).toBe(422);
  const nul = [{ name: "A", points: 100, tests: [{ input: "\0", output: "1" }] }];
  expect((await save(teacher, id, full("Test lớn", { groups: nul }))).status).toBe(422);
});

test("hai bài trùng tên có đường dẫn khác nhau", async () => {
  const [a, b] = [await newProblem("Trùng tên"), await newProblem("Trùng tên")];
  expect(a.slug).toBe("trung-ten");
  expect(b.slug).toMatch(/^trung-ten-[0-9a-f]{8}$/);
});

test("cách so và lời giải lưu theo bản xuất bản; trang công khai không lộ lời giải", async () => {
  const { id, slug } = await published("Có lời giải", {
    checker: { mode: "real", digits: 4 },
    solution: { text: "LOI-GIAI", cpp17: "int main() {}\r\n", python3: "" },
  });
  const open = await api.call(`GET /problems/${slug}`);
  expect(open.body.data).toMatchObject({
    checker: { mode: "real", digits: 4 },
    hasSolution: true,
  });
  expect(JSON.stringify(open.body)).not.toMatch(/LOI-GIAI|int main/);
  const read = `GET /problems/${slug}/solution`;
  expect((await api.call(read)).status).toBe(401);
  expect((await send(student, read)).body.data).toBeNull();
  expect((await send(teacher, read)).body.data).toBeNull();
  expect((await send(editor, read)).body.data).toEqual({
    text: "LOI-GIAI",
    cpp17: "int main() {}",
    python3: "",
  });
  const wrong = full("Có lời giải", { checker: { mode: "exact", digits: 0 } });
  expect((await save(editor, id, wrong)).status).toBe(422);
  const plain = await published("Không lời giải");
  expect((await api.call(`GET /problems/${plain.slug}`)).body.data.hasSolution).toBe(false);
  expect((await send(student, "GET /problems/khong-co/solution")).status).toBe(404);
});

test("video ôn lại ai cũng thấy, video chữa bài chỉ mở cùng lời giải", async () => {
  const review = { title: "Vòng lặp", link: "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=90" };
  const base = full("Có video");
  const videos = (list: (typeof review)[]) => ({ statement: { ...base.statement, videos: list } });
  const { id, slug } = await published("Có video", {
    ...videos([review]),
    solution: { text: "", cpp17: "", python3: "", video: "https://youtu.be/aaaaaaaaaaa" },
  });
  const open = (await api.call(`GET /problems/${slug}`)).body;
  expect(open.data.hasSolution).toBe(true);
  expect(open.data.statement.videos).toEqual([
    { title: "Vòng lặp", link: "https://youtu.be/dQw4w9WgXcQ?t=90" },
  ]);
  expect(JSON.stringify(open)).not.toContain("aaaaaaaaaaa");
  expect((await send(student, `GET /problems/${slug}/solution`)).body.data).toBeNull();
  const wrong = full("Có video", videos([{ title: "Lạ", link: "https://vimeo.com/1" }]));
  expect((await save(editor, id, wrong)).status).toBe(422);
  const many = full("Có video", videos([review, review, review, review]));
  expect((await save(editor, id, many)).status).toBe(422);
});

test("chủ đề: đếm theo bản đang mở, lọc thì bài dễ đứng trước, tối đa ba chủ đề", async () => {
  await published("Đồ thị khó", { topics: ["graph"], difficulty: "advanced" });
  await published("Đồ thị dễ", { topics: ["graph", "greedy"] });
  const moved = await published("Tạm là đồ thị", { topics: ["graph"], difficulty: "intermediate" });
  await save(editor, moved.id, full("Đổi chủ đề", { topics: ["dp"] }));
  const counts = async () =>
    topicCountsResponseSchema.parse((await api.call("GET /catalog/problem-topics")).body).data;
  // Chưa xuất bản lại thì học sinh vẫn thấy chủ đề cũ.
  expect(await counts()).toEqual([
    { topic: "greedy", total: 1 },
    { topic: "graph", total: 3 },
  ]);
  const list = problemListResponseSchema.parse((await api.call("GET /problems?topic=graph")).body);
  expect(list.data.map((p) => p.title)).toEqual(["Đồ thị dễ", "Tạm là đồ thị", "Đồ thị khó"]);

  const many = full("Nhiều quá", { topics: ["loop", "math", "array", "dp"] });
  expect((await save(editor, moved.id, many)).status).toBe(422);
  expect((await api.call("GET /problems?topic=la")).status).toBe(422);
});

test("bài kế tiếp: cần đăng nhập, chưa làm gì thì bắt đầu từ bài dễ có chủ đề", async () => {
  await published("Bài mở đầu", { topics: ["basics"] });
  expect((await api.call("GET /me/problems/next")).status).toBe(401);
  const reply = await send(student, "GET /me/problems/next");
  expect(nextProblemResponseSchema.parse(reply.body).data).toMatchObject({
    title: "Bài mở đầu",
    topic: "basics",
    why: "start",
  });
});
