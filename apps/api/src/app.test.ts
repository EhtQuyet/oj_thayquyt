import { apiErrorSchema, educationLevelsResponseSchema } from "@thayquyt/contracts";
import { afterAll, beforeAll, expect, test } from "vitest";
import { loadConfig } from "./config.ts";
import { toLogError } from "./errors.ts";
import { startTestApi, TEST_ENV, type TestApi } from "./testing.ts";

let api: TestApi;
let base: string;
beforeAll(async () => {
  api = await startTestApi();
  base = api.base;
});
afterAll(() => api.stop());

test("trả cấp học đúng thứ tự và đúng hợp đồng", async () => {
  const res = await fetch(`${base}/api/v1/catalog/education-levels`);
  expect(res.status).toBe(200);
  const { data } = educationLevelsResponseSchema.parse(await res.json());
  expect(data.map((l) => l.code)).toEqual(["tieu-hoc", "thcs", "thpt"]);
});

test.each([
  "/api/v1/khong-co",
  "/khong-co",
  "/api/v1/catalog/educationLevels",
  "/api/v1/$node/list",
])("%s trả 404 theo khung lỗi chung", async (path) => {
  const res = await fetch(base + path);
  expect(res.status).toBe(404);
  expect(apiErrorSchema.parse(await res.json()).error.code).toBe("NOT_FOUND");
});

test("ready báo 503 khi Redis hỏng và không lộ chi tiết", async () => {
  expect((await fetch(`${base}/api/v1/health/ready`)).status).toBe(200);
  api.ping.mockRejectedValueOnce(new Error("redis://bi-mat"));
  const res = await fetch(`${base}/api/v1/health/ready`);
  expect(res.status).toBe(503);
  expect(await res.text()).not.toContain("bi-mat");
});

test("số đo chỉ mở bằng token theo dõi, và Redis hỏng thì vẫn đọc được phần còn lại", async () => {
  const read = (token?: string) =>
    fetch(`${base}/api/v1/metrics`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  expect((await read()).status).toBe(401);
  expect((await read("sai")).status).toBe(401);
  await fetch(`${base}/api/v1/khong-co`);

  const res = await read(TEST_ENV.METRICS_TOKEN);
  expect(res.headers.get("content-type")).toContain("text/plain");
  const text = await res.text();
  expect(text).toMatch(/^thayquyt_http_requests_total\{status="4xx"\} [1-9]/m);
  expect(text).toMatch(/^thayquyt_http_request_duration_seconds_bucket\{le="\+Inf"\} [1-9]/m);
  expect(text).toContain('thayquyt_dependency_up{name="redis"} 1');
  expect(text).toContain("thayquyt_judge_up 1");
  expect(text).toContain("thayquyt_submissions_waiting 0");
  expect(text).toContain("thayquyt_mail_failed 0");

  api.judge.broken = true;
  api.ping.mockRejectedValueOnce(new Error("redis://bi-mat"));
  const partial = await (await read(TEST_ENV.METRICS_TOKEN)).text();
  api.judge.broken = false;
  expect(partial).toContain('thayquyt_dependency_up{name="redis"} 0');
  expect(partial).not.toContain("thayquyt_judge_up");
  expect(partial).toContain("thayquyt_submissions_waiting 0");
});

test("chưa đặt token theo dõi thì không ai đọc được số đo", async () => {
  const closed = await startTestApi({ METRICS_TOKEN: "" }, api.db);
  const headers = { Authorization: `Bearer ${TEST_ENV.METRICS_TOKEN}` };
  expect((await fetch(`${closed.base}/api/v1/metrics`, { headers })).status).toBe(401);
  await closed.stop();
});

test("lỗi giao diện được ghi lại, bỏ email và dữ liệu trích trong ngoặc kép", async () => {
  api.errors.length = 0;
  const body = {
    name: "TypeError",
    message: 'Hỏng "bài làm của em" hs@example.test',
    stack: "at Trang (index.js:1:2)",
    path: "/luyen-tap/dem-uoc",
  };
  expect((await api.call("POST /client-errors", { body })).status).toBe(200);
  expect(api.errors).toHaveLength(1);
  const [logged] = api.errors;
  expect(logged?.message).toContain("/luyen-tap/dem-uoc");
  expect(JSON.stringify(toLogError(logged?.error))).not.toMatch(/bài làm|hs@example/);
  // Phần sau dấu # có thể là token đặt lại mật khẩu.
  const leaky = { ...body, path: "/dat-lai-mat-khau#token=abc" };
  expect((await api.call("POST /client-errors", { body: leaky })).status).toBe(422);
});

test("không mở CORS cho origin lạ", async () => {
  const res = await fetch(`${base}/api/v1/health/live`, {
    headers: { Origin: "https://la.example" },
  });
  expect(res.headers.get("access-control-allow-origin")).not.toBe("https://la.example");
});

test("log lỗi database không chứa tham số truy vấn hay giá trị cột", () => {
  const cause = Object.assign(new Error("duplicate key"), {
    code: "23505",
    detail: "Key (email)=(hs@example.test) already exists.",
  });
  const error = new Error("Failed query\nparams: hs@example.test", { cause });
  expect(toLogError(error)).toMatchObject({ message: "duplicate key", code: "23505" });
  expect(JSON.stringify(toLogError(error))).not.toContain("hs@example.test");
});

test("cấu hình thiếu thì dừng và chỉ nêu tên biến", () => {
  expect(() => loadConfig({ ...TEST_ENV, WEB_ORIGIN: "sai", REDIS_URL: undefined })).toThrow(
    /: WEB_ORIGIN, REDIS_URL\./,
  );
});

test("production từ chối khoá ký mẫu và mặc định đóng đăng ký", () => {
  const env = { ...TEST_ENV, REGISTRATION_ENABLED: undefined };
  expect(loadConfig(env).REGISTRATION_ENABLED).toBe(false);
  const sample = "chi-dung-tren-may-phat-trien-khong-dung-that";
  expect(() => loadConfig({ ...env, NODE_ENV: "production", AUTH_TOKEN_SECRET: sample })).toThrow(
    /AUTH_TOKEN_SECRET/,
  );
});
