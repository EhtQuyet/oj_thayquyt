import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { restoreSession } from "./lib/session.ts";
import { loadSubjects } from "./lib/subjects.ts";
import { routes } from "./routes.tsx";

const levels = [
  { id: "0b8f6f0e-3c43-4c3b-9d53-0a4b2f7f1f10", code: "thcs", name: "THCS" },
  { id: "0b8f6f0e-3c43-4c3b-9d53-0a4b2f7f1f11", code: "thpt", name: "THPT" },
];
const user = {
  id: "0b8f6f0e-3c43-4c3b-9d53-0a4b2f7f1f12",
  email: "an@example.test",
  emailVerified: false,
  emailNotices: true,
  avatar: null,
  displayName: "An",
  roles: ["student"],
  student: {
    educationLevel: levels[0],
    grade: 8,
    publicNickname: null,
    showOnLeaderboard: false,
    bugColor: "do",
    learningGoal: null,
  },
};
const fail = (status: number, code: string, message = code, details: unknown[] = []) =>
  Response.json({ error: { code, message, details, requestId: "r1" } }, { status });
const ok = (data: unknown) => Response.json({ data });
const signedIn = (token = "t1") => ok({ accessToken: token, user });

type Handler = (init: RequestInit) => Response;
let calls: { route: string; body: unknown; auth: string | undefined }[] = [];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Mặc định là khách; test ghi đè từng endpoint. */
async function open(path: string, handlers: Record<string, Handler> = {}) {
  calls = [];
  const all: Record<string, Handler> = {
    "POST /auth/refresh": () => fail(401, "UNAUTHENTICATED"),
    "GET /catalog/education-levels": () => ok(levels),
    "GET /catalog/subjects": () => ok([]),
    "GET /auth/options": () => ok({ googleClientId: "ung-dung" }),
    ...handlers,
  };
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const route = `${init.method} ${url.replace("/api/v1", "")}`;
    const headers = init.headers as Record<string, string>;
    const body: unknown = typeof init.body === "string" ? JSON.parse(init.body) : undefined;
    calls.push({ route, body, auth: headers.Authorization });
    const handler = all[route];
    if (!handler) throw new Error(`Test chưa khai báo ${route}`);
    return handler(init);
  });
  await restoreSession();
  await loadSubjects();
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const sent = (route: string) => calls.filter((c) => c.route === route);

test("đăng ký: báo lỗi tại ô, email trùng báo ngay, xong thì vào hồ sơ", async () => {
  let reply = () =>
    fail(409, "EMAIL_TAKEN", "Email này đã có tài khoản", [
      { path: "email", message: "Email này đã có tài khoản" },
    ]);
  const router = await open("/dang-ky", { "POST /auth/register": () => reply() });
  await screen.findByLabelText("Tên hiển thị");
  press("Tạo tài khoản");
  expect(await screen.findByText("Mật khẩu cần ít nhất 8 ký tự")).toBeDefined();
  expect(screen.getByText("Chọn một cấp học")).toBeDefined();
  expect(document.activeElement).toBe(screen.getByLabelText("Tên hiển thị"));
  expect(sent("POST /auth/register")).toHaveLength(0);

  type("Tên hiển thị", "An");
  type("Email", "an@example.test");
  type("Mật khẩu", "mat-khau-thu-1");
  fireEvent.click(screen.getByRole("radio", { name: "THCS" }));
  press("Tạo tài khoản");
  expect(await screen.findByText("Email này đã có tài khoản")).toBeDefined();
  expect(document.activeElement).toBe(screen.getByLabelText("Email"));

  reply = () => signedIn();
  press("Tạo tài khoản");
  expect(await screen.findByRole("heading", { name: "Hồ sơ" })).toBeDefined();
  expect(router.state.location.pathname).toBe("/ho-so");
  expect(sent("POST /auth/register")[1]?.body).toEqual({
    displayName: "An",
    email: "an@example.test",
    password: "mat-khau-thu-1",
    educationLevel: "thcs",
  });
});

