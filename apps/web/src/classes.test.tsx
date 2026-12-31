import {
  publicQuestion,
  type Assignment,
  type Attempt,
  type Question,
  type TeacherAssignment,
  toLocalTime,
} from "@thayquyt/contracts";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { sheetFile } from "./lib/sheet.ts";
import { readZip } from "./lib/zip.ts";
import { calls, fail, ok, open, press, session, type, uid } from "./testing.tsx";

const student = () => session("student");
const teacher = () => session("teacher");
const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const sent = (route: string) => calls.filter((c) => c.route === route).map((c) => c.body);

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  // KaTeX từ chối vẽ khi trang thiếu doctype, như trang trống của bộ thử.
  Object.defineProperty(document, "compatMode", { value: "CSS1Compat", configurable: true });
  window.scrollTo = vi.fn() as typeof window.scrollTo;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const classroom = { id: uid(71), name: "Tin 8A" };
const work = { state: "none", score: null, late: false, attempts: 0 } as const;
const item = {
  id: uid(21),
  type: "problem",
  title: "Tổng hai số",
  prompt: "",
  points: 10,
  slug: "tong-hai-so",
  journey: null,
  work,
  attemptId: null,
  answer: null,
  feedback: null,
  grader: null,
} as const;
const textItem = {
  ...item,
  id: uid(22),
  type: "text",
  slug: null,
  prompt: "Vòng lặp là gì?",
} as const;
const assignment: Assignment = {
  id: uid(72),
  title: "Tuần 1",
  classroom: { ...classroom, subject: "informatics" },
  opensAt: null,
  dueAt: inHours(24),
  open: true,
  itemCount: 2,
  doneCount: 0,
  score: null,
  points: 20,
  instructions: "",
  latePolicy: "accept",
  maxAttempts: null,
  scoringPolicy: "best",
  items: [item, textItem],
};

test("vào lớp bằng link có mã: mã điền sẵn, vào xong tới trang lớp", async () => {
  const router = await open("/lop?ma=AB23CD45", {
    "POST /auth/refresh": student,
    "GET /me/classrooms": () => ok([]),
    "POST /classrooms/join": () => ok({ id: uid(71) }),
    [`GET /classrooms/${uid(71)}`]: () =>
      ok({
        ...classroom,
        description: "",
        subject: "informatics",
        grade: null,
        teacher: "Cô An",
        schedules: [],
        assignments: [],
        exams: [],
      }),
  });
  expect(await screen.findByLabelText(/Mã lớp/)).toHaveProperty("value", "AB23CD45");
  press("Vào lớp");
  expect(await screen.findByRole("heading", { name: "Tin 8A" })).toBeTruthy();
  expect(router.state.location.pathname).toBe(`/lop/${uid(71)}`);
  expect(sent("POST /classrooms/join")).toEqual([{ joinCode: "AB23CD45" }]);
});

test("khách mở link vào lớp thì đăng nhập xong vẫn còn mã", async () => {
  const router = await open("/lop?ma=AB23CD45", {});
  await screen.findByRole("heading", { name: "Đăng nhập" });
  expect(router.state.location.state).toEqual({ from: "/lop?ma=AB23CD45" });
});

