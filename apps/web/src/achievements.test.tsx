import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { calls, fail, level, ok, open, press, type, uid } from "./testing.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const me = (change: object = {}) => ({
  id: uid(10),
  email: "hs@example.test",
  emailVerified: true,
  emailNotices: true,
  avatar: null,
  displayName: "Lê Mai",
  roles: ["student"],
  student: {
    educationLevel: level,
    grade: null,
    publicNickname: null,
    showOnLeaderboard: false,
    bugColor: "do",
    learningGoal: null,
    ...change,
  },
});
const signedIn = (change?: object) => ({
  "POST /auth/refresh": () => ok({ accessToken: "t", user: me(change) }),
});
const row = (rank: number, nickname: string, xp: number, mine = false) => ({
  rank,
  nickname,
  bugColor: "tim",
  avatar: null,
  level,
  xp,
  rating: null,
  solved: 0,
  streak: 0,
  bestStreak: 0,
  me: mine,
});

test("thành tích: huy hiệu chưa đạt vẫn ghi điều kiện và còn bao nhiêu", async () => {
  await open("/thanh-tich", {
    ...signedIn(),
    "GET /me/achievements": () =>
      ok({
        total: 1240,
        week: 45,
        badges: [
          { code: "bo-dau", done: 1, need: 1, earnedAt: "2026-12-20T01:00:00.000Z" },
          { code: "tho-san", done: 4, need: 10, earnedAt: null },
        ],
        recent: [
          {
            id: uid(40),
            source: "adjustment",
            points: -15,
            reason: "Bài chép",
            createdAt: "2026-12-22T01:00:00.000Z",
          },
        ],
      }),
  });
  expect(await screen.findByText("1.240")).toBeDefined();
  expect(screen.getByText("Tuần này được 45 XP.")).toBeDefined();
  expect(screen.getByText(/Đã có 1 trên 2/)).toBeDefined();
  expect(screen.getByText("Chưa có, đang 4 trên 10 bài")).toBeDefined();
  expect(screen.getByText("−15")).toBeDefined();
});

test("bảng xếp hạng: đổi khoảng thời gian, đánh dấu dòng của em, báo hạng khi ngoài bảng", async () => {
  await open("/thanh-tich/bang-xep-hang", {
    ...signedIn({ publicNickname: "Mèo", showOnLeaderboard: true }),
    "GET /leaderboards?period=week": () =>
      ok({
        since: "2026-12-20T17:00:00.000Z",
        rows: [row(1, "Bọ Cạp", 90), row(2, "Mèo", 40, true)],
        me: { rank: 2, score: 40, next: { rank: 1, score: 90 } },
      }),
    "GET /leaderboards?by=rating": () =>
      ok({
        since: null,
        rows: [{ ...row(1, "Bọ Cạp", 900), rating: 1280 }],
        me: { rank: 2, score: 1246, next: { rank: 1, score: 1280 } },
      }),
    "GET /leaderboards?period=all": () =>
      ok({ since: null, rows: [row(1, "Bọ Cạp", 900)], me: { rank: 71, score: 40, next: null } }),
  });
  expect(await screen.findByRole("rowheader", { name: /Mèo \(em\)/ })).toBeDefined();
  expect(screen.getByRole("link", { name: "Xếp hạng" }).getAttribute("href")).toBe(
    "/thanh-tich/bang-xep-hang",
  );
  expect(screen.getByText(/^Tính từ 00:00 Thứ Hai, 21\/12\./)).toBeDefined();
  expect(screen.getByText(/Thêm 50 XP là lên hạng 1, bằng khoảng 2 bài/)).toBeDefined();
  fireEvent.click(screen.getByRole("link", { name: "XP từ trước tới nay" }));
  expect(await screen.findByText(/Em đang ở hạng 71 với 40 XP/)).toBeDefined();
  fireEvent.click(screen.getByRole("link", { name: "Rating" }));
  expect(await screen.findByText("Hạng 1 hơn em 34 điểm rating.")).toBeDefined();
});

test("chưa bật thì nói rõ đang ẩn; bật mà thiếu biệt danh thì báo ngay tại ô", async () => {
  const router = await open("/thanh-tich/bang-xep-hang", {
    ...signedIn(),
    "GET /leaderboards?period=week": () => ok({ since: null, rows: [], me: null }),
    "PATCH /me": (body) =>
      (body as { publicNickname: string | null }).publicNickname
        ? ok(me({ publicNickname: "Mèo", showOnLeaderboard: true }))
        : fail(422, "VALIDATION_ERROR", "Sai", [
            { path: "publicNickname", message: "Đặt biệt danh trước khi lên bảng xếp hạng" },
          ]),
  });
  expect(await screen.findByText(/Em đang không có tên ở đây/)).toBeDefined();
  expect(screen.getByText("Chưa ai có trên bảng trong khoảng này.")).toBeDefined();
  await router.navigate("/ho-so");
  const box = await screen.findByRole<HTMLInputElement>("checkbox", {
    name: "Hiện biệt danh cho mọi người",
  });
  expect(box.checked).toBe(false);
  fireEvent.click(box);
  press("Lưu hồ sơ");
  expect(await screen.findByText(/Đặt biệt danh trước/)).toBeDefined();
  type("Biệt danh", "Mèo");
  press("Lưu hồ sơ");
  await waitFor(() => expect(screen.getByText("Đã lưu")).toBeDefined());
  expect(calls.at(-1)?.body).toMatchObject({ publicNickname: "Mèo", showOnLeaderboard: true });
});
