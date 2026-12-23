import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { routes } from "./routes.tsx";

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

function open(path: string, fetchMock: () => Promise<Response>) {
  vi.stubGlobal("fetch", vi.fn(fetchMock));
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
}

test("trang chủ hiện cấp học từ API", async () => {
  open("/", reply({ data: levels }));
  expect(screen.getByRole("status")).toBeDefined();
  expect(await screen.findByRole("heading", { name: "THCS" })).toBeDefined();
});

test("API lỗi thì báo và tải lại được", async () => {
  open("/", reply({}, 503));
  const retry = await screen.findByRole("button", { name: "Tải lại" });
  vi.stubGlobal("fetch", vi.fn(reply({ data: levels })));
  fireEvent.click(retry);
  expect(await screen.findByRole("heading", { name: "THCS" })).toBeDefined();
});

test("nộp thử: bản gần đúng hỏng một test, bản cuối đúng hết", async () => {
  open("/", reply({ data: levels }));
  await screen.findByRole("heading", { name: "THCS" });
  fireEvent.click(screen.getByRole("button", { name: "Nộp thử" }));
  expect(await screen.findByText("Chưa khớp đáp án", {}, SLOW)).toBeDefined();
  expect(screen.getByText("WA · 9/10 test")).toBeDefined();
  expect(document.querySelectorAll('[data-test="ACCEPTED"]')).toHaveLength(9);
  fireEvent.click(screen.getByRole("radio", { name: "ban4.cpp" }));
  expect(screen.queryByText("Chưa khớp đáp án")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Nộp thử" }));
  expect(await screen.findByText("Đúng hết rồi", {}, SLOW)).toBeDefined();
});

test("chạy từng dòng với n = 0 thì in ra 0", async () => {
  open("/", reply({ data: levels }));
  fireEvent.change(screen.getByLabelText("Nhập n"), { target: { value: "0" } });
  fireEvent.click(screen.getByRole("button", { name: "Chạy từng dòng" }));
  expect(screen.getByRole("button", { name: "Dừng lại" })).toBeDefined();
  expect(await screen.findByText("Chạy xong sau 5 bước, in ra 0.", {}, SLOW)).toBeDefined();
});

test("đường dẫn lạ có lối về trang chủ", () => {
  open("/khong-co", reply({}));
  expect(screen.getByRole("link", { name: "Về trang chủ" })).toBeDefined();
});