test("trang lớp: đang trong giờ học thì có nút vào phòng học", async () => {
  const now = {
    id: uid(73),
    title: "Buổi 1",
    startsAt: inHours(-0.5),
    endsAt: inHours(1),
    meetingProvider: "meet",
    meetingUrl: "https://meet.google.com/abc-defg-hij",
    cancelled: false,
    attendance: null,
  };
  const past = { startsAt: inHours(-50), endsAt: inHours(-49), title: "Buổi 0" };
  await open(`/lop/${uid(71)}`, {
    "POST /auth/refresh": student,
    [`GET /classrooms/${uid(71)}`]: () =>
      ok({
        ...classroom,
        description: "",
        subject: "informatics",
        grade: null,
        teacher: "Cô An",
        schedules: [
          { ...now, ...past, id: uid(75), attendance: "late" },
          now,
          { ...now, id: uid(74), title: "Buổi 2", cancelled: true },
        ],
        assignments: [assignment],
        exams: [],
      }),
  });
  const [link] = await screen.findAllByRole("link", { name: "Vào Google Meet" });
  expect(link?.getAttribute("href")).toBe(now.meetingUrl);
  expect(link?.getAttribute("data-kieu")).toBe("primary");
  expect(screen.getByText("Nghỉ")).toBeTruthy();
  expect(screen.getByText("1 buổi đã qua")).toBeTruthy();
  expect(screen.getByText("Đi trễ")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Tuần 1" })).toBeTruthy();
});

test("lịch hằng tuần và điểm danh: tạo nhiều buổi, chỉ cần bấm em vắng", async () => {
  const session = {
    id: uid(76),
    title: "Buổi 1",
    startsAt: inHours(-1),
    endsAt: inHours(1),
    meetingProvider: null,
    meetingUrl: null,
    cancelled: false,
    weekly: true,
    marked: 0,
    attended: 0,
  };
  const room = (change = {}) =>
    ok({
      ...classroom,
      description: "",
      subject: "informatics",
      grade: null,
      teacher: "Cô An",
      status: "active",
      memberCount: 2,
      joinCode: "AB23CD45",
      members,
      schedules: [{ ...session, ...change }],
      assignments: [],
      exams: [],
      cells: [],
    });
  await open(`/soan/lop/${uid(71)}?muc=lich`, {
    "POST /auth/refresh": teacher,
    [`GET /teacher/classrooms/${uid(71)}`]: () => room(),
    [`GET /teacher/schedules/${uid(76)}/attendance`]: () =>
      ok({ students: members.map((m) => ({ ...m, status: null })) }),
    [`PUT /teacher/schedules/${uid(76)}/attendance`]: () => room({ marked: 2, attended: 1 }),
    [`DELETE /teacher/schedules/${uid(76)}?scope=following`]: () => room({ cancelled: true }),
  });
  fireEvent.click(await screen.findByRole("button", { name: "Điểm danh: Buổi 1" }));
  const [first, second] = await screen.findAllByRole("group");
  if (!first || !second) throw new Error("Thiếu học sinh trong bảng điểm danh");
  fireEvent.click(within(second).getByLabelText("Vắng"));
  press("Lưu điểm danh");
  expect(await screen.findByText("Có mặt 1 trên 2 em")).toBeTruthy();
  const sent = calls.find((c) => c.route.startsWith("PUT ") && c.route.endsWith("/attendance"));
  expect(sent?.body).toEqual({
    marks: [
      { userId: members[0]?.id, status: "present" },
      { userId: members[1]?.id, status: "absent" },
    ],
  });
  press("Huỷ từ buổi này: Buổi 1");
  press("Huỷ các buổi này");
  expect(await screen.findByText("Đã báo nghỉ")).toBeTruthy();

  press("Thêm buổi học");
  fireEvent.click(screen.getByLabelText("Lặp lại hằng tuần"));
  expect(screen.getByLabelText<HTMLInputElement>("Số buổi").value).toBe("12");
});

test("bài giao: mở bài code kèm đúng mục, trả lời tại chỗ, thấy điểm và lời phê", async () => {
  const graded: Assignment = {
    ...assignment,
    items: [
      {
        ...item,
        work: { state: "done", score: 8, late: true, attempts: 2 },
        feedback: "Khá lắm.",
        grader: "Cô An",
      },
      {
        ...textItem,
        work: { state: "waiting", score: null, late: false, attempts: 1 },
        answer: { id: uid(75), content: "Là làm đi làm lại", file: null, submittedAt: inHours(0) },
      },
    ],
  };
  await open(`/bai-giao/${uid(72)}`, {
    "POST /auth/refresh": student,
    [`GET /assignments/${uid(72)}`]: () => ok(assignment),
    [`POST /assignment-items/${uid(22)}/submissions`]: () => ok(graded),
  });
  const door = await screen.findByRole("link", { name: "Làm bài" });
  expect(door.getAttribute("href")).toBe(
    `/tin-hoc/luyen-tap/tong-hai-so?giao=${uid(72)}&muc=${uid(21)}`,
  );
  press("Trả lời");
  type("Câu trả lời của em", "Là làm đi làm lại");
  press("Nộp");
  expect(await screen.findByText("Chờ thầy cô chấm")).toBeTruthy();
  expect(screen.getByText("Là làm đi làm lại")).toBeTruthy();
  expect(screen.getByText("Cô An nhắn")).toBeTruthy();
  expect(screen.getByText(/8 trên 10 điểm/)).toBeTruthy();
  expect(screen.getByText(/nộp trễ/)).toBeTruthy();
});

// ---- Phòng làm bài ----

const Q = [uid(31), uid(32)] as const;
const full: Question[] = [
  {
    id: Q[0],
    type: "single",
    prompt: "Vòng lặp nào có đếm?",
    code: "",
    options: [
      { id: "a", text: "for", correct: true },
      { id: "b", text: "while", correct: false },
    ],
    accepted: [],
    points: 2,
    explanation: "Vì có biến đếm.",
  },
  {
    id: Q[1],
    type: "short",
    prompt: "In ra gì?",
    code: "",
    options: [],
    accepted: ["5"],
    points: 3,
    explanation: "",
  },
];
const ATTEMPT = uid(76);
const attempt = (change: Partial<Attempt> = {}): Attempt => ({
  id: ATTEMPT,
  kind: "exam",
  subject: null,
  title: "Giữa kỳ",
  student: "Khôi",
  parentId: uid(77),
  status: "IN_PROGRESS",
  startedAt: inHours(-0.1),
  deadlineAt: inHours(0.5),
  submittedAt: null,
  serverNow: inHours(0),
  savedAt: null,
  questions: full.map(({ id, type, prompt, code, options, points }) => ({
    id,
    type,
    prompt,
    code,
    options: options.map(({ id, text }) => ({ id, text })),
    points,
  })),
  numbers: null,
  images: {},
  answers: {},
  grade: null,
  files: {},
  hints: {},
  problems: [
    { slug: "tong-hai-so", title: "Tổng hai số", points: 10, submissionCount: 0, earned: null },
  ],
  reveal: "submit",
  result: null,
  ...change,
});
const submitted = (change: Partial<Attempt> = {}) =>
  attempt({ status: "SUBMITTED", submittedAt: inHours(0), ...change });
const SAVE = `PUT /attempts/${ATTEMPT}/answers`;

test("làm bài: tự lưu câu vừa sửa, nhắc câu trống trước khi nộp, nộp xong hiện lời giải", async () => {
  await open(`/lam-bai/${ATTEMPT}`, {
    "POST /auth/refresh": student,
    [`GET /attempts/${ATTEMPT}`]: () => ok(attempt({ subject: "informatics" })),
    [SAVE]: () => ok({ savedAt: "2026-12-23T02:41:07.000Z" }),
    [`POST /attempts/${ATTEMPT}/submit`]: () =>
      ok(
        submitted({
          answers: { [Q[0]]: ["b"] },
          result: {
            score: 0,
            total: 15,
            judging: false,
            waiting: 0,
            grades: {},
            xp: 0,
            questions: full,
          },
        }),
      ),
  });
  fireEvent.click(await screen.findByRole("radio", { name: "while" }));
  // Phòng làm bài nằm ngoài đường dẫn của mọi mục, menu vẫn sáng đúng chỗ.
  const lit = screen.getAllByRole("link", { name: "Lớp" });
  expect(lit.some((a) => a.getAttribute("aria-current") === "true")).toBe(true);
  expect(await screen.findByText("Đã lưu 09:41:07", {}, { timeout: 3000 })).toBeTruthy();
  expect(sent(SAVE)).toEqual([{ answers: { [Q[0]]: ["b"] } }]);
  expect(screen.getByRole("link", { name: "Câu 1, đã làm" })).toBeTruthy();

  press("Nộp bài");
  const dialog = await screen.findByRole("dialog", { hidden: true });
  expect(dialog.textContent).toContain("Chưa làm xong câu 2.");
  expect(dialog.textContent).toContain("Chưa nộp code bài Tổng hai số.");
  fireEvent.click(within(dialog).getByText("Nộp bài"));
  expect(await screen.findByText("0 trên 15 điểm")).toBeTruthy();
  expect(screen.getByText("Vì có biến đếm.")).toBeTruthy();
  expect(screen.getByText("Em chọn")).toBeTruthy();
  expect(screen.getByText("Đáp án đúng")).toBeTruthy();

  // Lưới câu nói rõ đúng sai bằng chữ; bộ lọc chỉ giữ loại đã chọn, bấm số câu thì hiện lại.
  expect(screen.getByRole("link", { name: "Câu 2, bỏ trống" })).toBeTruthy();
  press("Chưa đúng (1)");
  expect(screen.queryByText("In ra gì?")).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: "Câu 2, bỏ trống" }));
  expect(screen.getByText("In ra gì?")).toBeTruthy();
});

test("dấu xem lại sau còn nguyên khi rời phòng thi rồi quay lại", async () => {
  const handlers = {
    "POST /auth/refresh": student,
    [`GET /attempts/${ATTEMPT}`]: () => ok(attempt()),
  };
  await open(`/lam-bai/${ATTEMPT}`, handlers);
  fireEvent.click((await screen.findAllByLabelText("Xem lại sau"))[1] as HTMLElement);
  expect(screen.getByRole("link", { name: "Câu 2, chưa làm, đang đánh dấu" })).toBeTruthy();
  cleanup();
  await open(`/lam-bai/${ATTEMPT}`, handlers);
  expect(await screen.findByRole("link", { name: "Câu 2, chưa làm, đang đánh dấu" })).toBeTruthy();
});

test("mất mạng lúc làm bài: báo rõ, giữ trên máy, tải lại trang thì gửi lại", async () => {
  const handlers = {
    "POST /auth/refresh": student,
    [`GET /attempts/${ATTEMPT}`]: () => ok(attempt()),
  };
  await open(`/lam-bai/${ATTEMPT}`, {
    ...handlers,
    [SAVE]: () => {
      throw new TypeError("Failed to fetch");
    },
  });
  fireEvent.change(await screen.findByLabelText("Câu trả lời"), { target: { value: "5" } });
  expect(
    await screen.findByText("Mất mạng, bài đang giữ trên máy này", {}, { timeout: 3000 }),
  ).toBeTruthy();
  cleanup();

  await open(`/lam-bai/${ATTEMPT}`, {
    ...handlers,
    [SAVE]: () => ok({ savedAt: inHours(0) }),
  });
  expect(await screen.findByLabelText("Câu trả lời")).toHaveProperty("value", "5");
  await waitFor(() => expect(sent(SAVE)).toEqual([{ answers: { [Q[1]]: ["5"] } }]));
  await waitFor(() => expect(localStorage.getItem(`bai-lam:${ATTEMPT}`)).toBeNull());
});

test("hết giờ thì tự nộp; đồng hồ theo giờ máy chủ chứ không theo giờ máy", async () => {
  // Máy học sinh chạy chậm một giờ: theo giờ máy thì còn lâu, theo máy chủ thì vừa hết.
  await open(`/lam-bai/${ATTEMPT}`, {
    "POST /auth/refresh": student,
    [`GET /attempts/${ATTEMPT}`]: () =>
      ok(attempt({ serverNow: inHours(1), deadlineAt: inHours(1) })),
    [`POST /attempts/${ATTEMPT}/submit`]: () => ok(submitted({ reveal: "closed" })),
  });
  expect(await screen.findByText(/Đã nhận bài lúc/, {}, { timeout: 3000 })).toBeTruthy();
  expect(screen.getByText(/sau khi kỳ thi đóng/)).toBeTruthy();
});

