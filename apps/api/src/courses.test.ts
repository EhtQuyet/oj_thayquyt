import {
  achievementsResponseSchema,
  XP,
  courseDetailResponseSchema,
  courseListResponseSchema,
  enrollmentsResponseSchema,
  learningCourseResponseSchema,
  learningLessonResponseSchema,
  type RoleCode,
  teacherCourseResponseSchema,
  teacherLessonResponseSchema,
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
      email: `gv${++n}@example.test`,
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
const blocks = (text: string) => ({ blocks: [{ type: "paragraph", text }] });
const saveLesson = (token: string, id: string, text: string) =>
  send(token, `PUT /teacher/lessons/${id}`, {
    title: "Biến là gì",
    type: "theory",
    durationMinutes: 15,
    content: blocks(text),
  });
const move = (token: string, id: string, action: string, note?: string) =>
  send(token, `POST /teacher/courses/${id}/transition`, { action, note });
const detail = (slug: string) => api.call(`GET /catalog/courses/${slug}`);

async function newCourse(title: string, token = teacher) {
  const reply = await send(token, "POST /teacher/courses", {
    title,
    educationLevel: "thcs",
    language: "cpp",
    difficulty: "basic",
  });
  expect(reply.status).toBe(201);
  return teacherCourseResponseSchema.parse(reply.body).data;
}

/** Khoá đủ nội dung để gửi duyệt. */
async function readyCourse(title: string, token = teacher) {
  const { id, slug } = await newCourse(title, token);
  await send(token, `PATCH /teacher/courses/${id}`, {
    summary: "Tóm tắt",
    description: "Mô tả",
    outcomes: ["Viết được chương trình"],
  });
  const withModule = await send(token, `POST /teacher/courses/${id}/modules`, { title: "Mở đầu" });
  const moduleId = withModule.body.data.modules[0].id as string;
  const lesson = await send(token, `POST /teacher/modules/${moduleId}/lessons`, { title: "Biến" });
  const lessonId = teacherLessonResponseSchema.parse(lesson.body).data.id;
  expect((await saveLesson(token, lessonId, "Bản một")).status).toBe(200);
  return { id, slug, moduleId, lessonId };
}

test("khách và học sinh không vào được khu soạn; giáo viên khác nhận 404", async () => {
  const { id, moduleId, lessonId } = await readyCourse("Khoá riêng");
  expect((await api.call("GET /teacher/courses")).status).toBe(401);
  expect((await send(student, "GET /teacher/courses")).status).toBe(403);

  const attempts = [
    send(other, `GET /teacher/courses/${id}`),
    send(other, `PATCH /teacher/courses/${id}`, { title: "Của tôi" }),
    send(other, `POST /teacher/courses/${id}/modules`, { title: "Chen vào" }),
    send(other, `PUT /teacher/courses/${id}/outline`, { modules: [] }),
    move(other, id, "archive"),
    send(other, `PATCH /teacher/modules/${moduleId}`, { title: "Đổi" }),
    send(other, `DELETE /teacher/modules/${moduleId}`),
    send(other, `POST /teacher/modules/${moduleId}/lessons`, { title: "Chen" }),
    send(other, `GET /teacher/lessons/${lessonId}`),
    saveLesson(other, lessonId, "Sửa trộm"),
    send(other, `DELETE /teacher/lessons/${lessonId}`),
  ];
  expect((await Promise.all(attempts)).map((r) => r.status)).toEqual(attempts.map(() => 404));
  expect((await send(other, "GET /teacher/courses")).body.data).toEqual([]);
  expect((await send(editor, `GET /teacher/courses/${id}`)).status).toBe(200);
});

test("khoá thiếu nội dung không gửi duyệt được và báo rõ chỗ thiếu", async () => {
  const { id } = await newCourse("Khoá trống");
  const reply = await move(teacher, id, "submit");
  expect([reply.status, reply.body.error.code]).toEqual([422, "COURSE_NOT_READY"]);
  expect(reply.body.error.details.map((d: { path: string }) => d.path)).toEqual([
    "summary",
    "description",
    "outcomes",
    "modules",
  ]);
});

test("giáo viên gửi duyệt, người duyệt trả lại rồi xuất bản; mỗi bước đều có audit", async () => {
  const { id, slug, lessonId } = await readyCourse("Quy trình duyệt");
  expect((await move(teacher, id, "publish")).body.error.code).toBe("INVALID_TRANSITION");
  expect((await move(teacher, id, "submit")).body.data.status).toBe("review");
  expect((await saveLesson(teacher, lessonId, "Sửa lúc chờ")).body.error.code).toBe(
    "COURSE_LOCKED",
  );
  expect((await move(teacher, id, "publish")).status).toBe(409);
  expect((await detail(slug)).status).toBe(404);

  expect((await move(editor, id, "reject")).status).toBe(422);
  const rejected = await move(editor, id, "reject", "Thêm ví dụ");
  expect(rejected.body.data).toMatchObject({ status: "draft", reviewNote: "Thêm ví dụ" });

  await move(teacher, id, "submit");
  const published = await move(editor, id, "publish");
  expect(published.body.data).toMatchObject({ status: "published", liveVersion: 1 });
  expect((await detail(slug)).status).toBe(200);

  const log = await api.db
    .select()
    .from(schema.auditLogs)
    .where(eq(schema.auditLogs.resourceId, id));
  expect(log.map((l) => l.action).sort()).toEqual([
    "course.publish",
    "course.reject",
    "course.submit",
    "course.submit",
  ]);
});

test("sửa khoá đã xuất bản không đổi bản học sinh đang thấy cho tới lần xuất bản sau", async () => {
  const { id, slug, lessonId } = await readyCourse("Bản chụp", editor);
  await move(editor, id, "publish");
  const before = (await detail(slug)).body;

  await send(editor, `PATCH /teacher/courses/${id}`, { title: "Tên mới" });
  await saveLesson(editor, lessonId, "Bản hai");
  const draft = (await send(editor, `GET /teacher/courses/${id}`)).body.data;
  expect(draft).toMatchObject({ status: "draft", liveVersion: 1, slug });
  expect((await detail(slug)).body).toEqual(before);

  expect((await move(editor, id, "publish")).body.data.liveVersion).toBe(2);
  expect((await detail(slug)).body.data.title).toBe("Tên mới");
  const versions = await api.db
    .select()
    .from(schema.courseVersions)
    .where(eq(schema.courseVersions.courseId, id));
  expect(versions.map((v) => JSON.stringify(v.contentJson).includes("Bản một")).sort()).toEqual([
    false,
    true,
  ]);

  await move(editor, id, "archive");
  expect((await detail(slug)).status).toBe(404);
});

test("hai lượt xuất bản cùng lúc chỉ tạo một phiên bản", async () => {
  const { id } = await readyCourse("Bấm hai lần", editor);
  const both = await Promise.all([move(editor, id, "publish"), move(editor, id, "publish")]);
  expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
});

test("trang công khai không lộ nội dung bài, email hay bản nháp", async () => {
  const { id, slug } = await readyCourse("Không lộ", editor);
  await newCourse("Bản nháp bí mật", editor);
  await move(editor, id, "publish");
  const one = await detail(slug);
  courseDetailResponseSchema.parse(one.body);
  const dump = JSON.stringify([one.body, (await api.call("GET /catalog/courses")).body]);
  expect(dump).toContain("Không lộ");
  for (const secret of ["Bản một", "example.test", "bí mật", "createdBy"]) {
    expect(dump).not.toContain(secret);
  }
});

test("tìm không dấu, lọc và ký tự đặc biệt", async () => {
  const { id } = await readyCourse("Đường đi ngắn nhất", editor);
  await move(editor, id, "publish");
  const titles = async (query: string) => {
    const reply = await api.call(`GET /catalog/courses?${query}`);
    return courseListResponseSchema.parse(reply.body).data.map((c) => c.title);
  };
  expect(await titles("q=duong%20di")).toEqual(["Đường đi ngắn nhất"]);
  expect(await titles(`q=${encodeURIComponent("ĐƯỜNG")}&level=thcs&language=cpp`)).toHaveLength(1);
  expect(await titles("q=duong&level=thpt")).toEqual([]);
  expect(await titles("q=duong&language=python")).toEqual([]);
  expect(await titles("q=%25")).toEqual([]);
  // Khoá không ghi lớp thì hợp với mọi lớp trong cấp của nó.
  expect(await titles("q=duong&subject=informatics&grade=8")).toHaveLength(1);
  expect(await titles("q=duong&grade=10")).toEqual([]);
  expect(await titles("q=duong&subject=math")).toEqual([]);
  expect((await api.call("GET /catalog/courses?page=0")).status).toBe(422);
  expect((await api.call("GET /catalog/courses?language=java")).status).toBe(422);
});

test("khoá Toán: không có ngôn ngữ lập trình, lớp phải thuộc cấp học", async () => {
  const input = {
    title: "Toán 9",
    subject: "math",
    educationLevel: "thcs",
    grade: 9,
    language: "cpp",
    difficulty: "basic",
  };
  const wrong = await send(teacher, "POST /teacher/courses", { ...input, grade: 10 });
  expect([wrong.status, wrong.body.error.details[0].path]).toEqual([422, "grade"]);
  const made = await send(teacher, "POST /teacher/courses", input);
  expect(made.status).toBeLessThan(300);
  const { data } = await send(teacher, `GET /teacher/courses/${made.body.data.id}`).then(
    (r) => r.body,
  );
  expect(data).toMatchObject({ subject: "math", grade: 9, language: null });
  const higher = await send(teacher, `PATCH /teacher/courses/${data.id}`, {
    educationLevel: "thpt",
  });
  expect(higher.status).toBe(422);
});

test("sắp xếp mục lục, chuyển bài sang chương khác, từ chối mục lục cũ", async () => {
  const { id, moduleId, lessonId } = await readyCourse("Mục lục");
  const reply = await send(teacher, `POST /teacher/courses/${id}/modules`, { title: "Chương hai" });
  const second = reply.body.data.modules[1].id as string;
  const save = (modules: unknown) =>
    send(teacher, `PUT /teacher/courses/${id}/outline`, { modules });

  const stale = [
    [{ id: moduleId, lessonIds: [lessonId] }],
    [
      { id: moduleId, lessonIds: [lessonId] },
      { id: second, lessonIds: [lessonId] },
    ],
  ];
  for (const modules of stale) {
    expect((await save(modules)).body.error.code).toBe("OUTLINE_STALE");
  }
  const saved = await save([
    { id: second, lessonIds: [lessonId] },
    { id: moduleId, lessonIds: [] },
  ]);
  const { modules } = teacherCourseResponseSchema.parse(saved.body).data;
  expect(modules.map((m) => [m.title, m.lessons.length])).toEqual([
    ["Chương hai", 1],
    ["Mở đầu", 0],
  ]);

  expect((await send(teacher, `DELETE /teacher/modules/${second}`)).body.error.code).toBe(
    "MODULE_NOT_EMPTY",
  );
  expect((await send(teacher, `DELETE /teacher/lessons/${lessonId}`)).status).toBe(200);
  expect((await send(teacher, `GET /teacher/lessons/${lessonId}`)).status).toBe(404);
  const left = await send(teacher, `DELETE /teacher/modules/${second}`);
  expect(left.body.data.modules).toHaveLength(1);
});

test("hai khoá trùng tên có đường dẫn khác nhau", async () => {
  const [a, b] = [await newCourse("Nhập môn C++"), await newCourse("Nhập môn C++")];
  expect(a.slug).toBe("nhap-mon-cpp");
  expect(b.slug).toMatch(/^nhap-mon-cpp-[0-9a-f]{8}$/);
});

/** Khoá đã xuất bản có hai bài. */
async function liveCourse(title: string) {
  const course = await readyCourse(title, editor);
  const added = await send(editor, `POST /teacher/modules/${course.moduleId}/lessons`, {
    title: "Vòng lặp",
  });
  const secondId = added.body.data.id as string;
  await saveLesson(editor, secondId, "Bài hai");
  expect((await move(editor, course.id, "publish")).status).toBe(200);
  return { ...course, secondId };
}
const enroll = (token: string, id: string) => send(token, `POST /courses/${id}/enroll`);
const progress = (token: string, lessonId: string, status: string) =>
  send(token, `PUT /lessons/${lessonId}/progress`, { status });

test("chưa vào học thì không đọc được bài; khoá nháp không vào học được", async () => {
  const { id, lessonId } = await liveCourse("Chưa ghi danh");
  const routes = [`GET /courses/${id}/content`, `GET /lessons/${lessonId}`];
  for (const route of routes) {
    expect((await api.call(route)).status).toBe(401);
    expect((await send(student, route)).body.error.code).toBe("NOT_ENROLLED");
  }
  expect((await progress(student, lessonId, "completed")).status).toBe(403);
  expect((await enroll(student, (await readyCourse("Còn nháp")).id)).status).toBe(404);
});

test("vào học, mở bài, học xong cả khoá; gọi lặp không đổi kết quả", async () => {
  const learner = await signUp();
  const { id, lessonId, secondId } = await liveCourse("Học trọn khoá");
  const both = await Promise.all([enroll(learner, id), enroll(learner, id)]);
  expect(both.map((r) => r.status).sort()).toEqual([200, 201]);
  const started = learningCourseResponseSchema.parse(both[0]?.body).data;
  expect(started).toMatchObject({ nextLessonId: lessonId, completedAt: null });

  const lesson = await send(learner, `GET /lessons/${lessonId}`);
  expect(learningLessonResponseSchema.parse(lesson.body).data.content).toEqual(blocks("Bản một"));

  await progress(learner, secondId, "in_progress");
  const [mine] = enrollmentsResponseSchema.parse(
    (await send(learner, "GET /me/enrollments")).body,
  ).data;
  // Bài đang học dở được ưu tiên hơn bài đầu tiên chưa mở.
  expect(mine?.nextLessonId).toBe(secondId);
  expect(mine?.lessons.map((l) => l.status)).toEqual(["not_started", "in_progress"]);

  const last = await Promise.all([
    progress(learner, lessonId, "completed"),
    progress(learner, secondId, "completed"),
  ]);
  expect(last.map((r) => r.status)).toEqual([200, 200]);
  const again = await progress(learner, lessonId, "in_progress");
  const done = learningCourseResponseSchema.parse(again.body).data;
  expect(done.nextLessonId).toBeNull();
  expect(done.completedAt).not.toBeNull();
  expect(done.modules[0]?.lessons.map((l) => l.status)).toEqual(["completed", "completed"]);
  const repeated = await progress(learner, lessonId, "completed");
  expect(repeated.body.data.completedAt).toBe(done.completedAt);
  // Hai bài và cả khoá, mỗi thứ một lần dù bấm xong lại nhiều lần.
  const earned = achievementsResponseSchema.parse(
    (await send(learner, "GET /me/achievements")).body,
  ).data;
  expect(earned.total).toBe(2 * XP.lesson + XP.course);
  expect(earned.week).toBe(earned.total);
  expect(earned.recent.map((e) => e.source).sort()).toEqual(["course", "lesson", "lesson"]);
  const badge = (code: string) => earned.badges.find((b) => b.code === code);
  expect(badge("bai-dau")?.earnedAt).not.toBeNull();
  expect(badge("cham-doc")).toMatchObject({ done: 2, need: 20, earnedAt: null });

  expect((await progress(learner, lessonId, "not_started")).status).toBe(422);
  expect((await send(student, "GET /me/enrollments")).body.data).toEqual([]);
  const course = await send(editor, `GET /teacher/courses/${id}`);
  expect(course.body.data.learnerCount).toBe(1);
});

test("người học chỉ thấy bản đã xuất bản, kể cả khi giáo viên sửa hoặc xoá bài", async () => {
  const learner = await signUp();
  const { id, lessonId, secondId } = await liveCourse("Đang sửa dở");
  await enroll(learner, id);
  await saveLesson(editor, lessonId, "Chưa duyệt");
  await send(editor, `DELETE /teacher/lessons/${secondId}`);
  const read = async (lesson: string) => await send(learner, `GET /lessons/${lesson}`);
  expect(JSON.stringify((await read(lessonId)).body)).not.toContain("Chưa duyệt");
  expect((await read(secondId)).status).toBe(200);
  await progress(learner, lessonId, "completed");

  await move(editor, id, "publish");
  expect((await read(secondId)).status).toBe(404);
  const content = await send(learner, `GET /courses/${id}/content`);
  expect(content.body.data.modules[0].lessons).toHaveLength(1);

  await move(editor, id, "archive");
  expect((await read(lessonId)).status).toBe(404);
  expect((await send(learner, "GET /me/enrollments")).body.data).toEqual([]);
});
