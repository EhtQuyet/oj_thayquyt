import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { restoreSession } from "./lib/session.ts";
import { routes } from "./routes.tsx";

const uid = (n: number) => `0b8f6f0e-3c43-4c3b-9d53-0a4b2f7f1f${n}`;
const level = { code: "thcs", name: "THCS" };
const ok = (data: unknown, extra = {}) => Response.json({ data, ...extra });
const fail = (status: number, code: string, message = code, details: unknown[] = []) =>
  Response.json({ error: { code, message, details, requestId: "r1" } }, { status });
const session = (role: string) =>
  ok({
    accessToken: "t",
    user: {
      id: uid(10),
      email: "gv@example.test",
      displayName: "Cô An",
      roles: [role],
      student: null,
    },
  });
const summary = {
  slug: "nhap-mon-cpp",
  title: "Nhập môn C++",
  summary: "Viết chương trình đầu tiên",
  educationLevel: level,
  language: "cpp",
  difficulty: "basic",
  lessonCount: 2,
  durationMinutes: 75,
};
const course = {
  id: uid(20),
  slug: "nhap-mon-cpp",
  title: "Nhập môn C++",
  status: "draft",
  educationLevel: level,
  author: "Cô An",
  liveVersion: null,
  learnerCount: 0,
  updatedAt: "2026-12-23T00:00:00.000Z",
  summary: "Tóm tắt",
  description: "",
  outcomes: [],
  language: "cpp",
  difficulty: "basic",
  reviewNote: null,
  actions: ["submit", "archive"],
  editable: true,
  modules: [],
};
const lesson = {
  id: uid(30),
  title: "Biến",
  type: "theory",
  durationMinutes: 10,
  content: { blocks: [] },
  course: { id: course.id, title: course.title },
  editable: true,
};

type Handler = (body: unknown) => Response;
let calls: { route: string; body: unknown }[] = [];
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function open(path: string, handlers: Record<string, Handler>) {
  calls = [];
  const all: Record<string, Handler> = {
    "POST /auth/refresh": () => fail(401, "UNAUTHENTICATED"),
    "GET /catalog/education-levels": () => ok([{ id: uid(11), ...level }]),
    ...handlers,
  };
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const route = `${init.method} ${url.replace("/api/v1", "")}`;
    const body: unknown = typeof init.body === "string" ? JSON.parse(init.body) : undefined;
    calls.push({ route, body });
    const handler = all[route];
    if (!handler) throw new Error(`Test chưa khai báo ${route}`);
    return handler(body);
  });
  await restoreSession();
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

test("danh mục: tìm kiếm ghi vào địa chỉ trang, không thấy thì có lối bỏ lọc", async () => {
  const meta = { page: 1, pageSize: 12, total: 1 };
  const router = await open("/khoa-hoc", {
    "GET /catalog/courses?": () => ok([summary], { meta }),
    "GET /catalog/courses?language=python&q=xyz": () => ok([], { meta: { ...meta, total: 0 } }),
  });
  const book = await screen.findByRole("link", { name: /Nhập môn C\+\+/ });
  expect(book.getAttribute("href")).toBe("/khoa-hoc/nhap-mon-cpp");
  expect(screen.getByText("2 bài, khoảng 1 giờ 15 phút")).toBeDefined();
  expect(screen.queryByRole("link", { name: "Soạn bài" })).toBeNull();

  type("Tên khoá học", "xyz");
  type("Ngôn ngữ", "python");
  press("Tìm");
  expect(await screen.findByRole("link", { name: "Bỏ hết bộ lọc" })).toBeDefined();
  expect(router.state.location.search).toBe("?q=xyz&language=python");
});

test("khoá không tồn tại có trang riêng, khác với lỗi mạng", async () => {
  await open("/khoa-hoc/la", { "GET /catalog/courses/la": () => fail(404, "NOT_FOUND") });
  expect(await screen.findByRole("heading", { name: "Không có khoá học này" })).toBeDefined();
});

