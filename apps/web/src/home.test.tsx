import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { calls, fail, level, ok, open, press, progress, session, uid } from "./testing.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const row = (rank: number, nickname: string, xp: number) => ({
  rank,
  nickname,
  bugColor: "tim",
  avatar: null,
  level,
  xp,
  rating: null,
  solved: 0,
  streak: 0,
  bestStreak: 0,
  me: false,
});
const problem = (slug: string, title: string) => ({
  slug,
  title,
  difficulty: "basic",
  languages: ["cpp17", "python3"],
  topics: ["loop"],
  triers: 0,
  solvers: 0,
});
const board = (rows: unknown[]) => () => ok({ since: null, rows, me: null });

test("khách thấy năm kiểu lỗi: chọn kiểu nào hiện dòng sai của kiểu đó", async () => {
  await open("/tin-hoc", {});
  expect(screen.getByRole("link", { name: "Tạo tài khoản" })).toBeDefined();
  expect(screen.queryByText("Dẫn đầu tuần này")).toBeNull();
  expect(screen.getByText("Lỗi nằm ở dòng 1")).toBeDefined();
  fireEvent.click(screen.getByRole("radio", { name: /Chạy quá lâu/ }));
  expect(screen.getByText("Lỗi nằm ở dòng 3")).toBeDefined();
  expect(document.querySelector('[data-dong="loi"]')?.textContent).toContain("i <= n");
});

test("học sinh thấy bài tiếp theo, mục tiêu hôm nay và năm bạn dẫn đầu", async () => {
  await open("/tin-hoc", {
    "POST /auth/refresh": () => session("student"),
    "GET /me/assignments": () => ok([]),
    "GET /leaderboards": board([
      row(1, "Mây", 90),
      row(2, "Trà", 50),
      row(2, "Gấu", 50),
      row(4, "Kẹo", 10),
      row(5, "Bơ", 8),
      row(6, "Na", 5),
    ]),
    "GET /leaderboards?by=rating": board([{ ...row(1, "Na", 300), rating: 1534 }]),
    "GET /me/problems": () => ok([{ slug: "tong", solved: true, best: 100, topics: ["branch"] }]),
    "GET /me/problems/next": () =>
      ok({ ...problem("lap", "Đếm tới n"), topic: "loop", why: "next" }),
    "GET /problems?topic=loop": () =>
      ok([problem("lap", "Đếm tới n"), problem("sao", "In hình sao")], {
        meta: { page: 1, pageSize: 20, total: 2 },
      }),
    "GET /problems?": () =>
      ok([problem("tong", "Tổng hai số"), problem("max", "Số lớn nhất")], {
        meta: { page: 1, pageSize: 20, total: 2 },
      }),
    "GET /me/achievements": () =>
      ok({
        total: 170,
        week: 20,
        badges: [],
        recent: [
          {
            id: uid(30),
            source: "problem",
            points: 20,
            reason: "Năm nhuận",
            createdAt: "2026-12-20T00:00:00Z",
          },
        ],
      }),
    "PUT /me/daily-goal": () => ok({ ...progress, goal: 1 }),
    "GET /me/enrollments": () =>
      ok([
        {
          courseId: uid(20),
          slug: "cpp",
          title: "C++ cơ bản",
          subject: "informatics",
          grade: null,
          educationLevel: level,
          nextLessonId: uid(22),
          cover: null,
          language: "cpp",
          lastActivityAt: "2026-12-20T00:00:00Z",
          completedAt: null,
          lessons: [
            { id: uid(21), title: "Biến", status: "completed" },
            { id: uid(22), title: "Vòng lặp", status: "not_started" },
          ],
        },
      ]),
  });
  const go = await screen.findByRole("link", { name: "Học tiếp" });
  expect(go.getAttribute("href")).toBe(`/hoc/${uid(20)}/${uid(22)}`);
  const top = await screen.findByRole("list", { name: "Năm hạng đầu" });
  expect(within(top).getAllByRole("listitem")).toHaveLength(5);
  expect(screen.queryByText("Na")).toBeNull();
  fireEvent.click(screen.getByRole("radio", { name: "Rating" }));
  expect(await screen.findByText("1534")).toBeDefined();

  expect(screen.getByRole("heading", { name: "Hôm nay: 1 trên 2 việc" })).toBeDefined();
  expect(screen.getByRole("list", { name: "14 ngày gần đây" }).children).toHaveLength(14);

  expect(screen.getByRole("link", { name: "Làm bài này" }).getAttribute("href")).toBe(
    "/tin-hoc/luyen-tap/lap",
  );
  // Gợi ý thêm: bỏ bài đang được mời làm và bài đã giải.
  const more = within(await screen.findByRole("region", { name: "Bài nên thử" }));
  expect(more.getAllByRole("listitem").map((li) => li.querySelector("a")?.textContent)).toEqual([
    "In hình sao",
    "Số lớn nhất",
  ]);
  expect(
    within(screen.getByRole("region", { name: "Em vừa làm" })).getByText("+20 XP"),
  ).toBeDefined();

  fireEvent.change(screen.getByLabelText("Mục tiêu mỗi ngày"), { target: { value: "1" } });
  expect(await screen.findByRole("heading", { name: "Xong mục tiêu hôm nay" })).toBeDefined();
  expect(calls.at(-1)?.body).toEqual({ goal: 1 });
  expect(screen.queryByRole("link", { name: "Quản lý" })).toBeNull();
});

