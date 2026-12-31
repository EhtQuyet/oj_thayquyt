import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { calls, fail, ok, open, press, session, uid } from "./testing.tsx";

afterEach(cleanup);

const card = (n: number, step = 0) => ({
  step,
  question: {
    id: uid(n),
    type: "single",
    prompt: `Câu hỏi ${n}`,
    code: "",
    points: 1,
    options: [
      { id: "b", text: "Sáu" },
      { id: "a", text: "Năm" },
    ],
  },
});
const full = (n: number) => ({
  ...card(n).question,
  options: [
    { id: "a", text: "Năm", correct: true },
    { id: "b", text: "Sáu", correct: false },
  ],
  accepted: [],
  explanation: "Đếm trên tay.",
});
const review = { due: 0, waiting: 0, known: 0, nextOn: null, items: [], images: {} };
const student = () => session("student");

test("ôn câu sai: trả lời từng câu, thấy lời giải và ngày gặp lại, không nhớ cũng được", async () => {
  let turn = 0;
  await open("/toan/on-cau-sai", {
    "POST /auth/refresh": student,
    "GET /me/reviews?subject=math": () =>
      ok(
        turn++ === 0
          ? { ...review, due: 4, items: [card(61, 1), card(62), card(63)] }
          : { ...review, waiting: 4, nextOn: "2027-01-01" },
      ),
    [`POST /me/reviews/${uid(61)}`]: () =>
      ok({ correct: true, step: 2, dueOn: "2027-01-07", question: full(61) }),
    [`POST /me/reviews/${uid(62)}`]: () =>
      ok({ correct: false, step: 0, dueOn: "2027-01-01", question: full(62) }),
    [`POST /me/reviews/${uid(63)}`]: () => fail(409, "REVIEW_NOT_DUE"),
  });
  expect(await screen.findByText("Câu hỏi 61")).toBeDefined();
  expect(screen.getByText("Đã đúng 1 trên 3 lần")).toBeDefined();
  expect((screen.getByRole("button", { name: "Trả lời" }) as HTMLButtonElement).disabled).toBe(
    true,
  );
  fireEvent.click(screen.getByRole("radio", { name: /Năm/ }));
  press("Trả lời");
  expect(await screen.findByText("Đúng 2 trên 3 lần. Gặp lại sau 7 ngày.")).toBeDefined();
  expect(screen.getByText("Đếm trên tay.")).toBeDefined();
  // Đáp án đứng đúng chỗ em vừa thấy, dù máy chủ trả về theo thứ tự gốc.
  const shown = screen.getAllByText(/^(Năm|Sáu)$/).map((e) => e.textContent);
  expect(shown).toEqual(["Sáu", "Năm"]);
  press("Câu tiếp");
  expect(screen.getByText("Câu hỏi 62")).toBeDefined();
  press("Em không nhớ");
  expect(await screen.findByText("Ngày mai gặp lại câu này.")).toBeDefined();
  expect(calls.at(-1)?.body).toEqual({ answer: [] });
  press("Câu tiếp");
  // Câu đã ôn ở cửa sổ khác thì bỏ qua, không báo lỗi.
  press("Em không nhớ");
  expect(await screen.findByText(/Em đúng 1 trên 2 câu/)).toBeDefined();
  press("Ôn tiếp 1 câu");
  expect(await screen.findByText(/Còn 4 câu đang chờ/)).toBeDefined();
});

test("trang luyện tập nhắc ôn khi có câu tới hạn", async () => {
  const handlers = (data: object) => ({
    "POST /auth/refresh": student,
    "GET /catalog/practice?subject=math": () => ok([]),
    "GET /me/reviews?subject=math": () => ok({ ...review, ...data }),
  });
  await open("/toan/luyen-tap", handlers({ due: 8 }));
  const strip = within(await screen.findByRole("region", { name: "Ôn lại câu sai" }));
  expect(strip.getByRole("link", { name: "Ôn 8 câu" }).getAttribute("href")).toBe(
    "/toan/on-cau-sai",
  );
});

test("chưa sai câu nào thì trang luyện tập không nhắc ôn", async () => {
  await open("/toan/luyen-tap", {
    "POST /auth/refresh": student,
    "GET /catalog/practice?subject=math": () => ok([]),
  });
  await waitFor(() => expect(calls.some((c) => c.route.includes("/me/reviews"))).toBe(true));
  await screen.findAllByText("Môn Toán chưa có bài luyện nào.");
  expect(screen.queryByRole("region", { name: "Ôn lại câu sai" })).toBeNull();
});

test("khách mở phần ôn thì được mời đăng nhập", async () => {
  const router = await open("/toan/on-cau-sai", {});
  await waitFor(() => expect(router.state.location.pathname).toBe("/dang-nhap"));
});
