import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { calls, fail, ok, open, press, session, uid } from "./testing.tsx";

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
const student = { "POST /auth/refresh": () => session("student") };
const level = (n: number, more = {}) => ({
  id: uid(30 + n),
  title: `Ải số ${n}`,
  goal: `Mục tiêu ${n}`,
  kind: "normal",
  stars: 0,
  locked: false,
  resume: null,
  ...more,
});
const chapter = {
  id: uid(60),
  title: "Phân số",
  grade: 6,
  summary: "Hai ải rồi gặp Thần Hộ Môn.",
  open: true,
  assigned: null,
  levels: [
    level(1, { stars: 2 }),
    level(2, { resume: 3 }),
    level(3, { locked: true }),
    level(4, { kind: "boss" }),
  ],
};
const asked = (n: number) => ({
  id: uid(n),
  type: "single",
  prompt: `Câu hỏi ${n}`,
  code: "",
  options: [
    { id: "a", text: "Đáp án sai" },
    { id: "b", text: "Đáp án đúng" },
  ],
  points: 1,
});
const solved = (n: number) => ({
  ...asked(n),
  options: [
    { id: "a", text: "Đáp án sai", correct: false },
    { id: "b", text: "Đáp án đúng", correct: true },
  ],
  accepted: [],
  explanation: `Lời giải ${n}`,
});
const run = (more = {}) => ({
  id: uid(70),
  subject: "math",
  chapter: { id: uid(60), title: "Phân số", grade: 6, open: true },
  level: { id: uid(32), title: "Ải số 2", goal: "", kind: "normal" },
  marks: [
    { id: uid(81), done: false, first: false },
    { id: uid(82), done: false, first: false },
  ],
  turn: 0,
  question: asked(81),
  retry: false,
  hints: ["Nhìn kỹ mẫu số"],
  images: {},
  result: null,
  ...more,
});

test("bản đồ: số sao, chỗ đang dở, ải khoá không bấm được; đổi chặng thì thấy bài thầy cô giao", async () => {
  await open("/hanh-trinh/toan", {
    ...student,
    "GET /me/journey?subject=math": () => ok([chapter]),
  });
  expect((await screen.findByRole("link", { name: "Chơi tiếp" })).getAttribute("href")).toBe(
    `/hanh-trinh/toan/${uid(32)}`,
  );
  expect(screen.getByText("2 trên 3 sao")).toBeDefined();
  expect(screen.getAllByText("Đang dở, đã xong 3 câu")).toHaveLength(2);
  expect(screen.queryByRole("link", { name: /Ải số 3/ })).toBeNull();
  expect(screen.getByText("Qua ải Ải số 2 để mở")).toBeDefined();
  expect(screen.getByRole("link", { name: "Ải số 4" })).toBeDefined();
  expect(screen.queryByText(/^Học sinh chưa thấy chặng này/)).toBeNull();
  cleanup();

  await open(`/hanh-trinh/toan?chang=${uid(61)}`, {
    "POST /auth/refresh": () => session("admin"),
    "GET /me/journey?subject=math": () =>
      ok([
        { ...chapter, assigned: { id: uid(90), title: "Tuần 1", dueAt: null } },
        { ...chapter, id: uid(61), title: "Số nguyên", open: false },
      ]),
  });
  await screen.findByText(/^Học sinh chưa thấy chặng này/);
  expect(screen.getByRole("link", { name: "Soạn chặng" }).getAttribute("href")).toBe(
    `/soan/hanh-trinh/${uid(61)}`,
  );
  fireEvent.click(screen.getByRole("link", { name: /^Phân số/ }));
  expect((await screen.findByRole("link", { name: "Tuần 1" })).getAttribute("href")).toBe(
    `/bai-giao/${uid(90)}`,
  );
  expect(screen.queryByText(/^Học sinh chưa thấy chặng này/)).toBeNull();
});

test("vượt ải: sai thì có gợi ý và làm lại, đúng thì thấy lời giải, xong thì có sao và XP", async () => {
  const replies = [
    ok({ correct: false, solution: null, run: run({ turn: 1, retry: true }) }),
    ok({
      correct: true,
      solution: solved(81),
      run: run({
        turn: 2,
        question: asked(82),
        marks: [
          { id: uid(81), done: true, first: false },
          { id: uid(82), done: false, first: false },
        ],
      }),
    }),
    fail(409, "JOURNEY_MOVED", "Câu này em vừa trả lời ở nơi khác rồi"),
  ];
  await open(`/hanh-trinh/toan/${uid(32)}`, {
    ...student,
    [`POST /me/journey/levels/${uid(32)}/runs`]: () => ok(run()),
    [`POST /me/journey/runs/${uid(70)}/answers`]: () => replies.shift() ?? ok(null),
    // Lần gửi cuối tới nơi mà câu đáp bị rớt: đọc lại thì đã qua ải.
    [`GET /me/journey/runs/${uid(70)}`]: () =>
      ok(
        run({
          turn: 3,
          question: null,
          result: {
            stars: 2,
            firstTry: 1,
            xp: 20,
            coins: 20,
            badge: null,
            next: { id: uid(34), title: "Golem", kind: "boss" },
          },
        }),
      ),
  });
  fireEvent.click(await screen.findByLabelText(/Đáp án sai/));
  expect(screen.queryByText("Nhìn kỹ mẫu số")).toBeNull();
  press("Trả lời");
  expect((await screen.findByRole("alert")).textContent).toContain("Chưa đúng");
  expect(screen.getByText("Nhìn kỹ mẫu số")).toBeDefined();
  expect(calls.at(-1)?.body).toEqual({ turn: 0, answer: ["a"] });
  fireEvent.click(screen.getByLabelText(/Đáp án đúng/));
  press("Trả lời");
  expect(await screen.findByText("Lời giải 81")).toBeDefined();
  expect(screen.getByText("Đã xong 1 trên 2 câu")).toBeDefined();
  press("Câu tiếp");
  expect(await screen.findByText("Câu hỏi 82")).toBeDefined();
  press("Xem lời giải");
  const prize = await screen.findByRole("list", { name: "Phần thưởng" });
  expect(prize.textContent).toContain("+20 XP");
  expect(prize.textContent).toContain("+20 xu");
  expect(screen.getByRole("link", { name: "Gặp Thần Hộ Môn" }).getAttribute("href")).toBe(
    `/hanh-trinh/toan/${uid(34)}`,
  );
});

