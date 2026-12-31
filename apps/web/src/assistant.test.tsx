import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { recent, Reply } from "./assistant.tsx";
import { calls, fail, ok, open, press, session, type } from "./testing.tsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const ready = { ready: true, dailyLimit: 20, remaining: 20 };
const settings = {
  enabled: false,
  model: "hang/nho",
  dailyLimit: 20,
  totalDailyLimit: 500,
  instructions: "",
  key: { state: "missing", lastFour: null },
  usage: {
    today: { people: 0, questions: 0, tokens: 0, costUsd: 0 },
    month: { people: 0, questions: 0, tokens: 0, costUsd: 0 },
  },
};
const bodies = (route: string) => calls.filter((c) => c.route === route).map((c) => c.body);

test("hỏi bot: gửi câu hỏi, hiện trả lời, lỗi thì trả câu hỏi về ô nhập", async () => {
  let broken = false;
  await open("/khong-co-trang-nay", {
    "POST /auth/refresh": () => session("student"),
    "GET /assistant": () => ok(ready),
    "POST /assistant/messages": () =>
      broken
        ? fail(429, "ASSISTANT_LIMIT", "Mai hỏi tiếp nhé.")
        : ok({ reply: "Dùng `for` nhé", remaining: 19 }),
  });
  fireEvent.click(await screen.findByRole("button", { name: "Hỏi bot" }));
  type("Câu hỏi", "Lặp thế nào?");
  press("Gửi");
  expect((await screen.findByText("for")).tagName).toBe("CODE");
  expect(screen.getByText("Còn 19 câu hôm nay")).toBeTruthy();

  broken = true;
  type("Câu hỏi", "Câu thứ hai");
  press("Gửi");
  expect((await screen.findByRole("alert")).textContent).toBe("Mai hỏi tiếp nhé.");
  expect(screen.getByLabelText<HTMLTextAreaElement>("Câu hỏi").value).toBe("Câu thứ hai");
  expect(bodies("POST /assistant/messages")[1]).toEqual({
    messages: [
      { role: "user", content: "Lặp thế nào?" },
      { role: "assistant", content: "Dùng `for` nhé" },
      { role: "user", content: "Câu thứ hai" },
    ],
  });
});

test("bot chưa bật thì không có nút hỏi", async () => {
  await open("/khong-co-trang-nay", { "POST /auth/refresh": () => session("student") });
  await waitFor(() => expect(bodies("GET /assistant")).toHaveLength(1));
  expect(screen.queryByRole("button", { name: "Hỏi bot" })).toBeNull();
});

test("tin gửi kèm bị giới hạn và luôn mở đầu bằng câu hỏi", () => {
  const long = Array.from({ length: 31 }, (_, i) => ({
    role: i % 2 === 0 ? ("user" as const) : ("assistant" as const),
    content: String(i),
  }));
  const sent = recent(long);
  expect(sent.length).toBeLessThanOrEqual(12);
  expect(sent[0]?.role).toBe("user");
  expect(sent.at(-1)?.content).toBe("30");
});

test("câu trả lời: có code, danh sách, và không bao giờ thành HTML", () => {
  const { container } = render(
    <Reply
      text={"Thử **thế này**:\n- một\n- hai\n\n```cpp\nint a;\n```\n<img src=x onerror=alert(1)>"}
    />,
  );
  expect(container.querySelectorAll("ul li")).toHaveLength(2);
  expect(container.querySelector("strong")?.textContent).toBe("thế này");
  expect(container.querySelector("ol code")?.textContent).toBe("int a;");
  expect(container.querySelector('img[src="x"], [onerror]')).toBeNull();
  expect(container.textContent).toContain("<img src=x");
});

test("cấu hình bot: lưu khoá xong thì ô khoá trống, không hiện lại khoá", async () => {
  const key = "khoa-gia-chi-dung-trong-test-1234";
  await open("/quan-tri/bot", {
    "POST /auth/refresh": () => session("admin"),
    "GET /admin/assistant": () => ok(settings),
    "GET /admin/assistant/models": () =>
      ok([{ id: "hang/nho", name: "Nhỏ", inputPrice: 0.1, outputPrice: 0.5 }]),
    "PUT /admin/assistant": () =>
      ok({ ...settings, enabled: true, key: { state: "ok", lastFour: "1234" } }),
  });
  expect(await screen.findByText(/Một triệu token câu hỏi 0,1 đô la/)).toBeTruthy();
  fireEvent.click(screen.getByRole("checkbox"));
  type("Khoá API của OpenRouter", key);
  press("Lưu cấu hình");
  expect(await screen.findByText("Đang bật cho mọi người")).toBeTruthy();
  expect(bodies("PUT /admin/assistant")).toEqual([
    {
      enabled: true,
      model: "hang/nho",
      dailyLimit: 20,
      totalDailyLimit: 500,
      instructions: "",
      apiKey: key,
    },
  ]);
  const field = screen.getByLabelText<HTMLInputElement>("Khoá API của OpenRouter");
  expect(field.value).toBe("");
  expect(field.placeholder).toContain("1234");
});

test("kéo quả quýt đi chỗ khác: nhớ chỗ, không mở khung; bấm thì vẫn mở", async () => {
  localStorage.removeItem("tq-cho-bo");
  const handlers = {
    "POST /auth/refresh": () => session("student"),
    "GET /assistant": () => ok(ready),
  };
  await open("/khong-co-trang-nay", handlers);
  const quyt = await screen.findByRole("button", { name: "Hỏi bot" });
  vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(1000);
  vi.spyOn(document.documentElement, "clientHeight", "get").mockReturnValue(800);
  const at = (clientX: number, clientY: number) => ({ clientX, clientY, button: 0, pointerId: 1 });
  fireEvent.pointerDown(quyt, at(20, 20));
  fireEvent.pointerMove(quyt, at(120, 90));
  fireEvent.pointerUp(quyt, at(120, 90));
  fireEvent.click(quyt);
  expect(quyt.getAttribute("aria-expanded")).toBe("false");
  expect(quyt.hasAttribute("data-doi")).toBe(true);
  const saved = localStorage.getItem("tq-cho-bo");
  expect(saved).not.toBeNull();

  // Run tay vài điểm ảnh vẫn là bấm.
  fireEvent.pointerDown(quyt, at(20, 20));
  fireEvent.pointerMove(quyt, at(22, 21));
  fireEvent.pointerUp(quyt, at(22, 21));
  fireEvent.click(quyt);
  expect(quyt.getAttribute("aria-expanded")).toBe("true");
  expect(localStorage.getItem("tq-cho-bo")).toBe(saved);

  fireEvent.keyDown(quyt, { key: "ArrowRight" });
  expect(localStorage.getItem("tq-cho-bo")).not.toBe(saved);
  localStorage.removeItem("tq-cho-bo");
});
