import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Engine } from "./pages/practice/code-area/engine.ts";
import { calls, fail, ok, open, press, session, type, uid } from "./testing.tsx";

// Monaco cần trình duyệt thật. Ở đây chỉ kiểm phần của mình: nháp, ngôn ngữ, nút.
vi.mock("./pages/practice/code-area/monaco.ts", () => {
  const mountMonaco: Engine = ({ host, value, label, onChange }) => {
    const area = document.createElement("textarea");
    area.setAttribute("aria-label", label);
    area.value = value;
    area.addEventListener("change", () => onChange(area.value));
    host.append(area);
    return () => area.remove();
  };
  return { mountMonaco };
});

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const summary = {
  slug: "tong",
  title: "Tổng hai số",
  difficulty: "basic",
  languages: ["cpp17", "python3"],
};
const statement = {
  story: "Tính a + b.",
  inputFormat: "Hai số a và b.",
  outputFormat: "Tổng của chúng.",
  constraints: "",
  samples: [{ input: "1 2\n", output: "3\n", note: "" }],
};
const limits = {
  timeLimitMs: 1500,
  memoryLimitMb: 256,
  allowCustomRun: true,
  checker: { mode: "exact", digits: 6 },
};
const none = { text: "", cpp17: "", python3: "" };
const detail = {
  ...summary,
  ...limits,
  id: uid(40),
  statement,
  hasSolution: false,
  scoring: [{ name: "Số nhỏ", points: 100 }],
};
const draft = {
  ...summary,
  topics: ["branch"],
  ...limits,
  id: uid(40),
  statement,
  solution: none,
  status: "draft",
  author: "Cô An",
  liveVersion: null,
  updatedAt: "2026-12-23T00:00:00.000Z",
  groups: [{ name: "Số nhỏ", points: 100, tests: [{ input: "1 1", output: "2" }] }],
  reviewNote: null,
  actions: ["submit", "archive"],
  editable: true,
};
const code = (label: string) => screen.findByLabelText<HTMLTextAreaElement>(label);

const meta = { page: 1, pageSize: 20, total: 1 };
const item = { ...summary, topics: ["branch"], triers: 4, solvers: 3 };
const topicCounts = {
  "GET /catalog/problem-topics": () =>
    ok([
      { topic: "branch", total: 1 },
      { topic: "loop", total: 3 },
    ]),
};

test("danh sách luyện tập lọc được và nói rõ khi không có bài khớp", async () => {
  const router = await open("/tin-hoc/luyen-tap", {
    ...topicCounts,
    "GET /problems?": () => ok([item], { meta }),
    "GET /problems?difficulty=advanced": () => ok([], { meta: { ...meta, total: 0 } }),
  });
  const link = await screen.findByRole("link", { name: "Tổng hai số" });
  expect(link.getAttribute("href")).toBe("/tin-hoc/luyen-tap/tong");
  expect(screen.getByText("75%")).toBeDefined();
  expect(screen.getByText("3/4 bạn")).toBeDefined();
  fireEvent.click(screen.getByRole("link", { name: "Nâng cao" }));
  expect(await screen.findByRole("link", { name: "Bỏ hết bộ lọc" })).toBeDefined();
  expect(router.state.location.search).toBe("?difficulty=advanced");
});

test("lộ trình: thấy đã giải bao nhiêu, bấm chủ đề thì lọc, tìm tiếp vẫn giữ chủ đề", async () => {
  const router = await open("/tin-hoc/luyen-tap", {
    ...topicCounts,
    "POST /auth/refresh": () => session("student"),
    "GET /problems?": () => ok([item], { meta }),
    "GET /problems?topic=loop": () => ok([item], { meta }),
    "GET /problems?topic=loop&q=tong": () => ok([item], { meta }),
    "GET /me/problems": () => ok([{ slug: "tong", solved: true, best: 100, topics: ["branch"] }]),
    "GET /me/problems/next": () =>
      ok({ ...summary, slug: "lap", title: "Đếm tới n", topic: "loop", why: "next" }),
  });
  expect(await screen.findByText(/Sang chủ đề vòng lặp/)).toBeDefined();
  expect(screen.getByRole("link", { name: "Làm bài này" }).getAttribute("href")).toBe(
    "/tin-hoc/luyen-tap/lap",
  );
  await waitFor(() =>
    expect(screen.getAllByText("Đã giải 1 trên 1 bài").length).toBeGreaterThan(0),
  );
  fireEvent.click(screen.getAllByRole("link", { name: /^Vòng lặp/ })[0] as HTMLElement);
  expect(await screen.findByRole("heading", { name: /^Vòng lặp/ })).toBeDefined();
  type("Tên bài", "tong");
  press("Tìm");
  await waitFor(() => expect(router.state.location.search).toBe("?topic=loop&q=tong"));
});

