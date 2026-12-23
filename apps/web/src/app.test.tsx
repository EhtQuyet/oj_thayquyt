import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { routes } from "./routes.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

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

test("đổi bản code thì xoá kết quả cũ", async () => {
  open("/", reply({ data: levels }));
  await screen.findByRole("heading", { name: "THCS" });
  fireEvent.click(screen.getByRole("button", { name: "Nộp thử" }));
  expect(screen.getByText("Chưa dịch được")).toBeDefined();
  fireEvent.click(screen.getByRole("radio", { name: "Bản 4" }));
  expect(screen.queryByText("Chưa dịch được")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Nộp thử" }));
  expect(screen.getByText("Đúng hết rồi")).toBeDefined();
});

test("đường dẫn lạ có lối về trang chủ", () => {
  open("/khong-co", reply({}));
  expect(screen.getByRole("link", { name: "Về trang chủ" })).toBeDefined();
});
