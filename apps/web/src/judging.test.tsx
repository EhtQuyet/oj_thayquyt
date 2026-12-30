import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { b, flag, project, say, when } from "@thayquyt/scratch/testing";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Engine } from "./pages/practice/code-area/engine.ts";
import { writeZip } from "./lib/zip.ts";
import { calls, fail, ok, open, press, session, type, uid } from "./testing.tsx";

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

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const problem = {
  id: uid(40),
  slug: "tong",
  title: "Tổng hai số",
  difficulty: "basic",
  languages: ["python3"],
  timeLimitMs: 1500,
  memoryLimitMb: 256,
  allowCustomRun: true,
  checker: { mode: "exact", digits: 6 },
  hasSolution: false,
  statement: {
    story: "Tính a + b.",
    inputFormat: "",
    outputFormat: "",
    constraints: "",
    samples: [{ input: "1 2\n", output: "3\n", note: "" }],
  },
  scoring: [{ name: "Số nhỏ", points: 100 }],
};
const queued = {
  id: uid(50),
  problem: { slug: "tong", title: "Tổng hai số" },
  languageCode: "python3",
  status: "QUEUED",
  verdict: null,
  score: null,
  executionTimeMs: null,
  memoryKb: null,
  submittedAt: "2026-12-23T01:00:00.000Z",
  sourceCode: "print(3)",
  compileOutput: null,
  hidden: false,
  groups: [{ name: "Số nhỏ", points: 100, earned: 0, verdict: null }],
  tests: [[{ verdict: null, executionTimeMs: null, memoryKb: null }]],
};
const wrong = {
  ...queued,
  status: "FINAL",
  verdict: "WRONG_ANSWER",
  score: 0,
  executionTimeMs: 12,
  memoryKb: 2048,
  groups: [{ name: "Số nhỏ", points: 100, earned: 0, verdict: "WRONG_ANSWER" }],
};
const SUBMIT = `POST /problems/${problem.id}/submissions`;
const RUN = `POST /problems/${problem.id}/runs`;
const signedIn = {
  "GET /problems/tong": () => ok(problem),
  "POST /auth/refresh": () => session("student"),
};
const bodies = (route: string) =>
  calls.filter((c) => c.route === route).map((c) => c.body as Record<string, string>);
async function write(value: string) {
  fireEvent.change(await screen.findByLabelText("Code Python"), { target: { value } });
}

test("nộp bài: gửi code đang viết, chờ rồi hiện kết quả và điểm từng phần", async () => {
  let asked = 0;
  await open("/tin-hoc/luyen-tap/tong", {
    ...signedIn,
    [SUBMIT]: () => ok(queued),
    [`GET /submissions/${queued.id}`]: () => ok(asked++ === 0 ? queued : wrong),
  });
  await write("print(3)");
  press("Nộp bài");
  expect(await screen.findByText("Đang chờ chấm")).toBeDefined();
  expect(bodies(SUBMIT)).toMatchObject([{ languageCode: "python3", sourceCode: "print(3)" }]);
  expect(bodies(SUBMIT)[0]).not.toHaveProperty("stdin");
  expect((await screen.findAllByText("Chưa khớp đáp án", {}, { timeout: 4000 })).length).toBe(2);
  expect(screen.getByText("0 trên 100 điểm")).toBeDefined();
});

test("giải đúng thì chỉ bài kế tiếp", async () => {
  const accepted = {
    ...wrong,
    verdict: "ACCEPTED",
    score: 100,
    groups: [{ name: "Số nhỏ", points: 100, earned: 100, verdict: "ACCEPTED" }],
  };
  await open("/tin-hoc/luyen-tap/tong", {
    ...signedIn,
    [SUBMIT]: () => ok(accepted),
    "GET /me/problems/next?after=tong": () =>
      ok({
        slug: "hieu",
        title: "Hiệu hai số",
        difficulty: "basic",
        languages: ["python3"],
        topic: "basics",
        why: "same",
      }),
  });
  await write("print(3)");
  press("Nộp bài");
  expect(await screen.findByText(/Cùng chủ đề nhập xuất/)).toBeDefined();
  expect(screen.getByRole("link", { name: "Làm bài này" }).getAttribute("href")).toBe(
    "/tin-hoc/luyen-tap/hieu",
  );
});