test("học sinh mở khu soạn thì được chỉ sang khoá học", async () => {
  await open("/soan", { "POST /auth/refresh": () => session("student") });
  expect(await screen.findByRole("heading", { name: "Khu này dành cho giáo viên" })).toBeDefined();
  expect(calls.some((c) => c.route.includes("/teacher"))).toBe(false);
});

test("gửi duyệt khoá thiếu nội dung: hiện đủ danh sách chỗ thiếu; sửa chưa lưu thì không gửi được", async () => {
  await open(`/soan/khoa/${course.id}`, {
    "POST /auth/refresh": () => session("teacher"),
    [`GET /teacher/courses/${course.id}`]: () => ok(course),
    [`POST /teacher/courses/${course.id}/transition`]: () =>
      fail(422, "COURSE_NOT_READY", "Khoá học còn thiếu nội dung", [
        { path: "modules", message: "Chưa có mô tả" },
        { path: "modules", message: "Chưa có chương" },
      ]),
  });
  await screen.findByRole("button", { name: "Gửi duyệt" });
  press("Gửi duyệt");
  expect(await screen.findByText("Chưa có mô tả")).toBeDefined();
  expect(screen.getByText("Chưa có chương")).toBeDefined();

  type("Mô tả", "Khoá cho lớp 8");
  expect(screen.getByRole("button", { name: "Gửi duyệt" }).hasAttribute("disabled")).toBe(true);
});

test("soạn bài: xem trước ngay, báo lỗi đúng khối, lưu đúng dữ liệu", async () => {
  const route = `PUT /teacher/lessons/${lesson.id}`;
  await open(`/soan/bai/${lesson.id}`, {
    "POST /auth/refresh": () => session("teacher"),
    [`GET /teacher/lessons/${lesson.id}`]: () => ok(lesson),
    [route]: () => ok(lesson),
  });
  await screen.findByRole("button", { name: "Thêm đoạn văn" });
  press("Thêm đoạn văn");
  press("Thêm video YouTube");
  type("Chữ", "Biến là một cái hộp <b>");
  expect(screen.getByText("Biến là một cái hộp <b>", { selector: "p" })).toBeDefined();
  expect(screen.getByText(/1 khối chưa điền xong/)).toBeDefined();

  type("Tên video", "Biến");
  type("Liên kết YouTube", "https://vimeo.com/1");
  press("Lưu bài");
  expect(await screen.findByText("Dán liên kết của một video YouTube")).toBeDefined();
  expect(calls.some((c) => c.route === route)).toBe(false);

  type("Liên kết YouTube", "https://youtu.be/aqz-KE-bpKQ?si=x");
  press("Lưu bài");
  await waitFor(() => expect(screen.getByText("Đã lưu")).toBeDefined());
  expect(calls.find((c) => c.route === route)?.body).toEqual({
    title: "Biến",
    type: "theory",
    durationMinutes: 10,
    content: {
      blocks: [
        { type: "paragraph", text: "Biến là một cái hộp <b>" },
        { type: "video", title: "Biến", videoId: "aqz-KE-bpKQ" },
      ],
    },
  });
});

const [first, second] = [uid(41), uid(42)];
const learningCourse = (a: string, b: string, next: string | null) => ({
  courseId: course.id,
  slug: course.slug,
  title: course.title,
  educationLevel: level,
  nextLessonId: next,
  completedAt: next ? null : "2026-12-23T00:00:00.000Z",
  modules: [
    {
      id: uid(40),
      title: "Mở đầu",
      lessons: [
        { id: first, title: "Biến", type: "theory", durationMinutes: 10, status: a },
        { id: second, title: "Vòng lặp", type: "theory", durationMinutes: 10, status: b },
      ],
    },
  ],
});
const learningLesson = (id: string, title: string) => ({
  id,
  title,
  type: "theory",
  durationMinutes: 10,
  courseId: course.id,
  content: { blocks: [{ type: "paragraph", text: `Nội dung ${title}` }] },
});
const detail = {
  ...summary,
  id: course.id,
  description: "Mô tả",
  outcomes: ["Khai báo biến"],
  teacher: "Cô An",
  modules: [
    {
      id: uid(40),
      title: "Mở đầu",
      lessons: [{ id: first, title: "Biến", type: "theory", durationMinutes: 10 }],
    },
  ],
};

