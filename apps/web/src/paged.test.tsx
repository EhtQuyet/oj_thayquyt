import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider, useSearchParams } from "react-router";
import { afterEach, expect, test } from "vitest";
import { pageSlots } from "./lib/page-slots.ts";
import { Paged } from "./paged.tsx";

afterEach(cleanup);

test("ô số trang: ngắn thì hiện hết, dài thì luôn đủ bảy ô", () => {
  expect(pageSlots(1, 3)).toEqual([1, 2, 3]);
  expect(pageSlots(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  expect(pageSlots(4, 8)).toEqual([1, 2, 3, 4, 5, null, 8]);
  expect(pageSlots(5, 9)).toEqual([1, null, 4, 5, 6, null, 9]);
  expect(pageSlots(9, 9)).toEqual([1, null, 5, 6, 7, 8, 9]);
  for (let page = 1; page <= 30; page++) expect(pageSlots(page, 30)).toHaveLength(7);
});

function List({ total }: { total: number }) {
  const page = Number(useSearchParams()[0].get("page") ?? 1);
  return (
    <Paged meta={{ page, pageSize: 20, total }} unit="bài nộp">
      danh sách
    </Paged>
  );
}
const show = (path: string, total: number) => {
  const router = createMemoryRouter([{ path: "/", element: <List total={total} /> }], {
    initialEntries: [path],
  });
  render(<RouterProvider router={router} />);
  return router;
};
const now = () => screen.getByRole("navigation").querySelector("[aria-current]")?.textContent;

test("sang trang giữ bộ lọc, báo đang xem khoảng nào và đưa bàn phím về đầu danh sách", async () => {
  const router = show("/?q=mang&page=2", 1234);
  expect(screen.getByRole("status").textContent).toBe("21–40 trong 1.234 bài nộp");
  expect(now()).toBe("2");
  fireEvent.click(screen.getByRole("link", { name: "Trang sau" }));
  await screen.findByText("41–60");
  expect(router.state.location.search).toBe("?q=mang&page=3");
  expect(document.activeElement?.classList.contains("tq-lat")).toBe(true);
  fireEvent.click(screen.getByRole("link", { name: "Trang 1" }));
  await screen.findByText("1–20");
  expect(router.state.location.search).toBe("?q=mang");
  expect(screen.queryByRole("link", { name: "Trang trước" })).toBeNull();

  const box = screen.getByLabelText("Đến trang");
  const go = () => fireEvent.click(screen.getByRole("button", { name: "Đi tới trang này" }));
  fireEvent.change(box, { target: { value: "99" } });
  go();
  expect(now()).toBe("1");
  fireEvent.change(box, { target: { value: "62" } });
  go();
  await screen.findByText("1.221–1.234");
  expect(screen.queryByRole("link", { name: "Trang sau" })).toBeNull();
});

test("một trang thì chỉ có tổng số; trang đã hết thì chỉ đường về trang cuối", () => {
  show("/", 5);
  expect(screen.getByRole("status").textContent).toBe("5 bài nộp");
  expect(screen.queryByRole("navigation")).toBeNull();
  cleanup();
  show("/?page=9", 45);
  expect(screen.getByText(/Trang 9 không còn bài nộp nào/)).toBeDefined();
  expect(screen.getByRole("link").getAttribute("href")).toBe("/?page=3");
});
