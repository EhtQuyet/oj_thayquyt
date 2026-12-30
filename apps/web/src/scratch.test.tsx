import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { calls, fail, ok, open, press, session, type, uid } from "./testing.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const criteria = [
  { text: "Mèo đi được", points: 60 },
  { text: "Có ý tưởng riêng", points: 40 },
];
const activity = {
  id: uid(50),
  slug: "meo",
  title: "Mèo hứng táo",
  difficulty: "basic",
  goal: "Mèo hứng táo rơi.",
  steps: ["Thêm chú mèo.", "Cho mèo chạy."],
  starterUrl: null,
  resources: [],
  criteria,
};
const project = "https://scratch.mit.edu/projects/123";
const waiting = {
  id: uid(51),
  activity: { slug: "meo", title: "Mèo hứng táo" },
  status: "SUBMITTED",
  projectUrl: project,
  file: null,
  note: "",
  submittedAt: "2026-12-23T07:00:00.000Z",
  criteria,
  review: null,
};
const review = {
  points: [60, 20],
  score: 80,
  feedback: "Mèo chạy mượt.",
  reviewer: "Cô An",
  reviewedAt: "2026-12-23T08:00:00.000Z",
};
const graded = { ...waiting, status: "REVIEWED", review };
const empty = { meta: { page: 1, pageSize: 20, total: 0 } };

test("khách xem được từng bước, tới lúc nộp mới cần đăng nhập", async () => {
  const router = await open("/tin-hoc/scratch/meo", {
    "GET /scratch/activities/meo": () => ok(activity),
  });
  expect(await screen.findByText("Thêm chú mèo.")).toBeDefined();
  expect(screen.queryByText("Cho mèo chạy.")).toBeNull();
  screen.getByRole("link", { name: "Xong, bước tiếp" }).click();
  expect(await screen.findByText("Cho mèo chạy.")).toBeDefined();
  expect(router.state.location.search).toBe("?buoc=2");
  screen.getByRole("link", { name: "Xong, đi nộp" }).click();
  expect(await screen.findByRole("link", { name: "Đăng nhập để nộp" })).toBeDefined();
  expect(screen.queryByLabelText("Dán link dự án vào đây")).toBeNull();
});

test("bước lạ trên địa chỉ thì về bước gần nhất, không hỏng trang", async () => {
  await open("/tin-hoc/scratch/meo?buoc=99", { "GET /scratch/activities/meo": () => ok(activity) });
  expect(await screen.findByText("Cho mèo chạy.")).toBeDefined();
  cleanup();
  await open("/tin-hoc/scratch/meo?buoc=abc", {
    "GET /scratch/activities/meo": () => ok(activity),
  });
  expect(await screen.findByText("Thêm chú mèo.")).toBeDefined();
});

test("link sai bị chặn ngay trên trang, link đúng thì nộp và hiện chờ chấm", async () => {
  const submit = `POST /scratch/activities/${uid(50)}/submissions`;
  await open("/tin-hoc/scratch/meo?buoc=nop", {
    "POST /auth/refresh": () => session("student"),
    "GET /scratch/activities/meo": () => ok(activity),
    "GET /me/scratch-submissions?activity=meo": () => ok([], empty),
    [submit]: () => ok(waiting),
  });
  await screen.findByLabelText("Dán link dự án vào đây");
  type("Dán link dự án vào đây", "https://youtube.com/abc");
  press("Nộp dự án");
  expect(await screen.findByText(/Link phải có dạng/)).toBeDefined();
  expect(calls.some((c) => c.route === submit)).toBe(false);

  type("Dán link dự án vào đây", "scratch.mit.edu/projects/123/editor/");
  press("Nộp dự án");
  expect(await screen.findByText("Đang chờ thầy cô chấm")).toBeDefined();
  expect(calls.find((c) => c.route === submit)?.body).toMatchObject({ projectUrl: project });
  expect(screen.getByRole("button", { name: "Nộp lại" })).toBeDefined();
});

test("nộp tệp .sb3: sai loại thì báo ngay, đúng thì tải lên rồi nộp bằng mã tệp", async () => {
  const submit = `POST /scratch/activities/${uid(50)}/submissions`;
  const file = { id: uid(60), name: "meo.sb3", size: 2048, url: "https://kho.example.test/meo" };
  const upload = "POST /uploads?purpose=scratch&name=meo.sb3";
  await open("/tin-hoc/scratch/meo?buoc=nop", {
    "POST /auth/refresh": () => session("student"),
    "GET /scratch/activities/meo": () => ok(activity),
    "GET /me/scratch-submissions?activity=meo": () => ok([], empty),
    [upload]: () => ok(file),
    [submit]: () => ok({ ...waiting, projectUrl: null, file }),
  });
  fireEvent.click(await screen.findByLabelText(/Phần mềm trên máy/));
  const pick = (name: string) => {
    const input = document.querySelector("input[type=file]") as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(["PK"], name)] } });
  };
  pick("meo.exe");
  expect(await screen.findByText("Chỉ nhận tệp sb3")).toBeDefined();
  expect(calls.some((c) => c.route.startsWith("POST /uploads"))).toBe(false);

  pick("meo.sb3");
  await screen.findByText(/Đổi tệp khác/);
  press("Nộp dự án");
  expect(await screen.findByText("Đang chờ thầy cô chấm")).toBeDefined();
  expect(calls.find((c) => c.route === submit)?.body).toMatchObject({ fileId: file.id });
});