test("rớt mạng lúc nộp: bấm lại dùng cùng mã nên không thành hai bài", async () => {
  let tries = 0;
  await open("/tin-hoc/luyen-tap/tong", {
    ...signedIn,
    [SUBMIT]: () => {
      if (tries++ === 0) throw new TypeError("mất mạng");
      return ok(wrong);
    },
  });
  await write("print(3)");
  press("Nộp bài");
  expect(await screen.findByText(/Kiểm tra mạng/)).toBeDefined();
  press("Nộp bài");
  await screen.findAllByText("Chưa khớp đáp án");
  press("Nộp bài");
  await waitFor(() => expect(bodies(SUBMIT)).toHaveLength(3));
  const [first, again, next] = bodies(SUBMIT).map((b) => b.clientRequestId);
  expect(again).toBe(first);
  expect(next).not.toBe(first);
});

test("chạy thử: điền sẵn ví dụ đầu, hiện thứ in ra, không hiện như kết quả chấm", async () => {
  const result = {
    outcome: "COMPLETED",
    stdout: "42",
    stderr: "",
    compileOutput: "",
    stdoutTruncated: false,
    stderrTruncated: false,
    executionTimeMs: 9,
    memoryKb: 1024,
  };
  await open("/tin-hoc/luyen-tap/tong", {
    ...signedIn,
    [RUN]: () => ok({ runId: uid(60), status: "FINAL", result }),
  });
  await write("print(42)");
  press("Chạy thử");
  expect((await screen.findByLabelText("In ra")).textContent).toBe("42");
  expect(bodies(RUN)[0]).toMatchObject({ stdin: "1 2\n", sourceCode: "print(42)" });
  expect(screen.queryByText("Đúng hết rồi")).toBeNull();
  await write("print(43)");
  type("Dữ liệu vào", "5 6");
  press("Chạy");
  await waitFor(() => expect(bodies(RUN)).toHaveLength(2));
  expect(bodies(RUN)[1]).toMatchObject({ stdin: "5 6", sourceCode: "print(43)" });
});

test("máy chấm nghỉ: khoá chạy thử, vẫn nộp được và nói rõ bài đã được giữ", async () => {
  await open("/tin-hoc/luyen-tap/tong", {
    ...signedIn,
    "GET /judge/status": () => ok({ online: false }),
    [SUBMIT]: () => ok(queued),
    [`GET /submissions/${queued.id}`]: () => ok(queued),
  });
  await screen.findByText(/Máy chấm đang nghỉ. Em vẫn nộp được/);
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Chạy thử" }).disabled).toBe(true);
  await write("print(3)");
  press("Nộp bài");
  expect(await screen.findByText(/Đã nhận · Chờ máy chấm/)).toBeDefined();
  expect(screen.getByText(/Em không cần nộp lại/)).toBeDefined();
  expect(screen.getByRole("link", { name: "Theo dõi trong Bài nộp" }).getAttribute("href")).toBe(
    "/tin-hoc/bai-nop",
  );
});

test("lỗi từ API hiện nguyên câu đã soạn", async () => {
  await open("/tin-hoc/luyen-tap/tong", {
    ...signedIn,
    [SUBMIT]: () => fail(429, "RATE_LIMITED", "Bạn thao tác hơi nhanh"),
  });
  await write("print(3)");
  press("Nộp bài");
  expect(await screen.findByText("Bạn thao tác hơi nhanh")).toBeDefined();
});

test("khách được mời đăng nhập và mang nháp theo, không đè nháp đã có", async () => {
  await open("/tin-hoc/luyen-tap/tong", { "GET /problems/tong": signedIn["GET /problems/tong"] });
  await write("print('khách')");
  expect(screen.queryByRole("button", { name: "Nộp bài" })).toBeNull();
  const links = screen.getAllByRole("link", { name: "Đăng nhập" });
  fireEvent.click(links.at(-1) as HTMLElement);
  await screen.findByRole("heading", { level: 1, name: "Đăng nhập" });
  cleanup();
  await open("/tin-hoc/luyen-tap/tong", signedIn);
  const area = await screen.findByLabelText<HTMLTextAreaElement>("Code Python");
  expect(area.value).toBe("print('khách')");
  expect(Object.keys(localStorage).some((k) => k.startsWith("nhap:khach"))).toBe(false);
});