test("lộ trình thu gọn được và lần sau vẫn thu", async () => {
  const replies = { ...topicCounts, "GET /problems?": () => ok([item], { meta }) };
  await open("/tin-hoc/luyen-tap", replies);
  const fold = await screen.findByRole("button", { name: /^Lộ trình/ });
  expect(fold.getAttribute("aria-expanded")).toBe("true");
  fireEvent.click(fold);
  expect(fold.getAttribute("aria-expanded")).toBe("false");
  cleanup();
  await open("/tin-hoc/luyen-tap", replies);
  const again = await screen.findByRole("button", { name: /^Lộ trình/ });
  expect(again.getAttribute("aria-expanded")).toBe("false");
  localStorage.removeItem("tq-lo-trinh");
});

test("code được giữ riêng cho từng ngôn ngữ và từng người trên cùng một máy", async () => {
  const problem = { "GET /problems/tong": () => ok(detail) };
  const write = (area: HTMLElement, value: string) => fireEvent.change(area, { target: { value } });

  await open("/tin-hoc/luyen-tap/tong", problem);
  expect((await code("Code C++")).value).toContain("int main()");
  write(await code("Code C++"), "// của khách");
  fireEvent.click(screen.getByLabelText("main.py"));
  expect((await code("Code Python")).value).toBe("");
  write(await code("Code Python"), "print(3)");
  fireEvent.click(screen.getByLabelText("main.cpp"));
  expect((await code("Code C++")).value).toBe("// của khách");
  cleanup();

  await open("/tin-hoc/luyen-tap/tong", {
    ...problem,
    "POST /auth/refresh": () => session("student"),
  });
  expect((await code("Code C++")).value).toContain("int main()");
});

test("viết lại từ đầu phải hỏi trước khi xoá code", async () => {
  await open("/tin-hoc/luyen-tap/tong", { "GET /problems/tong": () => ok(detail) });
  fireEvent.change(await code("Code C++"), { target: { value: "// dở" } });
  press("Viết lại từ đầu");
  expect((await code("Code C++")).value).toBe("// dở");
  fireEvent.click(await screen.findByRole("button", { name: "Xoá code" }));
  await waitFor(async () => expect((await code("Code C++")).value).toContain("int main()"));
});

test("soạn bài: ô sai được chỉ ra trước khi gửi, lưu xong mới gửi duyệt được", async () => {
  const path = `/teacher/problems/${draft.id}`;
  let saved: unknown;
  await open(`/soan/bai-tap/${draft.id}`, {
    "POST /auth/refresh": () => session("teacher"),
    [`GET ${path}`]: () => ok(draft),
    [`PUT ${path}`]: (body) => {
      saved = body;
      return ok({ ...draft, ...(body as object) });
    },
    [`POST ${path}/transition`]: () => fail(409, "INVALID_TRANSITION", "Bài vừa đổi trạng thái"),
  });
  await screen.findByRole("heading", { level: 1, name: "Tổng hai số" });
  const send = screen.getByRole<HTMLButtonElement>("button", { name: "Gửi duyệt" });

  type("Điểm", "nhiều");
  expect(send.disabled).toBe(true);
  press("Lưu bài");
  expect(await screen.findByText("Nhập số điểm")).toBeDefined();
  expect(calls.some((c) => c.route.startsWith("PUT"))).toBe(false);

  type("Điểm", "60");
  press("Lưu bài");
  expect(await screen.findByText("Tổng điểm đang là 60, cần đúng 100.")).toBeDefined();
  expect(saved).toMatchObject({ groups: [{ points: 60, tests: [{ input: "1 1" }] }] });
  expect(send.disabled).toBe(false);
  fireEvent.click(send);
  expect(await screen.findByText("Bài vừa đổi trạng thái")).toBeDefined();
});