test("bài đã chấm hiện điểm từng tiêu chí và lời phê, không kèm mã của máy chấm", async () => {
  await open("/tin-hoc/scratch/meo?buoc=nop", {
    "POST /auth/refresh": () => session("student"),
    "GET /scratch/activities/meo": () => ok(activity),
    "GET /me/scratch-submissions?activity=meo": () => ok([graded], empty),
  });
  const result = within(await screen.findByLabelText("Lần nộp gần nhất"));
  expect(result.getByText("80 trên 100 điểm")).toBeDefined();
  expect(result.getByText("20 trên 40")).toBeDefined();
  expect(result.getByText("Mèo chạy mượt.")).toBeDefined();
  expect(result.queryByText(/AC/)).toBeNull();
});

const detail = {
  ...waiting,
  activity: { id: uid(50), title: "Mèo hứng táo" },
  student: "Minh Khôi",
  goal: activity.goal,
  nextId: uid(52),
};
const first = "Mèo đi được, tối đa 60 điểm";
const second = "Có ý tưởng riêng, tối đa 40 điểm";
const gradePath = `/soan/cham/${uid(51)}`;
const gradeApi = `/teacher/scratch/submissions/${uid(51)}`;

test("chấm: điểm quá mức bị chặn, điểm đúng thì lưu rồi mời sang bài kế tiếp", async () => {
  const save = `POST ${gradeApi}/review`;
  await open(gradePath, {
    "POST /auth/refresh": () => session("teacher"),
    [`GET ${gradeApi}`]: () => ok(detail),
    [save]: () => ok({ ...detail, status: "REVIEWED", review }),
  });
  await screen.findByLabelText(first);
  // Mở trang chấm chưa được gọi sang Scratch.
  expect(document.querySelector("iframe")).toBeNull();
  type(first, "61");
  press("Lưu điểm");
  expect(await screen.findByText("Từ 0 tới 60")).toBeDefined();
  expect(screen.getByText("Từ 0 tới 40")).toBeDefined();
  expect(calls.some((c) => c.route === save)).toBe(false);

  type(first, "60");
  expect(screen.queryByText("Từ 0 tới 60")).toBeNull();
  type(second, "20");
  type("Lời phê", "Mèo chạy mượt.");
  press("Lưu điểm");
  expect(await screen.findByText("Đã lưu.")).toBeDefined();
  expect(calls.find((c) => c.route === save)?.body).toEqual({
    submittedAt: detail.submittedAt,
    points: [60, 20],
    feedback: "Mèo chạy mượt.",
  });
  const next = screen.getByRole("link", { name: "Bài kế tiếp" });
  expect(next.getAttribute("href")).toBe(`/soan/cham/${uid(52)}`);
});

test("học sinh vừa nộp lại thì giáo viên được báo, điểm không bị lưu nhầm", async () => {
  const message = "Học sinh vừa nộp lại bài này. Tải lại trang để chấm bản mới.";
  await open(gradePath, {
    "POST /auth/refresh": () => session("teacher"),
    [`GET ${gradeApi}`]: () => ok(detail),
    [`POST ${gradeApi}/review`]: () => fail(409, "SUBMISSION_CHANGED", message),
  });
  await screen.findByLabelText(first);
  type(first, "60");
  type(second, "40");
  press("Lưu điểm");
  expect(await screen.findByText(message)).toBeDefined();
  expect(screen.queryByText("Đã lưu.")).toBeNull();
});

const monitor = {
  checkedAt: "2026-12-23T07:00:00.000Z",
  online: false,
  queues: null,
  submissions: { queued: 1, running: 0, oldestAt: "2026-12-23T06:55:00.000Z" },
  lastHour: { judged: 0, typicalSeconds: null },
  pending: [],
  broken: [
    {
      id: uid(53),
      problem: { slug: "tong", title: "Tổng hai số" },
      languageCode: "cpp17",
      status: "FINAL",
      submittedAt: "2026-12-23T06:00:00.000Z",
      queuedAt: "2026-12-23T06:00:00.000Z",
    },
  ],
  brokenTotal: 1,
};

test("trang máy chấm nói rõ chỗ hỏng và xếp hàng lại được bài lỗi", async () => {
  const again = `POST /admin/submissions/${uid(53)}/rejudge`;
  await open("/quan-tri/may-cham", {
    "POST /auth/refresh": () => session("admin"),
    "GET /admin/judge": () => ok(monitor),
    [again]: () => ok({ ...monitor, online: true, broken: [], brokenTotal: 0 }),
  });
  expect(await screen.findByText("Đang nghỉ")).toBeDefined();
  expect(screen.getByText(/Không hỏi được hàng đợi Redis/)).toBeDefined();
  expect(screen.getByText("5 phút")).toBeDefined();
  screen.getByRole("button", { name: /^Chấm lại Tổng hai số/ }).click();
  await waitFor(() => expect(screen.queryByText("Máy báo hỏng")).toBeNull());
  expect(calls.some((c) => c.route === again)).toBe(true);
});

test("người không phải quản trị viên không vào được trang máy chấm", async () => {
  await open("/quan-tri/may-cham", { "POST /auth/refresh": () => session("teacher") });
  expect(await screen.findByText("Khu này dành cho quản trị viên")).toBeDefined();
  expect(calls.some((c) => c.route.includes("/admin/"))).toBe(false);
});
