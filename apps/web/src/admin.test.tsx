import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { calls, fail, level, ok, open, press, session, type, uid } from "./testing.tsx";

// jsdom chưa có hộp thoại gốc.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false;
};
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const student = {
  educationLevel: level,
  grade: 8,
  publicNickname: "Mèo Code",
  showOnLeaderboard: true,
};
const nam = {
  id: uid(20),
  email: "nam@example.test",
  displayName: "Trần Nam",
  status: "active",
  roles: ["student"],
  createdAt: "2026-12-01T01:00:00.000Z",
  lastLoginAt: null,
  avatar: null,
  emailVerified: false,
  student,
  xp: 120,
  actions: ["suspend", "roles", "adjust_xp", "send_reset", "clear_nickname"],
};
const PAGE = `/quan-tri/nguoi-dung/${nam.id}`;
const USER = `/admin/users/${nam.id}`;
const as = (role: string) => ({ "POST /auth/refresh": () => session(role) });
const admin = { ...as("admin"), [`GET ${USER}`]: () => ok(nam) };
const body = (route: string) => calls.filter((c) => c.route === route).map((c) => c.body);
const one = { meta: { page: 1, pageSize: 20, total: 1 } };

test("hỗ trợ tìm được tài khoản nhưng không vào được nhật ký", async () => {
  const router = await open("/quan-tri/nguoi-dung", {
    ...as("support"),
    "GET /admin/users?": () => ok([nam], one),
    "GET /admin/users?q=nam&role=student": () => ok([nam], one),
  });
  expect(await screen.findByRole("link", { name: "Trần Nam" })).toBeDefined();
  expect(screen.queryByRole("link", { name: "Nhật ký" })).toBeNull();
  expect(screen.queryByRole("link", { name: "Bài tập" })).toBeNull();
  type("Tên hoặc email", " nam ");
  type("Vai trò", "student");
  press("Tìm");
  await waitFor(() => expect(router.state.location.search).toBe("?q=nam&role=student"));
  await router.navigate("/quan-tri/nhat-ky");
  expect(await screen.findByText(/dành cho quản trị viên/)).toBeDefined();
});

test("học sinh không vào được khu tài khoản", async () => {
  await open("/quan-tri/nguoi-dung", as("student"));
  expect(await screen.findByText(/dành cho quản trị viên/)).toBeDefined();
});

test("khoá tài khoản phải ghi lý do", async () => {
  const locked = { ...nam, status: "suspended", actions: ["restore", "roles", "adjust_xp"] };
  await open(PAGE, { ...admin, [`PUT ${USER}/status`]: () => ok(locked) });
  fireEvent.click(await screen.findByRole("button", { name: "Khoá tài khoản" }));
  press("Khoá tài khoản");
  expect(await screen.findByText(/Ghi rõ lý do/)).toBeDefined();
  expect(body(`PUT ${USER}/status`)).toEqual([]);
  type("Lý do", "Đăng nội dung xấu");
  press("Khoá tài khoản");
  expect(await screen.findByText("Đang khoá")).toBeDefined();
  expect(body(`PUT ${USER}/status`)).toEqual([
    { status: "suspended", reason: "Đăng nội dung xấu" },
  ]);
  expect(screen.getByRole("button", { name: "Mở khoá" })).toBeDefined();
  expect(screen.queryByRole("button", { name: "Gửi thư đặt lại" })).toBeNull();
});

test("cho làm quản trị viên thì hỏi lại, bấm Thôi là không gửi", async () => {
  const saved = { ...nam, roles: ["admin", "student"] };
  await open(PAGE, { ...admin, [`PUT ${USER}/roles`]: () => ok(saved) });
  const save = await screen.findByRole<HTMLButtonElement>("button", { name: "Lưu vai trò" });
  expect(save.disabled).toBe(true);
  fireEvent.click(screen.getByRole("checkbox", { name: "Quản trị viên" }));
  fireEvent.click(save);
  fireEvent.click(await screen.findByText("Thôi"));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(body(`PUT ${USER}/roles`)).toEqual([]);
  fireEvent.click(save);
  fireEvent.click(await screen.findByText("Cho làm quản trị"));
  expect(await screen.findByText(/Đã lưu vai trò/)).toBeDefined();
  expect(body(`PUT ${USER}/roles`)).toEqual([{ roles: ["student", "admin"] }]);
});