test("khách mở hồ sơ thì đăng nhập xong quay lại đúng trang", async () => {
  const router = await open("/ho-so", { "POST /auth/login": () => signedIn() });
  expect(router.state.location.pathname).toBe("/dang-nhap");
  type("Email hoặc tên tài khoản", "an@example.test");
  type("Mật khẩu", "mat-khau-thu-1");
  press("Đăng nhập");
  expect(await screen.findByRole("heading", { name: "Hồ sơ" })).toBeDefined();
  expect(router.state.location.pathname).toBe("/ho-so");
});

test("đăng nhập sai thì giữ lại email", async () => {
  await open("/dang-nhap", {
    "POST /auth/login": () => fail(401, "INVALID_CREDENTIALS", "Email hoặc mật khẩu chưa đúng"),
  });
  type("Email hoặc tên tài khoản", "an@example.test");
  type("Mật khẩu", "sai");
  press("Đăng nhập");
  expect(await screen.findByText("Email hoặc mật khẩu chưa đúng")).toBeDefined();
  expect(screen.getByLabelText<HTMLInputElement>("Email hoặc tên tài khoản").value).toBe(
    "an@example.test",
  );
});

test("liên kết thiếu token hoặc đã dùng thì chỉ cách lấy liên kết mới", async () => {
  await open("/dat-lai-mat-khau");
  expect(screen.getByRole("link", { name: "Gửi liên kết mới" })).toBeDefined();
  cleanup();
  await open("/dat-lai-mat-khau#token=abcdefghijklmnopqrstuvwxyz", {
    "POST /auth/reset-password": () => fail(400, "TOKEN_INVALID"),
  });
  type("Mật khẩu mới", "mat-khau-moi-2");
  press("Đổi mật khẩu");
  expect(await screen.findByRole("link", { name: "Gửi liên kết mới" })).toBeDefined();
});

test("lưu hồ sơ: access token hết hạn thì tự làm mới và thử lại", async () => {
  let refreshes = 0;
  await open("/ho-so", {
    "POST /auth/refresh": () => signedIn(`t${++refreshes}`),
    "PATCH /me": ({ headers }) =>
      (headers as Record<string, string>).Authorization === "Bearer t2"
        ? ok({ ...user, displayName: "Bình" })
        : fail(401, "UNAUTHENTICATED"),
  });
  await screen.findByLabelText("Tên hiển thị");
  type("Tên hiển thị", "Bình");
  press("Lưu hồ sơ");
  expect(await screen.findByText("Đã lưu")).toBeDefined();
  expect(sent("PATCH /me").map((c) => c.auth)).toEqual(["Bearer t1", "Bearer t2"]);
  expect(sent("PATCH /me")[1]?.body).toMatchObject({ displayName: "Bình", grade: 8 });
  expect(screen.getByRole("button", { name: "Bình" })).toBeDefined();
});

test("đổi cấp học thì danh sách lớp đổi theo", async () => {
  await open("/ho-so", { "POST /auth/refresh": () => signedIn() });
  const grade = () => screen.getByLabelText<HTMLSelectElement>("Lớp");
  await screen.findByLabelText("Lớp");
  expect(grade().value).toBe("8");
  fireEvent.click(screen.getByRole("radio", { name: "THPT" }));
  await waitFor(() =>
    expect([...grade().options].map((o) => o.value)).toEqual(["", "10", "11", "12"]),
  );
  expect(grade().value).toBe("");
});

test("đăng xuất lỗi thì nói rõ là vẫn đang đăng nhập", async () => {
  let reply = () => fail(503, "SERVICE_UNAVAILABLE");
  await open("/", {
    "POST /auth/refresh": () => signedIn(),
    "POST /auth/logout": () => reply(),
  });
  press("An");
  press("Đăng xuất");
  expect(await screen.findByText(/vẫn đang đăng nhập/)).toBeDefined();
  reply = () => ok({ status: "LOGGED_OUT" });
  press("Đăng xuất");
  expect(await screen.findByRole("link", { name: "Đăng nhập" })).toBeDefined();
});

test("mất kết nối thì trang riêng tư cho thử lại, không đẩy ra đăng nhập", async () => {
  let reply = () => fail(503, "SERVICE_UNAVAILABLE");
  await open("/ho-so", { "POST /auth/refresh": () => reply() });
  reply = () => signedIn();
  press("Tải lại");
  expect(await screen.findByRole("heading", { name: "Hồ sơ" })).toBeDefined();
});

