import type { Contest, ContestCell, ContestRow, TeacherContest } from "@thayquyt/contracts";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { calls, fail, ok, open, press, session, type, uid } from "./testing.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const HOUR = 3_600_000;
const at = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString();
const empty: ContestCell = { attempts: 0, solved: false, earned: 0, seconds: null, judging: false };
const solved: ContestCell = { ...empty, attempts: 2, solved: true, earned: 40, seconds: 545 };
const mine: ContestRow = {
  rank: 2,
  seat: 7,
  name: null,
  me: true,
  score: 40,
  penalty: 545,
  cells: [solved, empty],
};
const top: ContestRow = {
  ...mine,
  rank: 1,
  seat: 3,
  name: "Mây Tím",
  me: false,
  score: 100,
  cells: [solved, { ...empty, attempts: 1, solved: true, earned: 60, seconds: 60 }],
};
const problems = [
  { id: uid(21), slug: "tong", title: "Tổng hai số", points: 40 },
  { id: uid(22), slug: "uoc", title: "Đếm ước số", points: 60 },
];
const running = (): Contest => ({
  id: uid(20),
  title: "Đấu trường",
  startsAt: at(-1),
  endsAt: at(1),
  scoring: "ioi",
  audience: "classes",
  problemCount: 2,
  participantCount: 2,
  joined: true,
  instructions: "Làm bài một mình.",
  board: "live",
  problems,
  mine,
  rows: [top, mine],
  serverNow: at(0),
});
const student = { "POST /auth/refresh": () => session("student") };
const show = (contest: Contest, query = "") =>
  open(`/contest/${uid(20)}${query}`, {
    ...student,
    [`GET /contests/${uid(20)}`]: () => ok(contest),
  });

test("danh sách contest: chia theo lúc diễn ra, việc cần làm đúng từng nhóm", async () => {
  const base = running();
  await open("/contest", {
    ...student,
    "GET /contests": () =>
      ok({
        serverNow: at(0),
        items: [
          { ...base, id: uid(31), title: "Sắp thi", startsAt: at(5), endsAt: at(6), joined: false },
          base,
          { ...base, id: uid(32), title: "Xong rồi", startsAt: at(-9), endsAt: at(-8) },
        ],
      }),
  });
  await screen.findByRole("region", { name: "Contest đang diễn ra" });
  expect(screen.getByRole("heading", { name: "Sắp tới" })).toBeDefined();
  const href = (name: RegExp) => screen.getByRole("link", { name }).getAttribute("href");
  expect(href(/^Vào thi/)).toBe(`/contest/${uid(20)}`);
  expect(href(/^Ghi tên/)).toBe(`/contest/${uid(31)}`);
  expect(href(/^Xem bảng điểm/)).toBe(`/contest/${uid(32)}?muc=bang-diem`);
});

test("đang thi: bài mở kèm ngữ cảnh contest, bảng điểm giấu tên bạn chưa chọn hiện", async () => {
  await show(running());
  const link = await screen.findByRole("link", { name: /^A.*Tổng hai số$/ });
  expect(link.getAttribute("href")).toBe(`/luyen-tap/tong?contest=${uid(20)}`);
  expect(screen.getByText("2 trên 2")).toBeDefined();

  fireEvent.click(screen.getByRole("link", { name: "Bảng điểm" }));
  const board = await screen.findByRole("region", { name: "Kết quả từng thí sinh" });
  expect(within(board).getByText("Thí sinh 7 (em)")).toBeDefined();
  expect(within(board).getAllByText("Sau 9 phút 5 giây")).toHaveLength(2);
});

test("bảng điểm đóng trong giờ: chỉ thấy kết quả của mình", async () => {
  await show(
    { ...running(), board: "after", rows: null, mine: { ...mine, rank: null } },
    "?muc=bang-diem",
  );
  expect(await screen.findByText(/^Bảng điểm hiện sau khi hết giờ/)).toBeDefined();
  expect(screen.getByText("Hiện sau giờ thi")).toBeDefined();
  expect(screen.queryByRole("table")).toBeNull();
});

test("ghi tên: chưa ghi thì chưa có mục Bài thi, ghi xong thấy đề", async () => {
  const outside = { ...running(), joined: false, problems: null, mine: null };
  await open(`/contest/${uid(20)}`, {
    ...student,
    [`GET /contests/${uid(20)}`]: () => ok(outside),
    [`POST /contests/${uid(20)}/join`]: () => ok(running()),
  });
  await screen.findByRole("button", { name: "Ghi tên và vào thi" });
  expect(screen.queryByRole("link", { name: "Bài thi" })).toBeNull();
  press("Ghi tên và vào thi");
  expect(await screen.findByRole("link", { name: /^A.*Tổng hai số$/ })).toBeDefined();
});

test("contest của lớp khác: nói không có, dẫn về danh sách", async () => {
  await open(`/contest/${uid(20)}`, {
    ...student,
    [`GET /contests/${uid(20)}`]: () => fail(404, "NOT_FOUND"),
  });
  expect(await screen.findByText("Không có contest này")).toBeDefined();
});

const draft = (): TeacherContest => ({
  id: uid(20),
  title: "Đấu trường",
  instructions: "",
  startsAt: at(24),
  endsAt: at(26),
  scoring: "ioi",
  board: "live",
  audience: "classes",
  classroomIds: [],
  problems,
  status: "draft",
  classrooms: [{ id: uid(40), name: "Tin 8A" }],
  canOpenPublic: false,
  rows: [],
  serverNow: at(0),
});

test("soạn contest: chưa đủ thì chưa mở được, lưu đúng lớp và luật, ICPC không hỏi điểm", async () => {
  await open(`/soan/contest/${uid(20)}`, {
    "POST /auth/refresh": () => session("teacher"),
    [`GET /teacher/contests/${uid(20)}`]: () => ok(draft()),
    [`PUT /teacher/contests/${uid(20)}`]: (body) =>
      ok({ ...draft(), ...(body as object), problems }),
  });
  const publish = () => screen.getByRole<HTMLButtonElement>("button", { name: "Mở contest" });
  await screen.findByRole("button", { name: "Mở contest" });
  expect(publish().disabled).toBe(true);
  expect(screen.queryByText("Ai được ghi tên")).toBeNull();
  expect(screen.getAllByLabelText("Điểm")).toHaveLength(2);

  fireEvent.click(screen.getByRole("checkbox", { name: "Tin 8A" }));
  fireEvent.click(screen.getByRole("radio", { name: "Đếm số bài đúng" }));
  expect(screen.queryByLabelText("Điểm")).toBeNull();
  type("Tên contest", "Đấu trường 8A");
  press("Lưu bài");
  await waitFor(() => expect(publish().disabled).toBe(false));
  expect(calls.find((c) => c.route.startsWith("PUT"))?.body).toMatchObject({
    title: "Đấu trường 8A",
    classroomIds: [uid(40)],
    scoring: "icpc",
  });
});

test("người coi thi vào được phần contest, học sinh thì không", async () => {
  const list = { "GET /teacher/contests": () => ok([]) };
  await open("/soan/contest", { "POST /auth/refresh": () => session("exam_manager"), ...list });
  expect(await screen.findByLabelText("Tên contest")).toBeDefined();
  cleanup();
  await open("/soan/contest", { ...student, ...list });
  await waitFor(() => expect(calls.length).toBeGreaterThan(0));
  expect(screen.queryByLabelText("Tên contest")).toBeNull();
});