test("điều chỉnh XP: rớt mạng rồi gửi lại vẫn cùng một mã", async () => {
  let tries = 0;
  await open(PAGE, {
    ...admin,
    [`POST ${USER}/xp`]: () => {
      if (tries++ === 0) throw new TypeError("mất mạng");
      return ok({ ...nam, xp: 100 });
    },
  });
  fireEvent.click(await screen.findByRole("button", { name: "Điều chỉnh XP" }));
  type("Số XP", "-20");
  type("Lý do", "Bài chép của bạn");
  press("Ghi điều chỉnh");
  expect(await screen.findByText(/Kiểm tra mạng/)).toBeDefined();
  press("Ghi điều chỉnh");
  expect(await screen.findByText("Đã điều chỉnh XP.")).toBeDefined();
  const [first, again] = body(`POST ${USER}/xp`) as { clientRequestId: string; points: number }[];
  expect(first).toMatchObject({ points: -20, reason: "Bài chép của bạn" });
  expect(again?.clientRequestId).toBe(first?.clientRequestId);
});

test("nhật ký viết bằng câu đọc được, tên người dùng không bị dịch nhầm", async () => {
  const entry = {
    id: uid(30),
    action: "user.suspend",
    actor: { id: uid(10), displayName: "Cô An" },
    resourceType: "user",
    resourceId: nam.id,
    resourceName: "Trần Nam",
    before: { status: "active" },
    after: { status: "suspended", reason: "draft" },
    createdAt: "2026-12-23T01:00:00.000Z",
  };
  const removed = {
    ...entry,
    id: uid(31),
    action: "bay.len-troi",
    actor: null,
    resourceType: "bay",
    resourceName: null,
    before: null,
    after: null,
  };
  await open("/quan-tri/nhat-ky?group=user", {
    ...as("admin"),
    "GET /admin/audit-logs?group=user": () => ok([entry, removed], one),
  });
  const [first, second] = await waitFor(() => {
    const rows = screen.getAllByText(/^(Khoá tài khoản|bay\.len-troi)$/);
    return rows.map((r) => r.closest("li") as HTMLElement);
  });
  expect(first?.textContent).toContain("Tình trạng: Đang dùng → Đang khoá");
  expect(first?.textContent).toContain("Lý do: draft");
  expect(within(first as HTMLElement).getByRole("link", { name: "Trần Nam" })).toBeDefined();
  expect(second?.textContent).toContain("Máy chủ");
});

test("tổng quan: nêu việc cần làm; một phần hỏng thì phần khác vẫn xem được", async () => {
  await open("/quan-tri", {
    ...as("admin"),
    "GET /teacher/desk": () =>
      ok({ grading: 3, courses: 0, problems: 0, scratch: 0, quizzes: 0, documents: 0 }),
    "GET /admin/judge": () =>
      ok({
        checkedAt: "2026-12-23T01:00:00.000Z",
        online: false,
        queues: null,
        submissions: { queued: 2, running: 0, oldestAt: null },
        lastHour: { judged: 0, typicalSeconds: null },
        pending: [],
        broken: [],
        brokenTotal: 0,
      }),
    "GET /admin/report?days=30": () => fail(500, "INTERNAL"),
    "GET /admin/audit-logs?": () => ok([], one),
    "GET /submissions?": () =>
      ok(
        [
          {
            id: uid(50),
            problem: { slug: "tong", title: "Tổng hai số" },
            languageCode: "python3",
            status: "FINAL",
            verdict: "WRONG_ANSWER",
            score: 0,
            executionTimeMs: 5,
            memoryKb: 900,
            submittedAt: "2026-12-23T01:00:00.000Z",
            mine: false,
            canView: true,
            problemOpen: true,
            student: { id: uid(19), name: "Trần Nam" },
            source: "practice",
            classroom: null,
          },
        ],
        one,
      ),
  });
  const task = await screen.findByRole("link", { name: "3 dự án Scratch chờ chấm" });
  expect(task.getAttribute("href")).toBe("/soan/cham");
  expect(screen.getByText(/Máy chấm đang nghỉ\. Bài nộp vẫn được giữ/)).toBeDefined();
  const student = await screen.findByRole("link", { name: "Trần Nam" });
  expect(student.getAttribute("href")).toBe(`/tin-hoc/bai-nop/${uid(50)}`);
});

