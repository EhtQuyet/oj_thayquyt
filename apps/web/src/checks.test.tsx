import { cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { calls, ok, open, press, session, uid } from "./testing.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const question = (n: number) => ({
  id: uid(n),
  type: "short",
  prompt: `Câu số ${n}`,
  code: "",
  options: [],
  accepted: [String(n)],
  points: 1,
  explanation: `Vì bằng ${n}`,
});
const check = {
  kind: "journey",
  id: uid(70),
  title: "Phân số",
  subject: "math",
  grade: 6,
  share: "private",
  own: true,
  author: "Cô Hà",
  missing: [],
  groups: [
    {
      quizId: uid(71),
      title: "Ải một",
      questions: [
        { question: question(21), stamp: "a", checked: true },
        { question: question(22), stamp: "b", checked: false },
      ],
    },
  ],
  images: {},
};

test("duyệt câu hỏi: vào thẳng câu chưa đọc, đạt hết rồi mới mở được cho học sinh", async () => {
  await open(`/soan/duyet/hanh-trinh/${uid(70)}`, {
    "POST /auth/refresh": () => session("content_editor"),
    [`GET /teacher/checks/journey/${uid(70)}`]: () => ok(check),
    "PUT /teacher/checks/mark": () => ok({ question: question(22), stamp: "b", checked: true }),
    [`POST /teacher/journey/${uid(70)}/share`]: () => ok({ share: "open" }),
  });
  expect(await screen.findByText("Câu số 22")).toBeDefined();
  expect(screen.getByText("Vì bằng 22")).toBeDefined();
  const share = screen.getByRole<HTMLButtonElement>("button", { name: "Mở cho học sinh" });
  expect(share.disabled).toBe(true);
  press("Đạt, câu tiếp");
  expect(await screen.findByText("Đã đọc hết 2 câu.")).toBe(document.activeElement);
  expect(calls.findLast((c) => c.route === "PUT /teacher/checks/mark")?.body).toEqual({
    quizId: uid(71),
    questionId: uid(22),
    stamp: "b",
    checked: true,
  });
  press("Mở cho học sinh");
  expect(await screen.findByText("Đang mở")).toBeDefined();
});

test("báo cáo bình luận: người hỗ trợ xem lý do rồi giữ lại", async () => {
  const comment = {
    id: uid(80),
    author: { name: "Mèo", staff: false, bugColor: "do", avatar: null },
    body: "Bạn dốt thế",
    createdAt: "2026-12-30T01:00:00.000Z",
    place: { title: "Bài một", link: "/tin-hoc/luyen-tap/bai-mot?muc=binh-luan" },
    userId: uid(81),
    reports: [
      { reason: "bully", note: "Bạn ấy trêu em", createdAt: "2026-12-30T02:00:00.000Z" },
      { reason: "bully", note: "", createdAt: "2026-12-30T03:00:00.000Z" },
    ],
  };
  await open("/soan/bao-cao", {
    "POST /auth/refresh": () => session("support"),
    "GET /teacher/reports": () => ok([comment]),
    [`POST /teacher/reports/${uid(80)}`]: () => ok([]),
  });
  expect(await screen.findByText("Bạn dốt thế")).toBeDefined();
  expect(screen.getByText(/Trêu chọc, bắt nạt \(2 người\)/)).toBeDefined();
  expect(screen.getByText("Bạn ấy trêu em")).toBeDefined();
  press("Giữ lại");
  await waitFor(() => screen.getByText("Không có bình luận nào chờ xem."));
  expect(calls.findLast((c) => c.route.startsWith("POST /teacher/reports"))?.body).toEqual({
    action: "keep",
  });
});