test("bản đồ thế giới: đếm tinh thể, vùng có chặng thì bấm vào được", async () => {
  const one = { subject: "math", grade: 6, levels: 6, passed: 6, stars: 12, won: true, open: true };
  await open("/hanh-trinh", {
    ...student,
    "GET /me/journey/wallet": () => ok({ xp: 1240, stars: 7, coins: 90 }),
    "GET /me/journey/world": () =>
      ok([
        { ...one, id: uid(60), title: "Phân số" },
        { ...one, id: uid(61), title: "Số nguyên", passed: 2, won: false },
      ]),
  });
  expect((await screen.findByRole("link", { name: "Đi tiếp" })).getAttribute("href")).toBe(
    `/hanh-trinh/toan?chang=${uid(61)}`,
  );
  expect(screen.getAllByText("1/2")).toHaveLength(1);
  expect(await screen.findByText("1.240")).toBeDefined();
  expect(screen.getAllByText("Chưa mở")).toHaveLength(5);
  // Thế giới riêng: không có menu và chân trang của trang học, luôn có lối ra.
  expect(screen.queryByRole("navigation", { name: "Chính" })).toBeNull();
  expect(screen.queryByRole("contentinfo")).toBeNull();
  const sound = screen.getByRole("button", { name: "Âm thanh" });
  expect(sound.getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(sound);
  expect(sound.getAttribute("aria-pressed")).toBe("false");
  expect(localStorage.getItem("tq-tieng-game")).toBe("tat");
  fireEvent.click(sound);
  fireEvent.click(screen.getByRole("link", { name: /Rừng Hình Khối/ }));
  expect(await screen.findByRole("link", { name: /Số nguyên lớp 6/, hidden: true })).toBeDefined();
  fireEvent.click(screen.getByRole("link", { name: "Thoát game", hidden: true }));
  expect(await screen.findByRole("heading", { name: "Hôm nay học môn nào?" })).toBeDefined();
  expect(screen.getByRole("link", { name: "Vào game" }).getAttribute("href")).toBe("/hanh-trinh");
});

test("soạn chặng: thêm ải, chọn bộ câu hỏi, Thần Hộ Môn luôn đứng cuối", async () => {
  const desk = {
    id: uid(60),
    subject: "math",
    grade: 6,
    title: "Phân số",
    share: "private",
    own: true,
    author: "Cô An",
    levelCount: 1,
    usedCount: 0,
    summary: "",
    freeOrder: false,
    levels: [{ id: uid(34), kind: "boss", title: "Golem", goal: "", quiz: null, used: false }],
    missing: ["Cần ít nhất 3 ải, kể cả Thần Hộ Môn"],
  };
  await open(`/soan/hanh-trinh/${uid(60)}`, {
    "POST /auth/refresh": () => session("teacher"),
    [`GET /teacher/journey/${uid(60)}`]: () => ok(desk),
    "GET /teacher/library?type=quiz&q=": () => ok([{ id: uid(40), title: "Rút gọn" }]),
    [`PUT /teacher/journey/${uid(60)}`]: () => ok({ ...desk, missing: [] }),
  });
  expect(await screen.findByText("Cần ít nhất 3 ải, kể cả Thần Hộ Môn")).toBeDefined();
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Gửi duyệt" }).disabled).toBe(true);
  expect(screen.queryByRole("button", { name: "Thêm Thần Hộ Môn" })).toBeNull();
  press("Thêm ải");
  const [first] = screen.getAllByLabelText<HTMLInputElement>("Tên");
  if (!first) throw new Error("Thiếu ô tên");
  fireEvent.change(first, { target: { value: "Ải một" } });
  press("Chọn bộ có sẵn");
  fireEvent.click(await screen.findByRole("button", { name: "Thêm Rút gọn" }));
  press("Lưu bài");
  await waitFor(() => expect(calls.at(-1)?.route).toMatch(/^PUT/));
  expect(calls.at(-1)?.body).toMatchObject({
    levels: [
      { kind: "normal", title: "Ải một", quizId: uid(40) },
      { id: uid(34), kind: "boss", quizId: null },
    ],
  });
  await waitFor(() =>
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Gửi duyệt" }).disabled).toBe(
      false,
    ),
  );
});