test("người hỗ trợ vào khu quản trị thì tới thẳng danh sách tài khoản", async () => {
  await open("/quan-tri", { ...as("support"), "GET /admin/users?": () => ok([nam], one) });
  expect(await screen.findByRole("link", { name: "Trần Nam" })).toBeDefined();
});

test("mã tài khoản lạ thì nói không có, không báo lỗi mạng", async () => {
  await open(PAGE, { ...as("admin"), [`GET ${USER}`]: () => fail(404, "NOT_FOUND") });
  expect(await screen.findByText("Không có tài khoản này")).toBeDefined();
});

test("số liệu: chưa có ai thì ghi chưa có chứ không ra phần trăm vô nghĩa", async () => {
  const none = {
    newStudents: 0,
    startedStudents: 0,
    activeStudents: 0,
    returningStudents: 0,
    lessonsCompleted: 0,
    enrollments: 0,
    coursesCompleted: 0,
    submissions: 0,
    judged: 0,
    broken: 0,
    typicalSeconds: null,
    slowSeconds: null,
    scratchSubmissions: 0,
    activeClassrooms: 0,
    examSeats: 0,
    examsTaken: 0,
  };
  const current = { ...none, newStudents: 4, startedStudents: 3, slowSeconds: 2.5 };
  await open("/quan-tri/so-lieu?ngay=7", {
    ...as("admin"),
    "GET /admin/report?days=7": () =>
      ok({
        from: "2026-12-16T01:00:00.000Z",
        to: "2026-12-23T01:00:00.000Z",
        current,
        previous: none,
        daily: [
          { day: "2026-12-22", submissions: 0, activeStudents: 0, newStudents: 0 },
          { day: "2026-12-23", submissions: 12, activeStudents: 3, newStudents: 1 },
        ],
      }),
  });
  const row = await screen.findByRole("row", { name: /Em mới đã bắt đầu học/ });
  expect(
    within(row)
      .getAllByRole("cell")
      .map((c) => c.textContent),
  ).toEqual(["75%", "Chưa có"]);
  expect(screen.getByText("2,5 giây")).toBeTruthy();
  const day = screen.getByRole("row", { name: /^23\/12/, hidden: true });
  expect(day.textContent).toBe("23/121231");
});

test("xoá tài khoản: phải gõ email, gửi đúng một lần rồi hết thao tác", async () => {
  await open(PAGE, {
    ...as("admin"),
    [`GET ${USER}`]: () => ok({ ...nam, actions: [...nam.actions, "erase"] }),
    [`POST ${USER}/erase`]: () =>
      ok({
        ...nam,
        displayName: "Tài khoản đã xoá",
        status: "deleted",
        student: null,
        actions: [],
      }),
  });
  fireEvent.click(await screen.findByRole("button", { name: "Xoá tài khoản" }));
  press("Xoá hẳn");
  expect(await screen.findByText("Gõ lại email của tài khoản này")).toBeDefined();
  expect(body(`POST ${USER}/erase`)).toHaveLength(0);
  type("Gõ lại email của tài khoản", nam.email);
  type("Lý do", "Phụ huynh yêu cầu");
  press("Xoá hẳn");
  expect(await screen.findByText("Đã xoá tài khoản.")).toBeDefined();
  expect(body(`POST ${USER}/erase`)).toEqual([{ email: nam.email, reason: "Phụ huynh yêu cầu" }]);
  expect(screen.queryByRole("button", { name: "Xoá tài khoản" })).toBeNull();
});