test("khách xem khoá được mời đăng nhập, xong thì quay lại đúng khoá đó", async () => {
  const router = await open("/khoa-hoc/nhap-mon-cpp", {
    "GET /catalog/courses/nhap-mon-cpp": () => ok(detail),
    "POST /auth/login": () => session("student"),
    [`GET /courses/${course.id}/content`]: () => fail(403, "NOT_ENROLLED"),
  });
  fireEvent.click(await screen.findByRole("link", { name: "Đăng nhập để học" }));
  type("Email", "gv@example.test");
  type("Mật khẩu", "mat-khau-thu-1");
  press("Đăng nhập");
  expect(await screen.findByRole("button", { name: "Vào học miễn phí" })).toBeDefined();
  expect(router.state.location.pathname).toBe("/khoa-hoc/nhap-mon-cpp");
  expect(screen.queryByRole("link", { name: "Biến" })).toBeNull();
});

test("học bài: mở là nhớ chỗ, học xong sang bài kế, hết bài thì báo xong khoá", async () => {
  const saved: string[] = [];
  const save = (id: string) => (body: unknown) => {
    const { status } = body as { status: string };
    saved.push(`${id === first ? 1 : 2}:${status}`);
    if (id === first) return ok(learningCourse(status, "not_started", second));
    return ok(learningCourse("completed", status, status === "completed" ? null : second));
  };
  const router = await open(`/hoc/${course.id}/${first}`, {
    "POST /auth/refresh": () => session("student"),
    [`GET /courses/${course.id}/content`]: () =>
      ok(learningCourse("not_started", "not_started", first)),
    [`GET /lessons/${first}`]: () => ok(learningLesson(first, "Biến")),
    [`GET /lessons/${second}`]: () => ok(learningLesson(second, "Vòng lặp")),
    [`PUT /lessons/${first}/progress`]: save(first),
    [`PUT /lessons/${second}/progress`]: save(second),
  });
  expect(await screen.findByText("Nội dung Biến")).toBeDefined();
  await waitFor(() => expect(saved).toEqual(["1:in_progress"]));

  press("Học xong, sang bài tiếp");
  expect(await screen.findByText("Nội dung Vòng lặp")).toBeDefined();
  expect(router.state.location.pathname).toBe(`/hoc/${course.id}/${second}`);
  await waitFor(() => expect(saved).toHaveLength(3));

  press("Học xong bài này");
  expect(await screen.findByRole("heading", { name: "Xong cả 2 bài" })).toBeDefined();
  expect(saved).toEqual(["1:in_progress", "1:completed", "2:in_progress", "2:completed"]);
});

test("trang đang học đưa khoá còn dở lên đầu; chưa có khoá nào thì chỉ sang danh mục", async () => {
  const enrollment = (title: string, next: string | null) => ({
    courseId: next ? course.id : uid(21),
    slug: title,
    title,
    educationLevel: level,
    nextLessonId: next,
    completedAt: null,
    lastActivityAt: "2026-12-23T00:00:00.000Z",
    lessons: [
      { id: first, title: "Biến", status: "completed" },
      { id: second, title: "Vòng lặp", status: next ? "not_started" : "completed" },
    ],
  });
  let list = [enrollment("Khoá đã xong", null), enrollment("Khoá còn dở", second)];
  const handlers = {
    "POST /auth/refresh": () => session("student"),
    "GET /me/enrollments": () => ok(list),
  };
  await open("/hoc", handlers);
  expect(await screen.findByRole("heading", { level: 1, name: "Khoá còn dở" })).toBeDefined();
  const next = screen.getByRole("link", { name: "Học tiếp" });
  expect(next.getAttribute("href")).toBe(`/hoc/${course.id}/${second}`);
  expect(screen.getByText("Đã xong cả 2 bài")).toBeDefined();
  cleanup();

  list = [];
  await open("/hoc", handlers);
  expect(await screen.findByRole("heading", { name: "Chưa vào khoá nào" })).toBeDefined();
});