test("người ra đề chọn cách so và viết lời giải; phần xem trước nói đúng điều học sinh sẽ đọc", async () => {
  const path = `/teacher/problems/${draft.id}`;
  let saved: unknown;
  await open(`/soan/bai-tap/${draft.id}`, {
    "POST /auth/refresh": () => session("teacher"),
    [`GET ${path}`]: () => ok(draft),
    [`PUT ${path}`]: (body) => {
      saved = body;
      return ok({ ...draft, ...(body as object) });
    },
  });
  fireEvent.click(await screen.findByLabelText("Số thực có sai số"));
  fireEvent.click(screen.getByLabelText("Vòng lặp"));
  fireEvent.click(screen.getByLabelText("Mảng"));
  expect(screen.getByLabelText<HTMLInputElement>("Đồ thị").disabled).toBe(true);
  type("Được lệch tối đa", "2");
  expect(screen.getByText(/lệch không quá 0,01 so với đáp án/)).toBeDefined();
  type("Cách làm", "Cộng hai số.");
  type("Code mẫu Python 3, tệp main.py", "print(1)");
  press("Lưu bài");
  await vi.waitFor(() => expect(saved).toBeDefined());
  expect(saved).toMatchObject({
    topics: ["branch", "loop", "array"],
    checker: { mode: "real", digits: 2 },
    solution: { text: "Cộng hai số.", cpp17: "", python3: "print(1)" },
  });
});

test("lời giải: chưa tới lúc thì nói rõ, giải xong bấm lại thì hiện", async () => {
  let ready = false;
  const routes = {
    "POST /auth/refresh": () => session("student"),
    "GET /problems/tong": () => ok({ ...detail, hasSolution: true }),
    "GET /problems/tong/solution": () =>
      ok(ready ? { text: "Cộng lại.", cpp17: "int main() {}", python3: "print(1)" } : null),
  };
  await open("/tin-hoc/luyen-tap/tong", routes);
  fireEvent.click(await screen.findByRole("button", { name: "Xem lời giải" }));
  expect(await screen.findByText(/Chưa tới lúc xem/)).toBeDefined();
  ready = true;
  press("Xem lời giải");
  expect(await screen.findByText("Cộng lại.")).toBeDefined();
  const names = screen.getAllByRole("radio", { name: "main.py" });
  fireEvent.click(names.find((r) => (r as HTMLInputElement).name === "code-mau") as HTMLElement);
  expect(screen.getByText("print", { selector: ".tq-ham" })).toBeDefined();
});

const VIDEO = { title: "Phép cộng", link: "https://youtu.be/dQw4w9WgXcQ?t=125" };
const withVideo = { ...detail, statement: { ...detail.statement, videos: [VIDEO] } };

test("video ôn lại: bấm mới nạp trình phát, mở đúng mốc giờ", async () => {
  await open("/tin-hoc/luyen-tap/tong", {
    "POST /auth/refresh": () => session("student"),
    "GET /problems/tong": () => ok(withVideo),
  });
  const button = await screen.findByRole("button", { name: "Phép cộng từ 2:05" });
  expect(document.querySelector("iframe")).toBeNull();
  fireEvent.click(button);
  expect(screen.getByTitle("Phép cộng").getAttribute("src")).toBe(
    "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?start=125",
  );
});

test("đang thi thì không có video ôn lại", async () => {
  await open(`/tin-hoc/luyen-tap/tong?thu=${uid(70)}`, {
    "POST /auth/refresh": () => session("student"),
    "GET /problems/tong": () => ok(withVideo),
  });
  await screen.findByRole("heading", { name: detail.title });
  expect(screen.queryByText("Video ôn lại")).toBeNull();
});

test("gắn video khi soạn: liên kết sai thì mở đúng phần để sửa", async () => {
  const path = `/teacher/problems/${draft.id}`;
  let saved: unknown;
  await open(`/soan/bai-tap/${draft.id}`, {
    "POST /auth/refresh": () => session("teacher"),
    [`GET ${path}`]: () => ok(draft),
    [`PUT ${path}`]: (body) => {
      saved = body;
      return ok({ ...draft, ...(body as object) });
    },
  });
  fireEvent.click(await screen.findByRole("tab", { name: /^Video/ }));
  press("Thêm video");
  type("Tên video", "Vòng lặp for");
  type("Liên kết YouTube", "https://vimeo.com/1");
  press("Lưu bài");
  expect(await screen.findByText("Dán liên kết của một video YouTube")).toBeDefined();
  expect(screen.getByRole("tab", { name: /^Video/ }).getAttribute("aria-selected")).toBe("true");
  type("Liên kết YouTube", "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1m5s");
  type("Video chữa bài", "https://youtu.be/aaaaaaaaaaa");
  press("Lưu bài");
  await vi.waitFor(() => expect(saved).toBeDefined());
  expect(saved).toMatchObject({
    statement: { videos: [{ title: "Vòng lặp for", link: "https://youtu.be/dQw4w9WgXcQ?t=65" }] },
    solution: { video: "https://youtu.be/aaaaaaaaaaa" },
  });
});
