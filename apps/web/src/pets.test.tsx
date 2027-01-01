import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { calls, fail, ok, open, session, uid } from "./testing.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const cat = { id: uid(10), species: "cat", name: "Mướp", growth: 10, active: true };
const home = (more = {}) => ({
  coins: 20,
  pets: [cat],
  items: [],
  tasks: [
    { task: "level", done: 1, claimed: false },
    { task: "clean", done: 3, claimed: false },
    { task: "study", done: 1, claimed: true },
  ],
  asleep: false,
  ...more,
});
const student = {
  "POST /auth/refresh": () => session("student"),
  "GET /me/journey/wallet": () => ok({ xp: 60, stars: 0, coins: 20 }),
};

test("chưa có bạn nào: chọn trứng, đặt tên rồi nhận", async () => {
  await open("/hanh-trinh/thu-cung", {
    ...student,
    "GET /me/pets": () => ok(home({ pets: [] })),
    "POST /me/pets": () => ok(home({ pets: [{ ...cat, species: "fox", name: "Cam", growth: 0 }] })),
  });
  await screen.findByRole("heading", { name: "Chọn quả trứng đầu tiên của em" });
  fireEvent.click(screen.getByLabelText("Cáo"));
  fireEvent.change(screen.getByLabelText("Đặt tên cho bạn ấy"), { target: { value: " Cam " } });
  fireEvent.click(screen.getByRole("button", { name: "Nhận trứng" }));
  await screen.findByRole("heading", { name: "Cam" });
  expect(calls.find((c) => c.route === "POST /me/pets")?.body).toEqual({
    species: "fox",
    name: "Cam",
  });
});

test("nhận thưởng thì trứng nở, rồi cho ăn được; không đủ xu thì món đó tắt", async () => {
  await open("/hanh-trinh/thu-cung", {
    ...student,
    "GET /me/pets": () => ok(home()),
    "POST /me/pets/tasks": () =>
      ok(
        home({
          coins: 30,
          pets: [{ ...cat, growth: 20 }],
          tasks: home().tasks.map((t) => ({ ...t, claimed: true })),
        }),
      ),
    "POST /me/pets/food": () => fail(409, "COINS_SHORT", "Em chưa đủ xu"),
  });
  const food = () => screen.getByRole("button", { name: "Cho ăn Quả quýt, 5 xu" });
  await screen.findByText("3 trên 5");
  expect(food()).toHaveProperty("disabled", true);
  fireEvent.click(screen.getByRole("button", { name: "Nhận thưởng" }));
  await screen.findByText("Trứng nở rồi!");
  expect(screen.getByRole("button", { name: /^Cho ăn Giỏ quýt/ })).toHaveProperty("disabled", true);
  await waitFor(() => expect(food()).toHaveProperty("disabled", false));
  fireEvent.click(food());
  expect((await screen.findByRole("alert")).textContent).toContain("Em chưa đủ xu");
});