test("bài đã bị chốt ở máy chủ thì chuyển sang bản đã nộp thay vì cho gõ tiếp", async () => {
  let closed = false;
  await open(`/lam-bai/${ATTEMPT}`, {
    "POST /auth/refresh": student,
    [`GET /attempts/${ATTEMPT}`]: () => ok(closed ? submitted({ reveal: "never" }) : attempt()),
    [SAVE]: () => {
      closed = true;
      return fail(409, "TIME_UP");
    },
  });
  fireEvent.click(await screen.findByRole("radio", { name: "for" }));
  expect(await screen.findByText(/Thầy cô sẽ báo riêng/, {}, { timeout: 3000 })).toBeTruthy();
});

test("trang vào thi: chưa tới giờ thì chưa có nút, đang mở thì vào được", async () => {
  const lobby = {
    id: uid(77),
    title: "Giữa kỳ",
    startsAt: inHours(1),
    endsAt: inHours(2),
    durationMinutes: 45,
    attempt: null,
    classroom,
    instructions: "",
    questionCount: 2,
    problemCount: 1,
    points: 15,
    reveal: "closed",
    shuffle: false,
    serverNow: inHours(0),
  };
  await open(`/thi/${uid(77)}`, {
    "POST /auth/refresh": student,
    [`GET /exams/${uid(77)}`]: () => ok(lobby),
  });
  expect(await screen.findByText(/nút vào thi hiện ở đây/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Vào thi/ })).toBeNull();
  cleanup();

  const router = await open(`/thi/${uid(77)}`, {
    "POST /auth/refresh": student,
    [`GET /exams/${uid(77)}`]: () => ok({ ...lobby, startsAt: inHours(-1) }),
    [`POST /exams/${uid(77)}/attempts`]: () => ok({ id: ATTEMPT }),
    [`GET /attempts/${ATTEMPT}`]: () => ok(attempt()),
  });
  fireEvent.click(await screen.findByRole("button", { name: /Vào thi/ }));
  await waitFor(() => expect(router.state.location.pathname).toBe(`/lam-bai/${ATTEMPT}`));
});

test("thông báo: bấm chuông thì thả danh sách xuống, đánh dấu đọc hết, mở một tin", async () => {
  const notice = {
    id: uid(78),
    title: "Bài mới: Tuần 1",
    body: "Lớp Tin 8A.",
    link: "/lop",
    read: false,
    createdAt: inHours(-2),
  };
  const read = { ...notice, read: true };
  let current = notice;
  const router = await open("/ho-so", {
    "POST /auth/refresh": student,
    "GET /me/notifications": () => ok([current], { meta: { unread: current.read ? 0 : 1 } }),
    "POST /me/notifications/read": () => {
      current = read;
      return ok([read], { meta: { unread: 0 } });
    },
  });
  fireEvent.click(await screen.findByRole("button", { name: "Thông báo, 1 chưa đọc" }));
  const list = within(screen.getByRole("region", { name: "Danh sách thông báo" }));
  expect(list.getByText("2 giờ trước")).toBeTruthy();
  expect(list.getByText("Chưa đọc")).toBeTruthy();
  await waitFor(() =>
    expect(list.getByRole("button", { name: "Đánh dấu đã đọc hết" }).hasAttribute("disabled")).toBe(
      false,
    ),
  );
  press("Đánh dấu đã đọc hết");
  expect(await screen.findByRole("button", { name: "Thông báo" })).toBeTruthy();
  expect(list.queryByText("Chưa đọc")).toBeNull();
  fireEvent.click(list.getByRole("link", { name: /Bài mới: Tuần 1/ }));
  expect(screen.queryByRole("region", { name: "Danh sách thông báo" })).toBeNull();
  await waitFor(() => expect(router.state.location.pathname).toBe("/lop"));
});

// ---- Giáo viên ----

const members = [
  { id: uid(41), displayName: "Khôi" },
  { id: uid(42), displayName: "Lan" },
];
const teacherItem = {
  id: uid(22),
  type: "text",
  refId: null,
  title: "Vòng lặp là gì?",
  prompt: "Vòng lặp là gì?",
  points: 5,
  used: true,
} as const;
const given: TeacherAssignment = {
  id: uid(72),
  title: "Tuần 1",
  status: "published",
  opensAt: null,
  dueAt: inHours(-1),
  itemCount: 1,
  points: 5,
  classroom,
  instructions: "",
  latePolicy: "accept",
  maxAttempts: null,
  scoringPolicy: "best",
  items: [teacherItem],
  members,
  cells: [
    { itemId: uid(22), userId: uid(41), state: "waiting", score: null, late: true, attempts: 1 },
    { itemId: uid(22), userId: uid(42), ...work },
  ],
};

const room = {
  ...classroom,
  description: "",
  subject: "informatics",
  grade: null,
  teacher: "Cô An",
  status: "active",
  memberCount: 2,
  joinCode: "AB23CD45",
  members,
  schedules: [],
  assignments: [given],
  exams: [],
  cells: [
    { assignmentId: uid(72), userId: uid(41), done: 1, waiting: 1, score: null, late: true },
    { assignmentId: uid(72), userId: uid(42), done: 0, waiting: 0, score: null, late: false },
  ],
};
const ROOM = `GET /teacher/classrooms/${uid(71)}`;

test("lớp của giáo viên: phần cần chú ý nêu bài chờ chấm và em chưa nộp", async () => {
  await open(`/soan/lop/${uid(71)}`, { "POST /auth/refresh": teacher, [ROOM]: () => ok(room) });
  expect(await screen.findByText("1 bài chờ chấm. Quá hạn mà chưa nộp đủ: Lan.")).toBeTruthy();
  const table = within(screen.getByRole("table"));
  expect(table.getByText("Chưa nộp")).toBeTruthy();
  expect(table.getByRole("link", { name: /Khôi, Tuần 1/ }).getAttribute("href")).toBe(
    `/soan/bai-giao/${uid(72)}?em=${uid(41)}`,
  );
  expect(screen.getByText("1/2 em")).toBeTruthy();
  fireEvent.click(screen.getByRole("checkbox", { name: "Chỉ em thiếu bài quá hạn (1)" }));
  expect(table.queryByText("Khôi")).toBeNull();
  expect(table.getByText("Lan")).toBeTruthy();
});

test("giao bài nhanh: chọn từ kho rồi giao; hỏng giữa chừng thì thử lại không tạo bài thứ hai", async () => {
  const base = `/teacher/assignments/${uid(75)}`;
  const LIBRARY = "GET /teacher/library?type=problem&q=";
  const CREATE = `POST /teacher/classrooms/${uid(71)}/assignments`;
  const fresh = { ...given, id: uid(75), status: "draft", title: "Tổng hai số" };
  let broken = true;
  await open(`/soan/lop/${uid(71)}`, {
    "POST /auth/refresh": teacher,
    [ROOM]: () => ok(room),
    [LIBRARY]: () => ok([{ id: uid(81), title: "Tổng hai số" }]),
    [CREATE]: () => ok(fresh),
    [`PUT ${base}`]: () => (broken ? fail(500, "INTERNAL_ERROR", "Máy chủ gặp lỗi") : ok(fresh)),
    [`POST ${base}/transition`]: () => ok({ ...fresh, status: "published" }),
  });
  fireEvent.click(await screen.findByRole("button", { name: "Giao bài mới" }));
  press("Giao cho 2 em");
  expect(screen.getByText("Chọn ít nhất một bài để giao.")).toBeTruthy();
  fireEvent.click(await screen.findByRole("button", { name: /^Thêm/ }));
  expect(screen.getByLabelText("Tên bài giao")).toHaveProperty("value", "Tổng hai số");
  press("Giao cho 2 em");
  expect(await screen.findByText("Máy chủ gặp lỗi")).toBeTruthy();
  broken = false;
  press("Giao cho 2 em");
  expect(await screen.findByText(/^Đã giao "Tổng hai số"/)).toBeTruthy();
  expect(sent(CREATE)).toHaveLength(1);
  expect(sent(`PUT ${base}`)[1]).toMatchObject({
    items: [{ type: "problem", refId: uid(81), points: 10 }],
    latePolicy: "accept",
  });
});

