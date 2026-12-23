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
const limits = { timeLimitMs: 1500, memoryLimitMb: 256, allowCustomRun: true };
const detail = {
  ...summary,
  ...limits,
  id: uid(40),
  statement,
  scoring: [{ name: "Số nhỏ", points: 100 }],
};
const draft = {
  ...summary,
  ...limits,
  id: uid(40),
  statement,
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

test("danh sách luyện tập lọc được và nói rõ khi không có bài khớp", async () => {
  const meta = { page: 1, pageSize: 20, total: 1 };
  const router = await open("/luyen-tap", {
    "GET /problems?": () => ok([summary], { meta }),
    "GET /problems?difficulty=advanced": () => ok([], { meta: { ...meta, total: 0 } }),
  });
  const link = await screen.findByRole("link", { name: "Tổng hai số" });
  expect(link.getAttribute("href")).toBe("/luyen-tap/tong");
  type("Độ khó", "advanced");
  press("Tìm");
  expect(await screen.findByRole("link", { name: "Bỏ hết bộ lọc" })).toBeDefined();
  expect(router.state.location.search).toBe("?difficulty=advanced");
});

test("code được giữ riêng cho từng ngôn ngữ và từng người trên cùng một máy", async () => {
  const problem = { "GET /problems/tong": () => ok(detail) };
  const write = (area: HTMLElement, value: string) => fireEvent.change(area, { target: { value } });

  await open("/luyen-tap/tong", problem);
  expect((await code("Code C++")).value).toContain("int main()");
  write(await code("Code C++"), "// của khách");
  fireEvent.click(screen.getByLabelText("main.py"));
  expect((await code("Code Python")).value).toBe("");
  write(await code("Code Python"), "print(3)");
  fireEvent.click(screen.getByLabelText("main.cpp"));
  expect((await code("Code C++")).value).toBe("// của khách");
  cleanup();

  await open("/luyen-tap/tong", { ...problem, "POST /auth/refresh": () => session("student") });
  expect((await code("Code C++")).value).toContain("int main()");
});

test("chưa có máy chấm thì không nộp được và trang nói rõ vì sao", async () => {
  await open("/luyen-tap/tong", { "GET /problems/tong": () => ok(detail) });
  const submit = await screen.findByRole<HTMLButtonElement>("button", { name: "Nộp bài" });
  expect(submit.disabled).toBe(true);
  expect(screen.getByText(/Máy chấm chưa mở/)).toBeDefined();
  expect(screen.getByText("1,5 giây")).toBeDefined();
});

test("viết lại từ đầu phải hỏi trước khi xoá code", async () => {
  await open("/luyen-tap/tong", { "GET /problems/tong": () => ok(detail) });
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
