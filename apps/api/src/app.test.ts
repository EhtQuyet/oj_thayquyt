import type { AddressInfo } from "node:net";
import { apiErrorSchema, educationLevelsResponseSchema } from "@thayquyt/contracts";
import { seed } from "@thayquyt/db/seed";
import { createTestDatabase } from "@thayquyt/db/testing";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { createApp } from "./app.ts";
import { loadConfig } from "./config.ts";
import { toLogError } from "./errors.ts";

const ping = vi.fn(async () => "PONG");
let base: string;
let stop: () => Promise<void>;

beforeAll(async () => {
  const { db, close } = await createTestDatabase();
  await seed(db);
  const config = loadConfig({
    NODE_ENV: "test",
    API_PORT: "0",
    WEB_ORIGIN: "http://localhost:5173",
    DATABASE_URL: "khong-dung",
    REDIS_URL: "khong-dung",
  });
  const app = createApp({ config, db, redis: { ping } });
  await app.start();
  const gateway = app.getLocalService("gateway") as unknown as {
    server: { address(): AddressInfo };
  };
  base = `http://127.0.0.1:${gateway.server.address().port}`;
  stop = async () => {
    await app.stop();
    await close();
  };
});
afterAll(() => stop());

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
  ping.mockRejectedValueOnce(new Error("redis://bi-mat"));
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
  expect(() => loadConfig({ DATABASE_URL: "postgres://bi-mat", WEB_ORIGIN: "sai" })).toThrow(
    /WEB_ORIGIN, REDIS_URL/,
  );
});