test("chấm tay: mở ô của em, điểm quá mức bị chặn, lưu xong bảng cập nhật", async () => {
  const detail = {
    itemId: uid(22),
    type: "text",
    title: "Vòng lặp là gì?",
    prompt: "Vòng lặp là gì?",
    points: 5,
    student: members[0],
    work: { state: "waiting", score: null, late: true, attempts: 1 },
    manualScore: null,
    feedback: "",
    entries: [
      {
        id: uid(75),
        submittedAt: inHours(0),
        late: true,
        score: null,
        total: 5,
        verdict: null,
        languageCode: null,
        content: "Là làm đi làm lại",
      },
    ],
  };
  let done = false;
  const graded = { state: "done", score: 4.5, late: true, attempts: 1 } as const;
  const path = `/teacher/assignment-items/${uid(22)}`;
  await open(`/soan/bai-giao/${uid(72)}`, {
    "POST /auth/refresh": teacher,
    [`GET /teacher/assignments/${uid(72)}`]: () =>
      ok(done ? { ...given, cells: [{ ...given.cells[0], ...graded }, given.cells[1]] } : given),
    [`GET ${path}/work/${uid(41)}`]: () => ok(detail),
    [`PUT ${path}/grades/${uid(41)}`]: () => {
      done = true;
      return ok({ ...detail, work: graded, manualScore: 4.5, feedback: "Rõ ràng." });
    },
  });
  fireEvent.click(await screen.findByRole("button", { name: /^Khôi/ }));
  expect(await screen.findByText("Là làm đi làm lại")).toBeTruthy();
  type("Điểm (trên 5)", "6");
  press("Lưu điểm");
  expect(screen.getByText("Từ 0 tới 5 điểm")).toBeTruthy();
  type("Điểm (trên 5)", "4,5");
  type("Lời phê", "Rõ ràng.");
  press("Lưu điểm");
  expect(await screen.findByText("Đã lưu")).toBeTruthy();
  expect(sent(`PUT ${path}/grades/${uid(41)}`)).toEqual([{ score: 4.5, feedback: "Rõ ràng." }]);
  expect(await screen.findByText("4,5/5, trễ")).toBeTruthy();
});

test("soạn bài giao: thêm mục từ kho và mục viết, lưu đúng dữ liệu", async () => {
  const draft = { ...given, status: "draft", dueAt: null, items: [], itemCount: 0, cells: [] };
  const path = `/teacher/assignments/${uid(72)}`;
  await open(`/soan/bai-giao/${uid(72)}`, {
    "POST /auth/refresh": teacher,
    [`GET ${path}`]: () => ok(draft),
    "GET /teacher/library?type=problem&q=": () => ok([{ id: uid(79), title: "Tổng hai số" }]),
    [`PUT ${path}`]: () => ok({ ...draft, items: [teacherItem], itemCount: 1 }),
  });
  await screen.findByRole("heading", { name: "Tuần 1" });
  expect(screen.getByRole("button", { name: "Giao cho lớp" })).toHaveProperty("disabled", true);
  press("Bài code");
  fireEvent.click(await screen.findByRole("button", { name: "Thêm Tổng hai số" }));
  press("Viết câu trả lời");
  // 23:59 giờ Việt Nam, dù máy chạy test ở múi giờ nào.
  type("Hạn nộp", "2027-01-05T23:59");
  press("Lưu bài");
  expect(screen.getByText("Ghi việc học sinh cần làm")).toBeTruthy();
  type("Học sinh cần làm gì", "Vòng lặp là gì?");
  press("Lưu bài");
  await screen.findByText("Đã lưu");
  expect(sent(`PUT ${path}`)).toEqual([
    expect.objectContaining({
      dueAt: "2027-01-05T16:59:00.000Z",
      items: [
        { type: "problem", refId: uid(79), prompt: "", points: 10 },
        { type: "text", refId: null, prompt: "Vòng lặp là gì?", points: 10 },
      ],
    }),
  ]);
});

test("soạn trắc nghiệm: câu thiếu đáp án tự mở ra với lỗi; đổi sang trả lời ngắn vẫn giữ đáp án", async () => {
  const quiz = {
    id: uid(79),
    title: "Vòng lặp",
    durationMinutes: null,
    reveal: "submit",
    subject: "informatics",
    grade: null,
    images: {},
    usedCount: 0,
    share: "private",
    own: true,
    author: "Cô An",
    questions: [],
  };
  const path = `/teacher/quizzes/${uid(79)}`;
  await open(`/soan/trac-nghiem/${uid(79)}`, {
    "POST /auth/refresh": teacher,
    [`GET ${path}`]: () => ok(quiz),
    [`PUT ${path}`]: () => ok({ ...quiz, questions: full }),
  });
  fireEvent.click(await screen.findByRole("button", { name: "Chọn một đáp án" }));
  type("Câu hỏi", "Vòng lặp nào có đếm?");
  type("Đáp án 1", "for");
  press("Lưu bài");
  expect(screen.getByText("Nhập đáp án")).toBeTruthy();
  type("Kiểu câu", "short");
  expect(screen.getByLabelText("Các cách viết được tính là đúng")).toHaveProperty("value", "for");
  press("Lưu bài");
  await screen.findByText("Đã lưu");
  expect(sent(`PUT ${path}`)).toEqual([
    expect.objectContaining({
      questions: [expect.objectContaining({ type: "short", accepted: ["for"], options: [] })],
    }),
  ]);
});

test("nhập đề có sẵn: dán vào, soát, bỏ câu không lấy, thêm vào cuối bộ rồi bỏ lại được", async () => {
  const path = `/teacher/quizzes/${uid(79)}`;
  const quiz = {
    id: uid(79),
    title: "Số học",
    durationMinutes: null,
    reveal: "submit",
    subject: "math",
    grade: 6,
    images: {},
    usedCount: 0,
    share: "private",
    own: true,
    author: "Cô An",
    questions: [],
  };
  await open(`/soan/trac-nghiem/${uid(79)}`, {
    "POST /auth/refresh": teacher,
    [`GET ${path}`]: () => ok(quiz),
    [`PUT ${path}`]: () => ok(quiz),
  });
  const start = async () => fireEvent.click(await screen.findByText("Nhập từ Word, Excel"));
  await start();
  const paste = "Hoặc dán đề vào đây";
  type(paste, "Không có câu nào");
  press("Tách câu hỏi");
  expect(screen.getByRole("alert").textContent).toContain("Không thấy câu hỏi nào");
  type(paste, "Câu 1. Một?\nA. x\nB. y\nĐáp án: B\nCâu 2. Hai?\nA. x\nB. y\nCâu 3. Ba?\nĐáp án: 3");
  press("Tách câu hỏi");
  expect(screen.getByText("Chưa có đáp án đúng")).toBeTruthy();
  fireEvent.click(screen.getByLabelText("1 câu cần xem lại"));
  fireEvent.click(screen.getByLabelText("Lấy câu 2"));
  press("Thêm 2 câu vào bài");
  await screen.findByText(/Vừa thêm 2 câu/);
  press("Lưu bài");
  await waitFor(() => expect(sent(`PUT ${path}`)).toHaveLength(1));
  expect(sent(`PUT ${path}`)).toEqual([
    expect.objectContaining({
      questions: [
        expect.objectContaining({ prompt: "Một?", type: "single" }),
        expect.objectContaining({ prompt: "Ba?", type: "short", accepted: ["3"] }),
      ],
    }),
  ]);
  await start();
  type(paste, "Câu 1. Thừa?\nĐáp án: 1");
  press("Tách câu hỏi");
  press("Thêm 1 câu vào bài");
  press("Bỏ các câu này");
  expect(screen.queryByText("Thừa?")).toBeNull();
});

const bonY: Attempt["questions"][number] = {
  id: Q[0],
  type: "statements",
  prompt: "Nói về mạng",
  code: "",
  options: ["a", "b", "c", "d"].map((id) => ({ id, text: `Nhận định ${id}` })),
  points: 1,
};