test("nút Google: mở đúng trang Google, quay về thì vào trang đang cần", async () => {
  const assign = vi.spyOn(location, "assign").mockImplementation(() => undefined);
  await open("/ho-so");
  fireEvent.click(await screen.findByRole("button", { name: "Tiếp tục với Google" }));
  await waitFor(() => expect(assign).toHaveBeenCalled());
  const url = new URL(String(assign.mock.calls[0]?.[0]));
  assign.mockRestore();
  expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
  expect(url.searchParams.get("client_id")).toBe("ung-dung");
  expect(url.searchParams.get("redirect_uri")).toMatch(/\/dang-nhap\/google$/);
  expect(url.searchParams.get("code_challenge_method")).toBe("S256");
  cleanup();

  const back = `/dang-nhap/google?code=ma&state=${url.searchParams.get("state")}`;
  const google = { "POST /auth/google": () => signedIn() };
  const router = await open(back, google);
  expect(await screen.findByRole("heading", { name: "Hồ sơ" })).toBeDefined();
  expect(router.state.location.pathname).toBe("/ho-so");
  expect(sent("POST /auth/google")[0]?.body).toEqual({
    code: "ma",
    codeVerifier: expect.stringMatching(/^[\w-]{43}$/),
  });
  cleanup();

  // Mở lại đúng liên kết đó, hay liên kết của người khác gửi, thì không đăng nhập.
  await open(back, google);
  expect(await screen.findByText(/không còn dùng được/)).toBeDefined();
  expect(sent("POST /auth/google")).toHaveLength(0);
});

test("Google mở tài khoản mới thì mời xem lại cấp học; bấm huỷ ở Google thì báo nhẹ", async () => {
  sessionStorage.setItem("tq-google", JSON.stringify({ state: "s", codeVerifier: "v" }));
  await open("/dang-nhap/google?code=ma&state=s", {
    "POST /auth/google": () => ok({ accessToken: "t1", user, created: true }),
  });
  expect(await screen.findByText(/Tài khoản đã mở xong/)).toBeDefined();
  cleanup();
  await open("/dang-nhap/google?error=access_denied&state=s");
  expect(await screen.findByText(/dừng giữa chừng/)).toBeDefined();
});

test("chưa cấu hình Google thì không có nút", async () => {
  await open("/dang-nhap", { "GET /auth/options": () => ok({ googleClientId: null }) });
  await waitFor(() => expect(sent("GET /auth/options")).toHaveLength(1));
  expect(screen.queryByRole("button", { name: /Google/ })).toBeNull();
});

test("xác nhận email rồi mới bật tắt được thư báo", async () => {
  await open("/ho-so", {
    "POST /auth/refresh": () => signedIn(),
    "POST /me/verify-email": () => ok({ status: "VERIFY_SENT" }),
  });
  fireEvent.click(await screen.findByRole("button", { name: "Gửi thư xác nhận" }));
  expect(await screen.findByText(/Đã gửi thư xác nhận/)).toBeDefined();
  cleanup();

  await open("/xac-nhan-email#token=abcdefghijklmnopqrstuvwxyz", {
    "POST /auth/verify-email": () => ok({ status: "EMAIL_VERIFIED" }),
  });
  expect(sent("POST /auth/verify-email")).toHaveLength(0);
  press("Xác nhận email");
  expect(await screen.findByRole("heading", { name: "Email đã xác nhận" })).toBeDefined();
  cleanup();

  const verified = { ...user, emailVerified: true };
  await open("/ho-so", {
    "POST /auth/refresh": () => ok({ accessToken: "t1", user: verified }),
    "PATCH /me": () => ok({ ...verified, emailNotices: false }),
  });
  fireEvent.click(await screen.findByLabelText("Gửi thông báo của lớp vào email"));
  press("Lưu hồ sơ");
  expect(await screen.findByText("Đã lưu")).toBeDefined();
  expect(sent("PATCH /me")[0]?.body).toMatchObject({ emailNotices: false });
});
