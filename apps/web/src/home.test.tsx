import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { fail, level, ok, open, press, session, uid } from "./testing.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const row = (rank: number, nickname: string, xp: number) => ({
  rank,
  nickname,
  bugColor: "tim",
  level,
  xp,
  me: false,
});
const board = (rows: unknown[]) => () => ok({ since: null, rows, me: null });

test("khách thấy năm kiểu lỗi: chọn kiểu nào hiện dòng sai của kiểu đó", async () => {
  await open("/", {});
  expect(screen.getByRole("link", { name: "Tạo tài khoản" })).toBeDefined();
  expect(screen.queryByText("Dẫn đầu tuần này")).toBeNull();
  expect(screen.getByText("Lỗi nằm ở dòng 1")).toBeDefined();
  fireEvent.click(screen.getByRole("radio", { name: /Chạy quá lâu/ }));
  expect(screen.getByText("Lỗi nằm ở dòng 3")).toBeDefined();
  expect(document.querySelector('[data-dong="loi"]')?.textContent).toContain("i <= n");
});

test("học sinh thấy bài tiếp theo và ba bạn dẫn đầu tuần", async () => {
  await open("/", {
    "POST /auth/refresh": () => session("student"),
    "GET /me/assignments": () => ok([]),
    "GET /leaderboards": board([
      row(1, "Mây", 90),
      row(2, "Trà", 50),
      row(2, "Gấu", 50),
      row(4, "Kẹo", 10),
    ]),
    "GET /me/enrollments": () =>
      ok([
        {
          courseId: uid(20),
          slug: "cpp",
          title: "C++ cơ bản",
          educationLevel: level,
          nextLessonId: uid(22),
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
  const podium = await screen.findByRole("list", { name: "Ba hạng đầu" });
  expect(
    within(podium)
      .getAllByRole("listitem")
      .map((li) => li.lastElementChild?.textContent),
  ).toEqual(["Hạng 1", "Hạng 2", "Hạng 2"]);
  expect(screen.queryByText("Kẹo")).toBeNull();
  expect(screen.queryByRole("link", { name: "Quản lý" })).toBeNull();
});

test("giáo viên thấy việc đang chờ, dẫn vào khu quản lý có số ở từng mục", async () => {
  const router = await open("/", {
    "POST /auth/refresh": () => session("teacher"),
    "GET /leaderboards": board([]),
    "GET /teacher/desk": () => ok({ grading: 3, courses: 0, problems: 0, scratch: 0 }),
    "GET /teacher/classes": () => ok([]),
  });
  expect(await screen.findByRole("link", { name: /3\s*dự án Scratch chờ chấm/ })).toBeDefined();
  expect(await screen.findByText(/bục còn trống/)).toBeDefined();
  fireEvent.click(screen.getByRole("link", { name: "Vào khu quản lý" }));
  expect(router.state.location.pathname).toBe("/soan/lop");
  const desk = await screen.findByRole("navigation", { name: "Quản lý" });
  const grade = await within(desk).findByRole("link", { name: /3 dự án Scratch chờ chấm/ });
  expect(grade.getAttribute("href")).toBe("/soan/cham");
  expect(within(desk).getByRole("link", { name: "Lớp" }).getAttribute("aria-current")).toBe("page");
  expect(within(desk).queryByRole("link", { name: "Tài khoản" })).toBeNull();
});

test("menu tài khoản: mở bằng tên, Escape thì đóng", async () => {
  await open("/", {
    "POST /auth/refresh": () => session("student"),
    "GET /me/assignments": () => ok([]),
    "GET /me/enrollments": () => ok([]),
    "GET /leaderboards": () => fail(503, "SERVICE_UNAVAILABLE"),
    "GET /me/notifications": () => ok([], { meta: { unread: 2 } }),
  });
  expect(await screen.findByRole("link", { name: "Thông báo, 2 chưa đọc" })).toBeDefined();
  expect(screen.queryByRole("link", { name: "Hồ sơ" })).toBeNull();
  press("Cô An");
  expect(screen.getByRole("link", { name: "Hồ sơ" })).toBeDefined();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("link", { name: "Hồ sơ" })).toBeNull();
});