test("đảo đề: nói rõ câu nào giữ nguyên đáp án, lưu kèm bộ câu hỏi", async () => {
  const pick = (n: number, last: string) => ({
    ...(full[0] as (typeof full)[number]),
    id: uid(n),
    type: "single" as const,
    options: ["Một", "Hai", last].map((text, i) => ({ id: String(i), text, correct: i === 0 })),
    explanation: "",
  });
  const quiz = {
    id: uid(79),
    title: "Số học",
    durationMinutes: null,
    reveal: "submit",
    subject: "math",
    grade: 6,
    images: {},
    usedCount: 0,
    share: "private",
    own: true,
    author: "Cô An",
    questions: [pick(41, "Ba"), pick(42, "Tất cả đều đúng")],
  };
  const path = `/teacher/quizzes/${uid(79)}`;
  await open(`/soan/trac-nghiem/${uid(79)}`, {
    "POST /auth/refresh": teacher,
    [`GET ${path}`]: () => ok(quiz),
    [`PUT ${path}`]: () => ok({ ...quiz, shuffle: true }),
  });
  fireEvent.click(await screen.findByRole("tab", { name: /Cách làm/ }));
  fireEvent.click(screen.getByRole("radio", { name: "Đảo cho từng em" }));
  expect(screen.getByText(/Đáp án của câu 2 giữ nguyên/)).toBeTruthy();
  press("Lưu bài");
  await waitFor(() =>
    expect(calls.find((c) => c.route === `PUT ${path}`)?.body).toMatchObject({ shuffle: true }),
  );
});

test("soạn câu đúng/sai bốn ý: có sẵn bốn ý, chọn được nhiều ý đúng, lưu hỏng thì mở đúng phần", async () => {
  const path = `/teacher/quizzes/${uid(79)}`;
  const quiz = {
    id: uid(79),
    title: "Mạng",
    durationMinutes: null,
    reveal: "submit",
    subject: "informatics",
    grade: null,
    images: {},
    usedCount: 0,
    share: "private",
    own: true,
    author: "Cô An",
    questions: [],
  };
  await open(`/soan/trac-nghiem/${uid(79)}`, {
    "POST /auth/refresh": teacher,
    [`GET ${path}`]: () => ok(quiz),
    [`PUT ${path}`]: () => ok(quiz),
  });
  fireEvent.click(await screen.findByRole("button", { name: "Đúng/sai bốn ý" }));
  type("Câu hỏi", "Nói về mạng");
  for (const y of ["a", "b", "c", "d"]) type(`Ý ${y}`, `Nhận định ${y}`);
  for (const y of ["a", "c"]) {
    const row = screen.getByRole("radiogroup", { name: `Ý ${y} đúng hay sai` });
    fireEvent.click(within(row).getByLabelText("Đúng"));
  }
  fireEvent.click(screen.getByRole("tab", { name: /Cách làm/ }));
  type("Thời gian làm (phút)", "abc");
  fireEvent.click(screen.getByRole("tab", { name: /Câu hỏi/ }));
  press("Lưu bài");
  expect(screen.getByRole("tab", { name: /Cách làm/ }).getAttribute("aria-selected")).toBe("true");
  expect(sent(`PUT ${path}`)).toEqual([]);
  type("Thời gian làm (phút)", "15");
  press("Lưu bài");
  await screen.findByText("Đã lưu");
  const body = sent(`PUT ${path}`)[0] as { questions: (typeof full)[number][] };
  expect(body.questions[0]).toMatchObject({ type: "statements", accepted: [] });
  expect(body.questions[0]?.options.map((o) => o.correct)).toEqual([true, false, true, false]);
});

test("bản đồ kiến thức: chủ đề làm được thành thẻ, chủ đề chưa có bài gom xuống cuối", async () => {
  const topic = (name: string, strand: string, change = {}) => ({
    name,
    strand,
    count: 0,
    percent: 0,
    state: "new",
    practice: [],
    ...change,
  });
  const practice = [{ id: uid(79), title: "Ôn lớp 6", questions: 3 }];
  await open("/toan/ban-do?lop=6", {
    "POST /auth/refresh": student,
    "GET /me/mastery?subject=math&grade=6": () =>
      ok({
        grade: 6,
        grades: [6, 7],
        topics: [
          topic("Phân số", "number", { count: 3, percent: 25, state: "weak", practice }),
          topic("Số nguyên", "number"),
          topic("Hình phẳng", "geometry"),
        ],
      }),
  });
  expect(await screen.findByText("Em đã vững 0 trên 3 chủ đề")).toBeTruthy();
  const group = screen.getByRole("heading", { name: "Số và Đại số" }).closest("section");
  expect(within(group as HTMLElement).getAllByRole("listitem")).toHaveLength(1);
  expect(within(group as HTMLElement).getByText("25%")).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Hình học và Đo lường" })).toBeNull();
  expect(screen.getByText("Số nguyên; Hình phẳng.")).toBeTruthy();
});

test("soạn câu mới còn trống: phần xem trước không sập trang dù chưa gõ gì", async () => {
  const quiz = {
    id: uid(79),
    title: "Toán lớp 3",
    durationMinutes: null,
    reveal: "submit",
    subject: "math",
    grade: 3,
    images: {},
    usedCount: 0,
    share: "private",
    own: true,
    author: "Cô An",
    questions: [],
  };
  await open(`/soan/trac-nghiem/${uid(79)}`, {
    "POST /auth/refresh": teacher,
    [`GET /teacher/quizzes/${uid(79)}`]: () => ok(quiz),
  });
  const kinds = [
    "Chọn một đáp án",
    "Chọn nhiều đáp án",
    "Đúng hay sai",
    "Đúng/sai bốn ý",
    "Trả lời ngắn",
    "Tự luận",
    "Điền ô trống",
    "Nối cặp",
    "Xếp thứ tự",
    "Đặt tính rồi tính",
    "Vẽ trên mặt phẳng toạ độ",
  ];
  await screen.findByRole("button", { name: "Đặt tính rồi tính" });
  for (const name of kinds) {
    fireEvent.click(screen.getByRole("button", { name }));
    expect(screen.queryByText("Trang này đang trục trặc")).toBeNull();
  }
  expect(screen.getByRole("tab", { name: /Câu hỏi/ }).textContent).toContain("11");
});

test("làm câu bốn ý: chọn đủ bốn ý mới tính là làm xong; kết quả nói rõ đúng mấy ý", async () => {
  const all = { images: {}, questions: [bonY], problems: [] };
  await open(`/lam-bai/${ATTEMPT}`, {
    "POST /auth/refresh": student,
    [`GET /attempts/${ATTEMPT}`]: () => ok(attempt(all)),
    [SAVE]: () => ok({ savedAt: inHours(0) }),
    [`POST /attempts/${ATTEMPT}/submit`]: () =>
      ok(
        submitted({
          ...all,
          answers: { [Q[0]]: ["+a", "-b", "+c", "+d"] },
          result: {
            score: 0.5,
            total: 1,
            judging: false,
            waiting: 0,
            grades: {},
            xp: 4,
            questions: [
              {
                ...bonY,
                graph: undefined,
                options: bonY.options.map((o) => ({ ...o, correct: o.id === "a" || o.id === "c" })),
                accepted: [],
                explanation: "",
              },
            ],
          },
        }),
      ),
  });
  const right = await screen.findAllByRole("radio", { name: /Đúng/ });
  for (const input of right.slice(0, 3)) fireEvent.click(input);
  expect(screen.getByRole("link", { name: "Câu 1, chưa làm" })).toBeTruthy();
  fireEvent.click(right[3] as HTMLElement);
  expect(screen.getByRole("link", { name: "Câu 1, đã làm" })).toBeTruthy();
  await waitFor(
    () => expect(sent(SAVE)).toEqual([{ answers: { [Q[0]]: ["+a", "+b", "+c", "+d"] } }]),
    {
      timeout: 3000,
    },
  );
  press("Nộp bài");
  fireEvent.click(within(await screen.findByRole("dialog", { hidden: true })).getByText("Nộp bài"));
  expect(await screen.findByText(/Đúng 3 ý/)).toBeTruthy();
  expect(screen.getByRole("link", { name: /Câu 1, đúng một phần/ })).toBeTruthy();
  expect(screen.getByText("+4 XP")).toBeTruthy();
});

