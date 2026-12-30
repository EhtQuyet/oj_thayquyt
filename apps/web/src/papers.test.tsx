import type { PaperDetail, PaperSummary, TeacherPaper, Trial } from "@thayquyt/contracts";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { calls, fail, ok, open, press, session, type, uid } from "./testing.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const at = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
const base: PaperSummary = {
  id: uid(40),
  title: "HSG huyện",
  kind: "thcs",
  year: 2025,
  place: "Phòng GD&ĐT",
  durationMinutes: 150,
  problemCount: 2,
  playerCount: 3,
  mine: { solved: 1, trials: 1 },
};
const list: PaperSummary[] = [
  base,
  {
    ...base,
    id: uid(41),
    title: "Tin học trẻ",
    kind: "tre",
    year: 2024,
    mine: { solved: 2, trials: 0 },
  },
];
const cell = { attempts: 0, solved: false, earned: 0, seconds: null, judging: false };
const problem = { id: uid(21), slug: "tong", title: "Tổng hai số", points: 40 };
const detail: PaperDetail = {
  ...base,
  instructions: "",
  problems: [
    { ...problem, difficulty: "basic", solved: true, best: 100 },
    {
      ...problem,
      id: uid(22),
      slug: "uoc",
      title: "Đếm ước",
      difficulty: null,
      solved: false,
      best: null,
    },
  ],
  trials: [{ id: uid(50), startedAt: at(-500), endedAt: at(-400), score: 40, total: 100 }],
  running: null,
  serverNow: at(0),
};
const trial: Trial = {
  id: uid(51),
  startedAt: at(-10),
  endedAt: null,
  deadlineAt: at(140),
  score: 0,
  total: 40,
  paper: { id: uid(40), title: "HSG huyện", open: true },
  instructions: "",
  problems: [{ ...problem, open: true, cell }],
  serverNow: at(0),
};
const student = { "POST /auth/refresh": () => session("student") };
const papers = (items: PaperSummary[], running: PaperDetail["running"] = null) => ({
  "GET /papers": () => ok({ items, running, serverNow: at(0) }),
});

test("danh sách đề: lọc theo loại, năm, ẩn đề đã giải hết", async () => {
  const router = await open("/tin-hoc/de-thi", { ...student, ...papers(list) });
  await screen.findByRole("link", { name: "HSG huyện" });
  expect(screen.getByText("Đã giải hết 1 trên 2 đề")).toBeDefined();
  screen.getByLabelText("Ẩn đề đã giải hết").click();
  await waitFor(() => expect(screen.queryByRole("link", { name: "Tin học trẻ" })).toBeNull());
  type("Năm", "2024");
  expect(await screen.findByText(/Không có đề nào khớp/)).toBeDefined();
  expect(router.state.location.search).toBe("?con-lai=1&nam=2024");
  const kinds = within(screen.getByRole("navigation", { name: "Loại đề" }));
  expect(kinds.getAllByRole("link").map((a) => a.textContent)).toEqual([
    "Tất cả2",
    "HSG THCS1",
    "Tin học trẻ1",
  ]);
});

test("khách xem được đề, muốn thi thử thì đăng nhập", async () => {
  await open(`/tin-hoc/de-thi/${uid(40)}`, {
    [`GET /papers/${uid(40)}`]: () => ok({ ...detail, mine: null, trials: [] }),
  });
  await screen.findByRole("heading", { name: "HSG huyện" });
  expect(screen.getByRole("link", { name: "Đăng nhập để thi thử" })).toBeDefined();
  expect(screen.queryByText(/Em đã giải/)).toBeNull();
});

test("bắt đầu thi thử: hỏi lại rồi mới chạy đồng hồ, bài đã cất thì không có đường vào", async () => {
  const router = await open(`/tin-hoc/de-thi/${uid(40)}`, {
    ...student,
    [`GET /papers/${uid(40)}`]: () => ok(detail),
    [`POST /papers/${uid(40)}/trials`]: () => ok(trial),
    [`GET /trials/${uid(51)}`]: () => ok(trial),
  });
  await screen.findByRole("link", { name: /40 trên 100 điểm/ });
  expect(screen.queryByRole("link", { name: /Đếm ước/ })).toBeNull();
  press("Thi thử lần nữa");
  expect(calls.some((c) => c.route.startsWith("POST /papers"))).toBe(false);
  press("Bắt đầu");
  await screen.findByRole("heading", { name: "Đang thi thử" });
  expect(router.state.location.pathname).toBe(`/tin-hoc/thi-thu/${uid(51)}`);
  const link = screen.getByRole("link", { name: "Làm bài: Tổng hai số" });
  expect(link.getAttribute("href")).toBe(`/tin-hoc/luyen-tap/tong?thu=${uid(51)}`);
});

test("kết thúc sớm: nhắc bài chưa nộp, xong thì hiện kết quả", async () => {
  await open(`/tin-hoc/thi-thu/${uid(51)}`, {
    ...student,
    [`GET /trials/${uid(51)}`]: () => ok(trial),
    [`POST /trials/${uid(51)}/finish`]: () => ok({ ...trial, endedAt: at(0) }),
  });
  await screen.findByRole("heading", { name: "Đang thi thử" });
  press("Kết thúc bài thi");
  expect(screen.getByText(/Còn 1 bài em chưa nộp/)).toBeDefined();
  press("Kết thúc");
  await screen.findByRole("heading", { name: "Kết quả thi thử" });
  expect(screen.queryByRole("timer")).toBeNull();
  expect(screen.getByRole("link", { name: "Luyện bài: Tổng hai số" }).getAttribute("href")).toBe(
    "/tin-hoc/luyen-tap/tong",
  );
});

test("soạn đề: lưu đủ các ô rồi mới mở được", async () => {
  const paper: TeacherPaper = {
    id: uid(40),
    status: "draft",
    title: "HSG huyện",
    kind: "thcs",
    year: 2025,
    place: "",
    durationMinutes: 150,
    instructions: "",
    problems: [{ id: uid(21), title: "Tổng hai số", points: 40, open: true }],
  };
  const path = `/teacher/papers/${uid(40)}`;
  await open(`/soan/de-thi/${uid(40)}`, {
    "POST /auth/refresh": () => session("exam_manager"),
    [`GET ${path}`]: () => ok(paper),
    [`PUT ${path}`]: (body) => ok({ ...paper, ...(body as object), problems: paper.problems }),
    [`POST ${path}/transition`]: () => ok({ ...paper, status: "published" }),
  });
  await screen.findByRole("button", { name: "Mở đề" });
  type("Thời gian làm bài (phút)", "0");
  press("Lưu thay đổi");
  await screen.findByText("Có ô cần sửa.");
  type("Thời gian làm bài (phút)", "120");
  press("Lưu thay đổi");
  await screen.findByText("Đủ rồi, mở được.");
  expect(calls.find((c) => c.route === `PUT ${path}`)?.body).toMatchObject({
    durationMinutes: 120,
    problems: [{ id: uid(21), points: 40 }],
  });
  press("Mở đề");
  await screen.findByText("Đã lưu, học sinh đang thấy bản này.");
});

test("giáo viên thường không vào được phần soạn đề", async () => {
  await open("/soan/de-thi", {
    "POST /auth/refresh": () => session("teacher"),
    "GET /teacher/papers": () => fail(403, "FORBIDDEN"),
  });
  expect(await screen.findByText("Khu này dành cho giáo viên")).toBeDefined();
});
