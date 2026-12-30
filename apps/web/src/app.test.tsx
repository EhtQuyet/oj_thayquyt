import { clientErrorInputSchema } from "@thayquyt/contracts";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { restoreSession } from "./lib/session.ts";
import { setSubjects } from "./lib/subjects.ts";
import { CrashPage } from "./pages/crash.tsx";
import { routes } from "./routes.tsx";
import { subjects } from "./testing.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Máy chấm mô phỏng chạy theo nhịp thật. */
const SLOW = { timeout: 4000 };
const levels = [{ id: "0b8f6f0e-3c43-4c3b-9d53-0a4b2f7f1f10", code: "thcs", name: "THCS" }];
const reply =
  (body: unknown, status = 200) =>
  async () =>
    Response.json(body, { status });

async function open(path: string, fetchMock: () => Promise<Response>) {
  vi.stubGlobal("fetch", vi.fn(reply({ error: { code: "UNAUTHENTICATED" } }, 401)));
  await restoreSession();
  setSubjects(subjects);
  vi.stubGlobal("fetch", vi.fn(fetchMock));
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
}

test("trang chủ Tin học hiện cấp học từ API", async () => {
  await open("/tin-hoc", reply({ data: levels }));
  expect(screen.getByText("Đang tải danh sách cấp học")).toBeDefined();
  expect(await screen.findByRole("heading", { name: "THCS" })).toBeDefined();
});

test("API lỗi thì báo và tải lại được", async () => {
  await open("/tin-hoc", reply({}, 503));
  const alert = (await screen.findByText(/Chưa tải được danh sách cấp học/)).closest(
    '[role="alert"]',
  );
  const retry = within(alert as HTMLElement).getByRole("button", { name: "Tải lại" });
  vi.stubGlobal("fetch", vi.fn(reply({ data: levels })));
  fireEvent.click(retry);
  expect(await screen.findByRole("heading", { name: "THCS" })).toBeDefined();
});

test("nộp thử: bản gần đúng hỏng một test, bản cuối đúng hết", async () => {
  await open("/tin-hoc", reply({ data: levels }));
  await screen.findByRole("heading", { name: "THCS" });
  fireEvent.click(screen.getByRole("button", { name: "Nộp thử" }));
  expect(await screen.findByText("WA · 9/10 test", {}, SLOW)).toBeDefined();
  expect(document.querySelectorAll('[data-test="ACCEPTED"]')).toHaveLength(9);
  fireEvent.click(screen.getByRole("radio", { name: "ban4.cpp" }));
  expect(screen.queryByText("WA · 9/10 test")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Nộp thử" }));
  expect(await screen.findByText("Đúng hết rồi", {}, SLOW)).toBeDefined();
});

test("chạy từng dòng với n = 0 thì in ra 0", async () => {
  await open("/tin-hoc", reply({ data: levels }));
  fireEvent.change(screen.getByLabelText("Nhập n"), { target: { value: "0" } });
  fireEvent.click(screen.getByRole("button", { name: "Chạy từng dòng" }));
  expect(screen.getByRole("button", { name: "Dừng lại" })).toBeDefined();
  expect(await screen.findByText("Chạy xong sau 5 bước, in ra 0.", {}, SLOW)).toBeDefined();
});

test("trang hỏng thì hiện lời nhắn thay vì màn trắng, và báo lỗi về máy chủ một lần", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const send = vi.fn<typeof fetch>(async () => Response.json({ data: { status: "received" } }));
  vi.stubGlobal("fetch", send);
  const Broken = () => {
    throw new TypeError("hỏng trong test");
  };
  const router = createMemoryRouter([
    { path: "/", element: <Broken />, errorElement: <CrashPage /> },
  ]);
  const { unmount } = render(<RouterProvider router={router} />);
  expect(screen.getByRole("heading", { name: "Trang này đang trục trặc" })).toBeDefined();
  expect(screen.getByRole("button", { name: "Tải lại trang" })).toBeDefined();
  unmount();
  render(<RouterProvider router={router} />);
  expect(send).toHaveBeenCalledOnce();
  const [url, init] = send.mock.calls[0] ?? [];
  expect(url).toBe("/api/v1/client-errors");
  expect(clientErrorInputSchema.parse(JSON.parse(String(init?.body)))).toMatchObject({
    name: "TypeError",
    message: "hỏng trong test",
  });
  vi.mocked(console.error).mockRestore();
});

test("đường dẫn lạ có lối về trang chủ", async () => {
  await open("/khong-co", reply({}));
  expect(screen.getByRole("link", { name: "Về trang chủ" })).toBeDefined();
});
