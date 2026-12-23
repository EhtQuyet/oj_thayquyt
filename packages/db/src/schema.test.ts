import { afterAll, beforeAll, expect, test } from "vitest";
import type { Database } from "./client.ts";
import { educationLevels, roles, users } from "./schema.ts";
import { seed } from "./seed.ts";
import { createTestDatabase } from "./testing.ts";

let db: Database;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDatabase());
});
afterAll(() => close());

test("seed chạy hai lần không tạo bản trùng", async () => {
  await seed(db);
  await seed(db);
  expect(await db.$count(educationLevels)).toBe(3);
  expect(await db.$count(roles)).toBe(6);
});

test("email là duy nhất, không phân biệt hoa thường", async () => {
  const user = { passwordHash: "x", displayName: "Thử" };
  await db.insert(users).values({ ...user, email: "hs@example.test" });
  await expect(db.insert(users).values({ ...user, email: "HS@Example.test" })).rejects.toThrow();
});

test("trạng thái tài khoản lạ bị từ chối", async () => {
  await expect(
    db.insert(users).values({
      email: "khac@example.test",
      passwordHash: "x",
      displayName: "Thử",
      status: "la_lung",
    }),
  ).rejects.toThrow();
});
