import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { calls, fail, level, ok, open, press, session, subjects, type, uid } from "./testing.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const summary = {
  slug: "nhap-mon-cpp",
  title: "Nhập môn C++",
  summary: "Viết chương trình đầu tiên",
  cover: null,
  subject: "informatics",
  grade: null,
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
  subject: "informatics",
  grade: null,
  educationLevel: level,
  author: "Cô An",
  liveVersion: null,
  learnerCount: 0,
  updatedAt: "2026-12-23T00:00:00.000Z",
  summary: "Tóm tắt",
  cover: null,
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
  files: {},
  course: { id: course.id, title: course.title, subject: "informatics" },
  editable: true,
};

test("danh mục: tìm kiếm ghi vào địa chỉ trang, không thấy thì có lối bỏ lọc", async () => {
  const meta = { page: 1, pageSize: 12, total: 1 };
  const router = await open("/khoa-hoc", {
    "GET /catalog/courses?": () => ok([summary], { meta }),
    "GET /catalog/courses?language=python&q=xyz": () => ok([], { meta: { ...meta, total: 0 } }),
  });
  const book = await screen.findByRole("link", { name: /Nhập môn C\+\+/ });
  expect(book.getAttribute("href")).toBe("/khoa-hoc/nhap-mon-cpp");
  expect(screen.getByText("2 bài")).toBeDefined();
  expect(screen.getByText("1 giờ 15 phút")).toBeDefined();
  expect(screen.queryByRole("link", { name: "Soạn bài" })).toBeNull();

  type("Tên khoá học", "xyz");
  type("Ngôn ngữ", "python");
  press("Tìm");
  expect(await screen.findByRole("link", { name: "Xem tất cả khoá học" })).toBeDefined();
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

test("soạn bài: đổi chỗ khối, bỏ khối rồi lấy lại đúng chỗ", async () => {
  await open(`/soan/bai/${lesson.id}`, {
    "POST /auth/refresh": () => session("teacher"),
    [`GET /teacher/lessons/${lesson.id}`]: () => ok(lesson),
  });
  await screen.findByRole("button", { name: "Ghép khối Đoạn văn" });
  press("Ghép khối Tiêu đề nhỏ");
  press("Ghép khối Đoạn code");
  const names = () =>
    screen.getAllByRole("heading", { level: 3, name: /^Khối/ }).map((h) => h.textContent);
  expect(names()).toEqual(["Khối 1: Tiêu đề nhỏ", "Khối 2: Đoạn code"]);
  press("Đưa khối 2 lên");
  expect(names()).toEqual(["Khối 1: Đoạn code", "Khối 2: Tiêu đề nhỏ"]);
  press("Bỏ khối 1");
  expect(names()).toEqual(["Khối 1: Tiêu đề nhỏ"]);
  press("Lấy lại");
  expect(names()).toEqual(["Khối 1: Đoạn code", "Khối 2: Tiêu đề nhỏ"]);
});

test("soạn bài: xem trước ngay, báo lỗi đúng khối, lưu đúng dữ liệu", async () => {
  const route = `PUT /teacher/lessons/${lesson.id}`;
  await open(`/soan/bai/${lesson.id}`, {
    "POST /auth/refresh": () => session("teacher"),
    [`GET /teacher/lessons/${lesson.id}`]: () => ok(lesson),
    [route]: () => ok(lesson),
  });
  await screen.findByRole("button", { name: "Ghép khối Đoạn văn" });
  press("Ghép khối Đoạn văn");
  press("Ghép khối Video");
  type("Nội dung đoạn văn", "Biến là một cái hộp <b>");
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
  subject: "informatics",
  grade: null,
  educationLevel: level,
  nextLessonId: next,
  cover: null,
  language: "cpp",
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
  files: {},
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
  type("Email hoặc tên tài khoản", "gv@example.test");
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

test("chọn môn rồi vào khu của môn: khoá còn dở đứng đầu", async () => {
  const enrollment = (title: string, next: string | null) => ({
    courseId: next ? course.id : uid(21),
    slug: title,
    title,
    subject: "math",
    grade: null,
    educationLevel: level,
    nextLessonId: next,
    cover: null,
    language: "cpp",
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
    "GET /me/assignments": () => ok([]),
    "GET /catalog/courses?subject=math": () =>
      ok([], { meta: { page: 1, pageSize: 12, total: 0 } }),
    "GET /practice?subject=math": () => ok([]),
    "GET /catalog/documents?subject=math": () => ok([]),
  };
  const resume = `/hoc/${course.id}/${second}`;
  // Trang chọn môn: mỗi môn một thẻ, khoá còn dở nằm trong khu của môn.
  const router = await open("/", handlers);
  await screen.findByRole("heading", { level: 1, name: "Hôm nay học môn nào?" });
  expect(screen.queryByText("Khoá còn dở")).toBeNull();
  expect(screen.getAllByText("4 môn đang mở:")).toHaveLength(2);
  const main = within(screen.getByRole("main"));
  // Thẻ chỉ có tên môn, dòng giới thiệu nằm ở trang của môn.
  expect(main.queryByText("Đại số, hình học")).toBeNull();
  expect(main.getAllByText("Sắp có bài")).toHaveLength(2);
  fireEvent.click(main.getByRole("link", { name: "Toán" }));

  expect(await screen.findByRole("heading", { level: 1, name: "Toán" })).toBeDefined();
  expect(router.state.location.pathname).toBe("/toan");
  expect(screen.queryByText("4 môn đang mở:")).toBeNull();
  expect(await screen.findByRole("heading", { name: "Khoá còn dở" })).toBeDefined();
  expect(screen.getByRole("link", { name: "Học tiếp" }).getAttribute("href")).toBe(resume);
  expect(screen.getByText("Đã xong cả 2 bài")).toBeDefined();
  cleanup();

  list = [];
  await open("/toan", handlers);
  expect(await screen.findByRole("heading", { level: 1, name: "Toán" })).toBeDefined();
  expect(screen.queryByRole("link", { name: "Học tiếp" })).toBeNull();
});

test("đường dẫn cũ của Tin học chuyển vào khu của môn, môn không có thì báo không tìm thấy", async () => {
  const router = await open("/luyen-tap?topic=loop", { "GET /problems?topic=loop": () => ok([]) });
  await waitFor(() => expect(router.state.location.pathname).toBe("/tin-hoc/luyen-tap"));
  expect(router.state.location.search).toBe("?topic=loop");
  cleanup();
  await open("/am-nhac", {});
  expect(await screen.findByRole("link", { name: "Về trang chủ" })).toBeDefined();
});

test("menu tài khoản: học sinh chỉ có hồ sơ và chọn môn, quản trị có thêm trang quản trị", async () => {
  const names = () => within(screen.getByRole("navigation", { name: "Chính" }));
  const base = { "GET /me/enrollments": () => ok([]), "GET /me/assignments": () => ok([]) };
  await open("/", { ...base, "POST /auth/refresh": () => session("student") });
  press("Cô An");
  expect(names().getByRole("link", { name: "Hồ sơ" })).toBeDefined();
  expect(names().getAllByRole("link", { name: "Chọn môn học" })[0]?.getAttribute("href")).toBe("/");
  expect(names().queryByRole("link", { name: "Trang quản trị" })).toBeNull();
  cleanup();
  await open("/", { ...base, "POST /auth/refresh": () => session("admin") });
  press("Cô An");
  expect(names().getByRole("link", { name: "Trang quản trị" }).getAttribute("href")).toBe(
    "/quan-tri",
  );
});

test("quản trị bật tắt môn ngay trong bảng, Tin học luôn mở", async () => {
  await open("/quan-tri/mon-hoc", {
    "POST /auth/refresh": () => session("admin"),
    "PUT /admin/subjects/math": (body) =>
      ok(subjects.map((s) => (s.subject === "math" ? { ...s, ...(body as object) } : s))),
  });
  const math = () => screen.getByRole("switch", { name: "Mở môn Toán" });
  expect(
    (await screen.findByRole("switch", { name: "Mở môn Tin học" })).hasAttribute("disabled"),
  ).toBe(true);
  expect(math().getAttribute("aria-checked")).toBe("true");
  fireEvent.click(math());
  await waitFor(() => expect(math().getAttribute("aria-checked")).toBe("false"));
  expect(calls.at(-1)?.body).toEqual({
    name: "Toán",
    slug: "toan",
    summary: "Đại số, hình học",
    color: "blue",
    icon: "book",
    mark: "",
    open: false,
  });
  // Ẩn rồi thì hết lối vào khu của môn.
  expect(screen.queryByRole("link", { name: "Xem: Toán" })).toBeNull();
});

test("quản trị thêm môn mới: đường dẫn tự gợi ý, lưu xong có trong danh sách", async () => {
  const created = { ...subjects[3], subject: "music", name: "Âm nhạc", slug: "am-nhac" };
  await open("/quan-tri/mon-hoc", {
    "POST /auth/refresh": () => session("admin"),
    "POST /admin/subjects": () => ok([...subjects, created]),
  });
  fireEvent.click(await screen.findByRole("button", { name: "Thêm môn" }));
  type("Tên môn", "Âm nhạc");
  expect(screen.getByLabelText<HTMLInputElement>("Đường dẫn").value).toBe("am-nhac");
  fireEvent.click(
    within(screen.getByRole("form", { name: "Môn mới" })).getByRole("button", { name: "Thêm môn" }),
  );
  expect(await screen.findByText("Âm nhạc")).toBeDefined();
  expect(calls.find((c) => c.route === "POST /admin/subjects")?.body).toMatchObject({
    name: "Âm nhạc",
    slug: "am-nhac",
  });
});

test("khu của Toán: menu riêng, luyện trắc nghiệm, khách được mời đăng nhập", async () => {
  const quiz = {
    id: uid(61),
    title: "Phân số",
    subject: "math",
    grade: 6,
    questionCount: 10,
    points: 10,
    durationMinutes: null,
    mine: null,
  };
  const router = await open("/toan/luyen-tap", {
    "GET /catalog/practice?subject=math": () => ok([quiz]),
  });
  expect(await screen.findByText("Phân số")).toBeDefined();
  const menu = within(screen.getByRole("navigation", { name: "Chính" }));
  expect(menu.queryByRole("link", { name: "Scratch" })).toBeNull();
  expect(menu.getByRole("link", { name: "Tài liệu" }).getAttribute("href")).toBe("/toan/tai-lieu");
  fireEvent.click(screen.getByRole("button", { name: "Làm bài: Phân số" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/dang-nhap"));
  expect(router.state.location.state).toEqual({ from: "/toan/luyen-tap" });
});

test("trang quản lý không có menu học, chọn môn thì ẩn mục riêng của Tin học", async () => {
  await open("/soan/tai-lieu", {
    "POST /auth/refresh": () => session("teacher"),
    "GET /teacher/documents": () => ok([]),
  });
  const side = within(await screen.findByRole("navigation", { name: "Quản lý" }));
  expect(side.getByRole("link", { name: "Bài tập code" })).toBeDefined();
  const top = within(screen.getByRole("navigation", { name: "Chính" }));
  expect(top.queryByRole("link", { name: "Luyện tập" })).toBeNull();
  press("Cô An");
  expect(top.getByRole("link", { name: "Trang học tập" }).getAttribute("href")).toBe("/");
  fireEvent.change(side.getByLabelText("Đang soạn môn"), { target: { value: "math" } });
  expect(side.queryByRole("link", { name: "Bài tập code" })).toBeNull();
  expect(side.getByRole("link", { name: "Trắc nghiệm" })).toBeDefined();
  fireEvent.change(side.getByLabelText("Đang soạn môn"), { target: { value: "" } });
});