test("báo cáo lớp: nêu em cần giúp kèm lý do, chưa có điểm thì nói chưa có", async () => {
  const quiet = {
    id: uid(42),
    displayName: "Lan",
    assigned: 3,
    done: 1,
    missing: 2,
    late: 0,
    assignmentPercent: null,
    examPercent: null,
    examsMissed: 1,
    sessions: 0,
    attended: 0,
    absent: 0,
    lastWorkAt: null,
    help: ["missing", "quiet"],
  };
  await open(`/soan/lop/${uid(71)}?muc=bao-cao`, {
    "POST /auth/refresh": teacher,
    [`GET /teacher/classrooms/${uid(71)}`]: () =>
      ok({
        ...classroom,
        description: "",
        subject: "informatics",
        grade: null,
        teacher: "Cô An",
        status: "active",
        memberCount: 2,
        joinCode: "AB23CD45",
        members,
        schedules: [],
        assignments: [given],
        exams: [],
        cells: [],
      }),
    [`GET /teacher/classrooms/${uid(71)}/mastery`]: () =>
      ok({
        members: 2,
        topics: [
          {
            name: "Phân số",
            strand: "number",
            tried: 2,
            percent: 45,
            strong: 1,
            weak: [{ id: uid(5), name: "Lan", percent: 0 }],
          },
        ],
      }),
    [`GET /teacher/classrooms/${uid(71)}/report`]: () =>
      ok({
        classroom,
        createdAt: inHours(0),
        students: [
          {
            ...quiet,
            id: uid(41),
            displayName: "Khôi",
            missing: 0,
            assignmentPercent: 80,
            help: [],
          },
          quiet,
        ],
        assignments: [
          {
            id: uid(72),
            title: "Tuần 1",
            dueAt: null,
            expected: 2,
            done: 1,
            graded: 1,
            percent: 80,
          },
        ],
        exams: [],
      }),
  });
  expect(
    await screen.findByText("Thiếu 2 bài đã quá hạn. Chưa nộp bài nào trong lớp."),
  ).toBeTruthy();
  const row = within(screen.getByRole("region", { name: "Bảng từng em" })).getByRole("row", {
    name: /^Lan/,
  });
  expect(within(row).getAllByText("Chưa có")).toHaveLength(2);
  expect(screen.queryByRole("columnheader", { name: "Đi học" })).toBeNull();
  expect(screen.getByText("1 trên 2 em")).toBeTruthy();
});

test("bảng tải về: số là số, tên lạ vẫn là chữ chứ không thành công thức trong Excel", async () => {
  const file = sheetFile([["Tên"], ["=1+1", "A<b>&\u0007", -2, null, 0]]);
  const [sheet] = await readZip(await file.arrayBuffer(), (path) => path.endsWith("sheet1.xml"));
  const xml = new TextDecoder().decode(sheet?.bytes);
  expect(xml).not.toContain("<f>");
  expect(xml).toContain('t="inlineStr"><is><t xml:space="preserve">=1+1</t>');
  expect(xml).toContain(">A&lt;b&gt;&amp;</t>");
  expect(xml).toContain('<c r="C2" s="0"><v>-2</v></c><c r="E2" s="0"><v>0</v></c>');
});

test("AI soạn trắc nghiệm: nối vào bản nháp, chưa lưu gì, bỏ đi thì câu cũ còn nguyên", async () => {
  const quiz = {
    id: uid(79),
    title: "Vòng lặp",
    durationMinutes: null,
    reveal: "submit",
    subject: "informatics",
    grade: null,
    images: {},
    usedCount: 0,
    share: "private",
    own: true,
    author: "Cô An",
    updatedAt: inHours(0),
    questions: [full[0]],
  };
  const DRAFT = "POST /teacher/drafts";
  let broken = true;
  await open(`/soan/trac-nghiem/${uid(79)}?ai=1`, {
    "POST /auth/refresh": teacher,
    "GET /assistant": () => ok({ ready: true, dailyLimit: 20, remaining: 9 }),
    [`GET /teacher/quizzes/${uid(79)}`]: () => ok(quiz),
    [DRAFT]: () =>
      broken
        ? fail(502, "DRAFT_UNREADABLE", "AI trả lời chưa đúng dạng")
        : ok({ draft: { questions: [full[1]] }, remaining: 8 }),
  });
  fireEvent.click(await screen.findByRole("button", { name: "Soạn nháp" }));
  expect(screen.getByText("Tả thêm một chút, ít nhất 10 ký tự")).toBeTruthy();
  type("Muốn soạn gì", "Câu hỏi đọc code về for");
  press("Soạn nháp");
  expect(await screen.findByText("AI trả lời chưa đúng dạng")).toBeTruthy();
  expect(screen.queryByText("In ra gì?")).toBeNull();
  broken = false;
  press("Soạn nháp");
  expect(await screen.findByText(/Đã thêm 1 câu/)).toBeTruthy();
  expect(sent(DRAFT)[1]).toEqual({
    kind: "quiz",
    title: "Vòng lặp",
    brief: "Câu hỏi đọc code về for",
    level: "lower",
    count: 5,
    subject: "informatics",
  });
  expect(screen.getByText("Chưa lưu")).toBeTruthy();
  expect(screen.getAllByText("In ra gì?").length).toBeGreaterThan(0);
  expect(screen.getByText(/AI vừa soạn phần này/)).toBeTruthy();
  press("Bỏ bản AI soạn");
  expect(screen.queryByText("In ra gì?")).toBeNull();
  expect(screen.getAllByText("Vòng lặp nào có đếm?").length).toBeGreaterThan(0);
  expect(calls.some((c) => c.route.startsWith("PUT"))).toBe(false);
});

