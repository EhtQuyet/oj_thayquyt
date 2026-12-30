import { act, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { endSplash, Loading } from "./loading.tsx";

test("nói rõ đang chờ gì, hình chỉ để trang trí", () => {
  render(<Loading page>Đang tải khoá học</Loading>);
  expect(screen.getByRole("status").textContent).toBe("Đang tải khoá học");
  expect(screen.queryByRole("img")).toBeNull();
});

test("màn chờ lúc mở web được gỡ khỏi trang", () => {
  vi.useFakeTimers();
  document.body.insertAdjacentHTML("beforeend", '<div id="khoi-dong"></div>');
  endSplash();
  act(() => void vi.runAllTimers());
  expect(document.getElementById("khoi-dong")).toBeNull();
  endSplash();
  vi.useRealTimers();
});
