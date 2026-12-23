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