test("AI đang tắt: giáo viên biết phải nhờ ai", async () => {
  await open("/soan/trac-nghiem", {
    "POST /auth/refresh": teacher,
    "GET /teacher/quizzes": () => ok([]),
  });
  expect(await screen.findByRole("button", { name: "Tạo và soạn" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Tạo rồi soạn bằng AI" })).toBeNull();
});

test("so code: nêu cặp giống nhau, mở ra thấy hai bài với dòng giống được đánh dấu", async () => {
  const side = (n: number, student: string, sourceCode: string, lines: number[]) => ({
    submissionId: uid(n),
    student,
    submittedAt: inHours(-n),
    score: 100,
    sourceCode,
    lines,
  });
  const url = `/soan/bai-giao/${uid(72)}?muc=so-code`;
  const coded = {
    ...given,
    items: [teacherItem, { ...teacherItem, id: uid(23), type: "problem" }],
  };
  await open(url, {
    "POST /auth/refresh": teacher,
    [`GET /teacher/assignments/${uid(72)}`]: () => ok(coded),
    [`GET /teacher/assignments/${uid(72)}/similarity`]: () =>
      ok([
        {
          id: uid(91),
          title: "Tổng các chữ số",
          students: 5,
          skipped: 1,
          total: 1,
          pairs: [
            {
              languageCode: "cpp17",
              percent: 92,
              identical: false,
              sides: [
                side(81, "Lan", "// mở đầu\nint n;", [2]),
                side(80, "Khôi", "int so;\n// hết", [1]),
              ],
            },
          ],
        },
        { id: uid(92), title: "Đếm ước số", students: 3, skipped: 0, total: 0, pairs: [] },
      ]),
  });
  expect(await screen.findByText("Lan và Khôi")).toBeTruthy();
  expect(screen.getByText("Giống 92%")).toBeTruthy();
  expect(screen.getByText("Đã so bài của 3 em, không có cặp nào giống nhau nhiều.")).toBeTruthy();
  fireEvent.click(screen.getByRole("link", { name: "So hai bài: Lan và Khôi" }));
  const compare = within(await screen.findByRole("region", { name: "So bài của Lan và Khôi" }));
  const marked = compare
    .getAllByRole("listitem")
    .filter((li) => li.dataset.dong === "giong")
    .map((li) => li.textContent);
  expect(marked).toEqual(["2int n;", "1int so;"]);
  fireEvent.click(compare.getByRole("link", { name: "Về danh sách" }));
  expect(await screen.findByText("Tổng các chữ số")).toBeTruthy();
});

test("câu hay sai: câu sai nhiều đứng trước, chọn sẵn câu yếu, tạo bài ôn rồi mở bộ vừa tạo", async () => {
  const ask = (id: number, prompt: string) => ({
    id: uid(id),
    type: "single",
    prompt,
    code: "",
    options: [
      { id: "a", text: "Lặp ba lần", correct: true },
      { id: "b", text: "Lặp mãi", correct: false },
    ],
    accepted: [],
    points: 1,
    explanation: "",
  });
  const stat = { seen: 4, blank: 0, written: [] };
  const made = {
    id: uid(79),
    title: "Ôn lại: Tuần 1",
    subject: "informatics",
    grade: null,
    share: "private",
    own: true,
    author: "Cô An",
    durationMinutes: null,
    reveal: "submit",
    usedCount: 0,
    questions: [ask(91, "Câu dễ")],
    images: {},
  };
  let broken = true;
  const router = await open(`/soan/bai-giao/${uid(72)}?muc=cau-sai`, {
    "POST /auth/refresh": teacher,
    [`GET /teacher/assignments/${uid(72)}`]: () =>
      ok({ ...given, items: [{ ...teacherItem, type: "quiz" }] }),
    [`GET /teacher/assignments/${uid(72)}/questions`]: () =>
      ok({
        sets: [
          {
            id: uid(21),
            title: "Vòng lặp",
            taken: 4,
            members: 5,
            questions: [
              {
                ...stat,
                question: ask(91, "Câu dễ"),
                right: 4,
                percent: 100,
                picks: { a: 4 },
                missed: [],
              },
              {
                ...stat,
                question: ask(92, "Câu khó"),
                right: 1,
                percent: 25,
                picks: { a: 1, b: 3 },
                missed: ["Khôi", "Lan"],
              },
            ],
          },
        ],
        images: {},
      }),
    [`POST /teacher/assignments/${uid(72)}/review`]: () =>
      broken ? fail(500, "INTERNAL") : ok(made),
    [`GET /teacher/quizzes/${uid(79)}`]: () => ok(made),
  });
  const boxes = await screen.findAllByRole("checkbox");
  expect(boxes.map((b) => b.getAttribute("aria-label"))).toEqual([
    "Đưa câu 2 vào bài ôn",
    "Đưa câu 1 vào bài ôn",
  ]);
  expect(boxes.map((b) => (b as HTMLInputElement).checked)).toEqual([true, false]);
  expect(screen.getByText("4 trên 5 em đã nộp.", { exact: false })).toBeTruthy();
  expect(screen.getByText("3 em chọn")).toBeTruthy();
  expect(screen.getByText("Chưa đúng: Khôi, Lan.", { exact: false })).toBeTruthy();
  for (const box of boxes) fireEvent.click(box);
  press("Tạo bài ôn 1 câu");
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(sent(`POST /teacher/assignments/${uid(72)}/review`)).toEqual([
    { title: "Ôn lại: Tuần 1", questionIds: [uid(91)] },
  ]);
  expect(router.state.location.pathname).toBe(`/soan/bai-giao/${uid(72)}`);
  broken = false;
  press("Tạo bài ôn 1 câu");
  await waitFor(() => {
    expect(router.state.location.pathname).toBe(`/soan/trac-nghiem/${uid(79)}`);
  });
});

test("phiếu tháng: nhận xét tự lưu, lưu hỏng thì chữ còn nguyên, in cả lớp mỗi em một phiếu", async () => {
  const print = vi.fn();
  vi.stubGlobal("print", print);
  const slip = {
    id: uid(41),
    displayName: "Khôi",
    assignmentScore: 7.5,
    examScore: null,
    work: [
      {
        id: uid(72),
        kind: "assignment",
        title: "Tuần 1",
        at: "2026-12-10T10:00:00.000Z",
        dated: true,
        status: "late",
        score: 7.5,
      },
      {
        id: uid(73),
        kind: "assignment",
        title: "Đọc thêm",
        at: "2026-12-11T10:00:00.000Z",
        dated: false,
        status: "open",
        score: null,
      },
    ],
    attendance: { sessions: 3, present: 1, late: 1, excused: 1, absent: 0 },
    weak: { questions: ["Số thực"], code: ["loop"] },
    comment: "",
  };
  const url = `/teacher/classrooms/${uid(71)}/slips`;
  const month = toLocalTime(new Date().toISOString()).slice(0, 7);
  let broken = true;
  await open(`/soan/lop/${uid(71)}/phieu-thang`, {
    "POST /auth/refresh": teacher,
    [`GET ${url}?month=${month}`]: () =>
      ok({
        classroom: { ...classroom, teacher: "Cô An" },
        month,
        createdAt: "2026-12-31T10:00:00.000Z",
        students: [slip, { ...slip, id: uid(42), displayName: "Lan", comment: "Chăm chỉ." }],
      }),
    [`PUT ${url}/${uid(41)}`]: () => (broken ? fail(500, "INTERNAL") : ok({ comment: "Tốt." })),
  });
  expect(await screen.findByText("2 trên 3 buổi (trễ 1, nghỉ có phép 1)")).toBeTruthy();
  expect(screen.getByText("Số thực, Vòng lặp.")).toBeTruthy();
  expect(screen.getByRole("row", { name: "Tuần 1 10/12 Nộp trễ 7,5" })).toBeTruthy();
  expect(screen.getByRole("row", { name: "Đọc thêm Không hạn Chưa nộp" })).toBeTruthy();

  const box = screen.getByLabelText("Nhận xét cho Khôi");
  fireEvent.change(box, { target: { value: " Tốt. " } });
  fireEvent.blur(box);
  expect(await screen.findByText(/^Chưa lưu được nhận xét/)).toBeTruthy();
  expect(box).toHaveProperty("value", " Tốt. ");
  broken = false;
  press("Lưu lại");
  expect(await screen.findByText("Đã lưu nhận xét")).toBeTruthy();
  const saved = sent(`PUT ${url}/${uid(41)}`);
  expect(saved.at(-1)).toMatchObject({ comment: "Tốt." });

  press("In cả lớp");
  expect(print).toHaveBeenCalledOnce();
  const sheets = [...document.querySelectorAll(".tq-in-trang > section")];
  expect(sheets.map((x) => /Tốt\.|Chăm chỉ\./.exec(x.textContent)?.[0])).toEqual([
    "Tốt.",
    "Chăm chỉ.",
  ]);
  press("In phiếu này");
  expect(document.querySelectorAll(".tq-in-trang > section")).toHaveLength(1);
});

test("bài giao không có bài code thì không có mục so code", async () => {
  await open(`/soan/bai-giao/${uid(72)}`, {
    "POST /auth/refresh": teacher,
    [`GET /teacher/assignments/${uid(72)}`]: () => ok(given),
  });
  expect(await screen.findByRole("link", { name: "Theo dõi" })).toBeTruthy();
  expect(screen.queryByRole("link", { name: "So code" })).toBeNull();
});

test("nhân bản bài giao: chọn lớp khác, lớp đã cất không có trong danh sách", async () => {
  const to = { ...room, id: uid(88), name: "Tin 8B" };
  const [source] = room.assignments;
  const full = {
    ...source,
    classroom: { id: room.id, name: room.name },
    instructions: "",
    latePolicy: "accept",
    maxAttempts: null,
    scoringPolicy: "best",
    items: [],
    members: [],
    cells: [],
  };
  const copy = { ...full, id: uid(89), status: "draft", dueAt: null };
  await open(`/soan/lop/${room.id}?muc=bai-giao`, {
    "POST /auth/refresh": () => session("teacher"),
    [`GET /teacher/classrooms/${room.id}`]: () => ok(room),
    "GET /teacher/classrooms": () =>
      ok([room, to, { ...room, id: uid(87), name: "Lớp cũ", status: "archived" }]),
    [`GET /teacher/assignments/${source?.id}`]: () => ok(full),
    [`POST /teacher/assignments/${source?.id}/copy`]: () => ok(copy),
    [`GET /teacher/assignments/${uid(89)}`]: () => ok(copy),
  });
  fireEvent.click(await screen.findByRole("button", { name: `Nhân bản: ${source?.title}` }));
  const pick = await screen.findByLabelText<HTMLSelectElement>("Chép sang lớp");
  expect([...pick.options].map((o) => o.text)).toEqual([`${room.name} (lớp này)`, "Tin 8B"]);
  expect(pick.value).toBe(to.id);
  press("Nhân bản");
  expect(await screen.findByText(/^Đây là bản sao, học sinh chưa thấy/)).toBeTruthy();
  expect(calls.find((c) => c.route.endsWith("/copy"))?.body).toEqual({ classroomId: to.id });
});

// ---- Các kiểu câu của môn Toán ----

const mathQ = (n: number, change: Partial<Question>): Question => ({
  id: uid(40 + n),
  type: "short",
  prompt: "Câu hỏi",
  code: "",
  options: [],
  accepted: [],
  points: 1,
  explanation: "",
  ...change,
});
const page = {
  id: uid(48),
  name: "trang-1.jpg",
  size: 2048,
  url: "https://tep.test/trang-1.jpg",
};
const math = [
  mathQ(1, { check: "value", prompt: "Tính", accepted: ["1/2"] }),
  mathQ(2, { type: "fill", prompt: "3 + [?] = 10, số [?]", accepted: ["7", "lẻ"] }),
  mathQ(3, { type: "column", prompt: "Đặt tính", column: { a: "25", op: "+", b: "17" } }),
  mathQ(4, {
    type: "match",
    prompt: "Nối",
    options: [
      { id: "a", text: "1 + 1", correct: true, pair: { id: "p", text: "hai" } },
      { id: "b", text: "1 + 2", correct: true, pair: { id: "q", text: "ba" } },
    ],
  }),
  mathQ(5, {
    type: "order",
    prompt: "Xếp từ bé tới lớn",
    options: ["m", "k"].map((id, i) => ({ id, text: `số ${i + 1}`, correct: true })),
  }),
  mathQ(6, {
    type: "graph",
    prompt: "Vẽ",
    graph: {
      x: [-3, 3],
      y: [-3, 3],
      step: 1,
      task: "points",
      curves: ["x"],
      marks: [],
      targets: [{ x: 1, y: 0 }],
    },
  }),
  mathQ(7, {
    type: "essay",
    prompt: "Giải bài toán",
    rubric: [{ id: "y", text: "Đúng", points: 1 }],
  }),
];
const mathRoom = (change: Partial<Attempt> = {}) =>
  attempt({ questions: math.map(publicQuestion), problems: [], kind: "quiz", ...change });

test("làm câu Toán: mỗi kiểu gửi đúng dạng câu trả lời", async () => {
  await open(`/lam-bai/${ATTEMPT}`, {
    "POST /auth/refresh": student,
    [`GET /attempts/${ATTEMPT}`]: () => ok(mathRoom({ grade: 3 })),
    [SAVE]: () => ok({ savedAt: inHours(0) }),
    "POST /uploads?purpose=essay&name=trang-1.pdf": () => ok({ ...page, name: "trang-1.pdf" }),
  });
  const short = await screen.findByRole("textbox", { name: "Câu trả lời" });
  fireEvent.focus(short);
  type("Câu trả lời", "2/4");
  expect(screen.getByRole("button", { name: "Phân số" })).toBeTruthy();
  type("Ô trống 1", "7");
  type("Ô trống 2", "lẻ");
  type("Kết quả", "4a2");
  // Ý đầu còn trống được chọn sẵn, nên bấm bên phải là nối.
  press("hai");
  press("ba");
  press("Đưa số 1 lên");
  press("Thêm điểm");
  fireEvent.keyDown(screen.getByRole("button", { name: /Điểm 1/ }), { key: "ArrowRight" });
  const files = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (!files) throw new Error("Thiếu ô chọn ảnh");
  type("Bài làm", "Gọi x là");
  fireEvent.change(files, { target: { files: [new File(["x"], "trang-1.pdf")] } });
  expect(await screen.findByRole("link", { name: /trang-1.pdf/ })).toBeTruthy();
  expect(screen.getByText("Đã làm 7 trên 7 câu")).toBeTruthy();
  await waitFor(
    () =>
      expect(
        Object.assign({}, ...sent(SAVE).map((b) => (b as { answers: object }).answers)),
      ).toEqual({
        [uid(41)]: ["2/4"],
        [uid(42)]: ["7", "lẻ"],
        [uid(43)]: ["42"],
        [uid(44)]: ["a=p", "b=q"],
        [uid(45)]: ["m", "k"],
        [uid(46)]: ["1;0"],
        [uid(47)]: ["Gọi x là", page.id],
      }),
    { timeout: 3000 },
  );
});

test("tự luyện: gợi ý mở từng cái, câu tự luận không nhận ảnh", async () => {
  await open(`/lam-bai/${ATTEMPT}`, {
    "POST /auth/refresh": student,
    [`GET /attempts/${ATTEMPT}`]: () =>
      ok(
        mathRoom({ kind: "practice", subject: "math", hints: { [uid(41)]: ["Rút gọn", "Chia"] } }),
      ),
  });
  await screen.findByRole("button", { name: "Xem gợi ý" });
  expect(screen.queryByText("Rút gọn")).toBeNull();
  press("Xem gợi ý");
  expect(screen.getByText("Rút gọn")).toBeTruthy();
  expect(screen.queryByText("Chia")).toBeNull();
  press("Gợi ý tiếp (còn 1)");
  expect(screen.getByText("Chia")).toBeTruthy();
  expect(document.querySelector('input[type="file"]')).toBeNull();
});

test("giáo viên chấm tự luận từng ý, quá điểm thì báo, lưu xong hiện điểm", async () => {
  const essay = math[6] as Question;
  const paper = (waiting: number, grades: Record<string, unknown>): object => ({
    ...submitted({
      kind: "quiz",
      questions: [publicQuestion(essay)],
      problems: [],
      answers: { [essay.id]: ["Gọi x là", page.id] },
      files: { [page.id]: page },
    }),
    result: { score: 0.5, total: 1, judging: false, waiting, grades, xp: 0, questions: [essay] },
    submissions: [],
    nextId: waiting ? uid(99) : null,
  });
  const PUT = `PUT /teacher/attempts/${ATTEMPT}/grades`;
  await open(`/soan/luot/${ATTEMPT}`, {
    "POST /auth/refresh": teacher,
    [`GET /teacher/attempts/${ATTEMPT}`]: () => ok(paper(1, {})),
    [PUT]: () => ok(paper(0, { [essay.id]: { marks: { y: 0.5 }, comment: "Tốt" } })),
  });
  expect(await screen.findByRole("link", { name: "Bài kế tiếp chưa chấm" })).toBeTruthy();
  expect(screen.getByRole("img", { name: "Bài làm, trang 1" })).toBeTruthy();
  type("Điểm: Đúng", "2");
  press("Lưu điểm");
  expect(screen.getByText("Từ 0 tới 1")).toBeTruthy();
  expect(sent(PUT)).toEqual([]);
  type("Điểm: Đúng", "0,5");
  type("Lời nhận xét", "Tốt");
  press("Lưu điểm");
  expect(await screen.findByText("Đã lưu. 0,5 trên 1 điểm")).toBeTruthy();
  expect(sent(PUT)).toEqual([{ questionId: essay.id, marks: { y: 0.5 }, comment: "Tốt" }]);
});
