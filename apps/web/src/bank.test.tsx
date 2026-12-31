import { fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { calls, ok, open, press, session, type, uid } from "./testing.tsx";

const item = (n: number, prompt: string, more = {}) => ({
  question: {
    id: uid(n),
    type: "short",
    prompt,
    code: "",
    options: [],
    accepted: ["5"],
    points: 1,
    explanation: "",
    ...more,
  },
  quiz: { id: uid(70), title: "Số học" },
  grade: 6,
  author: "Cô An",
  open: false,
  editable: true,
});
const one = item(41, "Câu một", { topic: "Phân số", level: "recall" });
const two = item(42, "Câu hai");
const three = item(43, "Câu ba", { topic: "Phân số", level: "recall" });
const topics = [{ topic: "Phân số", recall: 2, understand: 0, apply: 0, unknown: 0 }];
const bank = (items: unknown[], untagged = 1) =>
  ok(
    { items, images: {}, topics, untagged },
    { meta: { page: 1, pageSize: 20, total: items.length } },
  );
const LIST = "GET /teacher/questions?subject=math";
const teacher = {
  "POST /auth/refresh": () => session("teacher"),
  [LIST]: () => bank([one, two]),
};
const sent = (route: string) => calls.filter((c) => c.route === route).map((c) => c.body);
const page = "/soan/ngan-hang?subject=math";

test("chọn câu, bốc thêm, đổi câu khác rồi tạo đề mới", async () => {
  const drawn = [three, item(44, "Câu bốn")];
  await open(page, {
    ...teacher,
    "POST /teacher/questions/draw": () =>
      ok({ items: [drawn.shift()], images: {}, missing: [drawn.length === 1 ? 2 : 0] }),
    "POST /teacher/questions/quiz": () => ok({ id: uid(79) }),
  });
  fireEvent.click((await screen.findAllByRole("button", { name: "Chọn" }))[0] as HTMLElement);
  expect(screen.getByRole("button", { name: "Đã chọn" })).toBeTruthy();
  press("Bốc đề tự động");
  await waitFor(() =>
    expect(screen.getByLabelText<HTMLSelectElement>("Chủ đề").options.length).toBe(2),
  );
  type("Chủ đề", "Phân số");
  type("Số câu", "3");
  press("Bốc 3 câu");
  expect(await screen.findByText(/Đã bốc 1 câu. Ngân hàng còn thiếu/)).toBeTruthy();
  expect(sent("POST /teacher/questions/draw")[0]).toMatchObject({
    subject: "math",
    rows: [{ topic: "Phân số", level: null, type: null, count: "3" }],
    taken: [uid(41)],
  });
  fireEvent.click(screen.getByRole("button", { name: /Đổi câu khác.*câu 2/ }));
  expect(await screen.findByText(/Câu bốn/)).toBeTruthy();
  expect(screen.queryByText(/Câu ba/)).toBeNull();
  press("Tạo đề từ 2 câu");
  type("Tên đề", "Kiểm tra 15 phút");
  press("Tạo đề");
  await waitFor(() =>
    expect(sent("POST /teacher/questions/quiz")).toEqual([
      expect.objectContaining({ title: "Kiểm tra 15 phút", questionIds: [uid(41), uid(44)] }),
    ]),
  );
});

test("AI chỉ điền ô trống, giáo viên bấm Lưu mới ghi", async () => {
  await open(`${page}&muc=gan`, {
    ...teacher,
    [`${LIST}&untagged=1`]: () => bank([two, three]),
    "POST /teacher/questions/tags/suggest": () =>
      ok([
        { id: uid(42), topic: "Ước và bội", level: "apply" },
        { id: uid(43), topic: "Số nguyên", level: "apply" },
      ]),
    "PUT /teacher/questions/tags": () => ok([]),
  });
  fireEvent.click(await screen.findByRole("button", { name: "Nhờ AI gợi ý" }));
  expect(await screen.findByText(/AI đã điền 2 câu/)).toBeTruthy();
  expect(sent("PUT /teacher/questions/tags")).toEqual([]);
  press("Lưu 2 câu");
  await waitFor(() =>
    expect(sent("PUT /teacher/questions/tags")).toEqual([
      {
        tags: [
          { id: uid(42), topic: "Ước và bội", level: "apply" },
          { id: uid(43), topic: "Phân số", level: "recall" },
        ],
      },
    ]),
  );
});

test("in ra Word: chặn số mã sai, tải được đề và đáp án", async () => {
  const files: Blob[] = [];
  // jsdom mở trang không có doctype nên KaTeX từ chối vẽ; trang thật thì có.
  Object.defineProperty(document, "compatMode", { value: "CSS1Compat", configurable: true });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  URL.createObjectURL = (file) => `blob:${files.push(file as Blob)}`;
  URL.revokeObjectURL = () => {};
  const quiz = {
    id: uid(79),
    title: "Số học",
    durationMinutes: 15,
    reveal: "submit",
    subject: "math",
    grade: 6,
    images: {},
    usedCount: 0,
    share: "private",
    own: true,
    author: "Cô An",
    questions: [one.question, two.question],
  };
  await open(`/soan/trac-nghiem/${uid(79)}`, {
    ...teacher,
    [`GET /teacher/quizzes/${uid(79)}`]: () => ok(quiz),
  });
  fireEvent.click(await screen.findByRole("button", { name: "In ra Word" }));
  type("Số mã đề", "99");
  expect(screen.getByText("Số mã đề từ 1 tới 24.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Tải tệp đề" })).toHaveProperty("disabled", true);
  type("Số mã đề", "2");
  expect(screen.getByText(/Mã 101 tới 102/)).toBeTruthy();
  press("Tải tệp đề");
  expect(await screen.findByText("Đã tải tệp đề.", {}, { timeout: 8000 })).toBeTruthy();
  press("Tải tệp đáp án");
  expect(await screen.findByText("Đã tải tệp đáp án.")).toBeTruthy();
  expect(files).toHaveLength(2);
});
