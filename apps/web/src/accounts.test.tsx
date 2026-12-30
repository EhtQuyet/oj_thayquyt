import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { calls, level, ok, open, press, session, type, uid } from "./testing.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const room = {
  id: uid(21),
  name: "Lớp 4A",
  description: "",
  subject: "informatics",
  grade: null,
  teacher: "Cô An",
  status: "active",
  memberCount: 1,
  joinCode: "ABCD2345",
  members: [{ id: uid(12), displayName: "Trần Bình", username: "binht" }],
  schedules: [],
  assignments: [],
  exams: [],
  cells: [],
};
const made = { id: uid(13), displayName: "Lê Hà", username: "hal", password: "meo-cam-12345" };
const ROOM = `/teacher/classrooms/${uid(21)}`;

test("dán bảng Excel, tạo tài khoản, hiện mật khẩu một lần và nhắc khi rời trang", async () => {
  await open(`/soan/lop/${uid(21)}/tai-khoan`, {
    "POST /auth/refresh": () => session("teacher"),
    [`GET ${ROOM}`]: () => ok(room),
    [`POST ${ROOM}/accounts`]: () => ok([made]),
  });
  const box = await screen.findByLabelText<HTMLTextAreaElement>("Họ tên, mỗi em một dòng");
  fireEvent.paste(box, {
    clipboardData: {
      getData: () => "STT\tHọ và tên\tNgày sinh\n1\tLê Hà\t1/1/2016\n2\tTrần Bình\t2/2/2016",
    },
  });
  expect(box.value).toBe("Lê Hà\nTrần Bình");
  expect(screen.getByText(/Trong lớp đã có bạn trùng tên: Trần Bình/)).toBeDefined();
  type("Họ tên, mỗi em một dòng", "Lê Hà");
  press("Tạo 1 tài khoản");
  expect(await screen.findByText("Chọn cấp học")).toBeDefined();
  fireEvent.click(screen.getByLabelText(level.name));
  type("Lớp", "6");
  press("Tạo 1 tài khoản");

  expect(await screen.findByRole("heading", { name: "Đã tạo 1 tài khoản" })).toBeDefined();
  expect(calls.at(-1)?.body).toEqual({ names: ["Lê Hà"], educationLevel: "thcs", grade: 6 });
  expect(screen.getAllByText("meo-cam-12345")).toHaveLength(2);
  // Chỗ chặn rời trang chỉ có sau khi React chạy xong effect.
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  fireEvent.click(screen.getByRole("link", { name: "Về trang lớp" }));
  expect(await screen.findByText("Chưa in cũng chưa tải danh sách")).toBeDefined();
});

test("cấp lại mật khẩu chỉ có ở tài khoản do lớp tạo", async () => {
  const lan = { id: uid(14), displayName: "Em Lan", username: null };
  await open(`/soan/lop/${uid(21)}?muc=lop`, {
    "POST /auth/refresh": () => session("teacher"),
    [`GET ${ROOM}`]: () => ok({ ...room, members: [...room.members, lan] }),
    [`POST ${ROOM}/members/${uid(12)}/password`]: () => ok({ ...made, displayName: "Trần Bình" }),
  });
  fireEvent.click(await screen.findByRole("button", { name: "Mật khẩu: Trần Bình" }));
  expect(screen.queryByRole("button", { name: "Mật khẩu: Em Lan" })).toBeNull();
  press("Cấp lại");
  expect(await screen.findByText("Mật khẩu mới của Trần Bình")).toBeDefined();
});

test("mật khẩu tạm: trang nào cũng dẫn về chỗ đặt mật khẩu, xong mới vào học", async () => {
  const user = {
    id: uid(15),
    email: null,
    username: "hal",
    mustChangePassword: true,
    emailVerified: false,
    emailNotices: true,
    avatar: null,
    displayName: "Lê Hà",
    roles: ["student"],
    student: null,
  };
  const router = await open("/khoa-hoc", {
    "POST /auth/refresh": () => ok({ accessToken: "t", user }),
    "POST /me/password": () =>
      ok({ accessToken: "t2", user: { ...user, mustChangePassword: false } }),
    "GET /me/enrollments": () => ok([]),
    "GET /me/problems": () => ok([]),
    "GET /me/classrooms": () => ok([]),
    "GET /me/assignments": () => ok([]),
    "GET /me/achievements": () => ok({ xp: 0, badges: [], recent: [] }),
    "GET /catalog/subjects": () => ok([]),
  });
  expect(await screen.findByRole("heading", { name: "Chào Lê Hà" })).toBeDefined();
  expect(router.state.location.pathname).toBe("/doi-mat-khau");
  expect(calls.map((c) => c.route)).toEqual(["POST /auth/refresh", "GET /catalog/subjects"]);
  expect(screen.queryByLabelText("Mật khẩu đang dùng")).toBeNull();
  type("Mật khẩu mới", "con-meo-nho");
  press("Lưu và vào học");
  await waitFor(() => expect(router.state.location.pathname).toBe("/"));
  expect(calls.find((c) => c.route === "POST /me/password")?.body).toEqual({
    password: "con-meo-nho",
  });
});