test("giáo viên thấy việc đang chờ, dẫn vào khu quản lý có số ở từng mục", async () => {
  const router = await open("/tin-hoc", {
    "POST /auth/refresh": () => session("teacher"),
    "GET /leaderboards": board([]),
    "GET /teacher/desk": () =>
      ok({ grading: 3, courses: 0, problems: 0, scratch: 0, quizzes: 0, documents: 0 }),
    "GET /teacher/classes": () => ok([]),
  });
  expect(await screen.findByRole("link", { name: /3\s*dự án Scratch chờ chấm/ })).toBeDefined();
  expect(await screen.findByText(/bảng còn trống/)).toBeDefined();
  fireEvent.click(screen.getByRole("link", { name: "Vào khu quản lý" }));
  expect(router.state.location.pathname).toBe("/soan/lop");
  const desk = await screen.findByRole("navigation", { name: "Quản lý" });
  const grade = await within(desk).findByRole("link", { name: /3 dự án Scratch chờ chấm/ });
  expect(grade.getAttribute("href")).toBe("/soan/cham");
  expect(within(desk).getByRole("link", { name: "Lớp" }).getAttribute("aria-current")).toBe("page");
  expect(within(desk).queryByRole("link", { name: "Tài khoản" })).toBeNull();
});

test("nhiệm vụ hôm nay: xong thì nhận xu ngay ở trang chủ", async () => {
  const home = (claimed: boolean) =>
    ok({
      coins: claimed ? 10 : 0,
      pets: [],
      items: [],
      tasks: [
        { task: "level", done: 0, claimed: false },
        { task: "clean", done: 2, claimed: false },
        { task: "study", done: 1, claimed },
      ],
      asleep: false,
    });
  await open("/tin-hoc", {
    "POST /auth/refresh": () => session("student"),
    "GET /me/assignments": () => ok([]),
    "GET /me/enrollments": () => ok([]),
    "GET /me/pets": () => home(false),
    "POST /me/pets/tasks": () => home(true),
  });
  const today = within(await screen.findByRole("region", { name: "Nhiệm vụ hôm nay" }));
  // Chỉ việc đã xong mới có nút nhận.
  expect(today.getAllByRole("button")).toHaveLength(1);
  fireEvent.click(today.getByRole("button", { name: "Nhận 10 xu" }));
  expect(await today.findByText("Đã nhận")).toBeDefined();
  expect(calls.at(-1)?.body).toEqual({ task: "study" });
  expect(screen.getByText("10 xu", { selector: ".tq-dai-game *" })).toBeDefined();
});

test("menu tài khoản: mở bằng tên, Escape thì đóng", async () => {
  await open("/tin-hoc", {
    "POST /auth/refresh": () => session("student"),
    "GET /me/assignments": () => ok([]),
    "GET /me/enrollments": () => ok([]),
    "GET /leaderboards": () => fail(503, "SERVICE_UNAVAILABLE"),
    "GET /me/notifications": () => ok([], { meta: { unread: 2 } }),
  });
  expect(await screen.findByRole("button", { name: "Thông báo, 2 chưa đọc" })).toBeDefined();
  expect(screen.queryByRole("link", { name: "Hồ sơ" })).toBeNull();
  press("Cô An");
  expect(screen.getByRole("link", { name: "Hồ sơ" })).toBeDefined();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("link", { name: "Hồ sơ" })).toBeNull();
});