test("lịch sử nộp liệt kê bằng chữ, mở ra thấy code; bài lạ thì nói rõ", async () => {
  const row = { ...wrong, source: "practice", classroom: null };
  const router = await open("/tin-hoc/bai-nop?problem=tong", {
    ...signedIn,
    "GET /submissions?problem=tong": () =>
      ok(
        [
          {
            ...row,
            mine: true,
            canView: true,
            problemOpen: true,
            student: { id: uid(18), name: "Bình" },
          },
          {
            ...row,
            id: uid(17),
            mine: false,
            canView: false,
            problemOpen: true,
            student: { id: null, name: null },
          },
        ],
        { meta: { page: 1, pageSize: 20, total: 2 } },
      ),
    [`GET /submissions/${queued.id}`]: () => ok(wrong),
    "GET /submissions/la": () => fail(404, "NOT_FOUND"),
  });
  expect(await screen.findByText("2 bài nộp")).toBeDefined();
  // Bài của bạn khác: thấy kết quả, không có tên thật và không có đường vào xem code.
  expect(screen.getByText("Bạn ẩn danh")).toBeDefined();
  expect(screen.getAllByRole("link", { name: "Xem code: Tổng hai số" })).toHaveLength(1);
  fireEvent.click(screen.getByRole("link", { name: "Tổng hai số" }));
  expect((await screen.findByLabelText("Code đã nộp")).textContent).toContain("print(3)");
  await router.navigate("/tin-hoc/bai-nop/la");
  expect(await screen.findByText("Không mở được bài nộp này")).toBeDefined();
});

test("giáo viên xem bài nộp: mở sẵn test trượt, bấm test khác thì đổi dữ liệu", async () => {
  const text = (value: string) => ({ text: value, cut: false });
  const outcome = (verdict: string | null) => ({ verdict, executionTimeMs: 5, memoryKb: 900 });
  await open(`/tin-hoc/bai-nop/${wrong.id}`, {
    "POST /auth/refresh": () => session("teacher"),
    [`GET /teacher/submissions/${wrong.id}`]: () =>
      ok({
        ...wrong,
        tests: [[outcome("ACCEPTED"), outcome("WRONG_ANSWER"), outcome(null)]],
        student: { id: uid(19), displayName: "Trần Nam" },
        source: "assignment",
        classroom: "Lớp 8A",
        cases: [
          [
            { input: text("1 2"), output: text("3") },
            { input: text("7 8"), output: text("15") },
            { input: text("0 0"), output: text("0") },
          ],
        ],
      }),
  });
  expect(await screen.findByText("1 trên 3 test đạt.")).toBeDefined();
  expect(screen.getByText("7 8")).toBeDefined();
  expect(screen.getByRole("button", { name: "Test 3: chưa chạy" })).toBeDefined();
  press("Test 1: đạt");
  expect(await screen.findByText("1 2")).toBeDefined();
  expect(screen.queryByText("7 8")).toBeNull();
});

test("bài Scratch: chọn tệp .sb3, soát lại khối lệnh rồi nộp đúng phần khối lệnh", async () => {
  await open("/tin-hoc/luyen-tap/tong", {
    ...signedIn,
    "GET /problems/tong": () => ok({ ...problem, languages: ["scratch3"] }),
    [SUBMIT]: () => ok({ ...wrong, languageCode: "scratch3" }),
  });
  const input = await screen.findByLabelText("Chọn tệp .sb3");
  const button = () => screen.getByRole<HTMLButtonElement>("button", { name: "Nộp bài" });
  expect(button().disabled).toBe(true);
  const pick = (name: string, blob: Blob) =>
    fireEvent.change(input, { target: { files: [new File([blob], name)] } });
  const sb3 = (text: string) =>
    writeZip([
      { path: "hinh.svg", text: "<svg/>" },
      { path: "project.json", text },
    ]);

  pick("bai.docx", new Blob(["x"]));
  expect((await screen.findByRole("alert")).textContent).toContain(".sb3");
  pick("bai.sb3", new Blob(["không phải zip"]));
  expect(await screen.findByText(/không phải dự án Scratch 3/)).toBeDefined();
  pick("bai.sb3", sb3(project([flag(when(b("sensing_mousedown"), [say("1")]))])));
  expect(await screen.findByText(/chuột được nhấn/)).toBeDefined();
  expect(button().disabled).toBe(true);

  pick("tổng.sb3", sb3(project([flag(say("xin chào"))])));
  expect(await screen.findByText("tổng.sb3")).toBeDefined();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(document.querySelector(".tq-o-scratch")?.textContent).toContain('nói "xin chào"');
  press("Nộp bài");
  expect((await screen.findAllByText("Chưa khớp đáp án")).length).toBeGreaterThan(0);
  const [sent] = bodies(SUBMIT);
  expect(sent?.languageCode).toBe("scratch3");
  expect(sent?.sourceCode).toContain("xin chào");
  expect(sent?.sourceCode).not.toContain("costumes");
});
