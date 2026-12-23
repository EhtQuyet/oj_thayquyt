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

test("mã tài khoản lạ thì nói không có, không báo lỗi mạng", async () => {
  await open(PAGE, { ...as("admin"), [`GET ${USER}`]: () => fail(404, "NOT_FOUND") });
  expect(await screen.findByText("Không có tài khoản này")).toBeDefined();
});
