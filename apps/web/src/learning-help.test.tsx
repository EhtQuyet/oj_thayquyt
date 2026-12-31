import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { calls, ok, open, press, session, uid } from "./testing.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const student = { "POST /auth/refresh": () => session("student") };
const entry = (n: number, title: string, solvedAfter: boolean) => ({
  submissionId: uid(n),
  slug: `bai-${n}`,
  title,
  problemOpen: true,
  languageCode: "cpp17",
  verdict: "WRONG_ANSWER",
  topics: ["loop"],
  occurrences: 2,
  latestAt: "2026-12-20T01:00:00.000Z",
  solvedAfter,
});

test("sổ tay lỗi sai: lọc lỗi chưa giải lại, nằm trong nhóm Thêm của menu", async () => {
  await open("/tin-hoc/so-tay-loi-sai", {
    ...student,
    "GET /me/error-notebook": () =>
      ok([entry(41, "Năm nhuận", false), entry(42, "Tổng chữ số", true)]),
  });
  expect(await screen.findByRole("heading", { name: "Năm nhuận" })).toBeDefined();
  fireEvent.change(screen.getByLabelText("Trạng thái ôn tập"), { target: { value: "open" } });
  expect(screen.queryByRole("heading", { name: "Tổng chữ số" })).toBeNull();

  const [more] = screen.getAllByRole("button", { name: "Thêm" });
  if (!more) throw new Error("Thiếu nhóm Thêm");
  expect(more.getAttribute("aria-current")).toBe("true");
  fireEvent.click(more);
  expect(screen.getByRole("link", { name: "Sổ tay lỗi sai" }).getAttribute("aria-current")).toBe(
    "page",
  );
  // Hai mục học sinh hay tìm phải thấy ngay, không nằm trong nhóm.
  for (const name of ["Bài nộp", "Xếp hạng"]) {
    expect(
      screen.getAllByRole("link", { name }).some((a) => a.classList.contains("tq-muc-chinh")),
    ).toBe(true);
  }
});

test("gợi ý sửa lỗi: thấy lại gợi ý đã mở rồi mở bước kế", async () => {
  await open(`/tin-hoc/bai-nop/${uid(45)}`, {
    ...student,
    [`GET /submissions/${uid(45)}`]: () =>
      ok({
        id: uid(45),
        problem: { slug: "nam-nhuan", title: "Năm nhuận" },
        languageCode: "cpp17",
        status: "FINAL",
        verdict: "WRONG_ANSWER",
        score: 50,
        executionTimeMs: 2,
        memoryKb: 400,
        submittedAt: "2026-12-20T01:00:00.000Z",
        sourceCode: "int main() {}",
        compileOutput: null,
        groups: [],
        tests: [],
        hidden: false,
        canGetHints: true,
        hints: [{ text: "Xem lại điều kiện chia hết.", source: "ai" }],
      }),
    [`POST /assistant/submissions/${uid(45)}/hint`]: () =>
      ok({ text: "Thử năm 1900.", source: "guide", remaining: null }),
  });
  const coach = within(await screen.findByRole("region", { name: "Gợi ý sửa lỗi" }));
  expect(coach.getByText("Xem lại điều kiện chia hết.")).toBeDefined();
  press("Mở gợi ý bước 2");
  expect(await coach.findByText("Thử năm 1900.")).toBeDefined();
  expect(calls.find((c) => c.route.endsWith("/hint"))?.body).toEqual({ step: 2 });
});

test("khách làm bài đánh giá C++: chấm ngay, chỉ ra chủ đề nên ôn, không gửi đi đâu", async () => {
  await open("/tin-hoc/lo-trinh-cpp", {
    "GET /catalog/courses/cpp-cho-hoc-sinh-thcs": () => ok(null),
  });
  press("Bắt đầu đánh giá");
  for (const answer of ["3", "B", "Em chưa biết", "7", "Xếp dãy theo thứ tự"]) {
    fireEvent.click(await screen.findByRole("radio", { name: answer }));
    press(answer === "Xếp dãy theo thứ tự" ? "Xem kết quả" : "Câu tiếp");
  }
  expect(await screen.findByText("4/5 câu đúng")).toBeDefined();
  expect(screen.getByRole("link", { name: "Luyện chủ đề được gợi ý" }).getAttribute("href")).toBe(
    "/tin-hoc/luyen-tap?topic=loop&language=cpp17",
  );
  expect(calls.some(({ route }) => route.includes("placement"))).toBe(false);
});
