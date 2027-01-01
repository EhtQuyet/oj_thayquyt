import { levelOf, petHomeResponseSchema, stageOf } from "@thayquyt/contracts";
import { awardXp, schema } from "@thayquyt/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test } from "vitest";
import { petHome } from "./pets/home.ts";
import { startTestApi, type TestApi } from "./testing.ts";

let api: TestApi;
let token: string;
let userId: string;
beforeAll(async () => {
  api = await startTestApi();
  const { body } = await api.call("POST /auth/register", {
    body: {
      email: "thu-cung@example.test",
      password: "mat-khau-thu-1",
      displayName: "Em Nuôi",
      educationLevel: "thcs",
    },
  });
  token = body.data.accessToken;
  userId = body.data.user.id;
});
afterAll(() => api.stop());

const send = (route: string, body?: unknown) => api.call(route, { token, body });
async function home(route = "GET /me/pets", body?: unknown) {
  const reply = await send(route, body);
  expect([route, reply.status < 300 ? null : reply.body]).toEqual([route, null]);
  return petHomeResponseSchema.parse(reply.body).data;
}
const code = async (route: string, body: unknown) => (await send(route, body)).body.error?.code;
let gifts = 0;
const giveCoins = (amount: number) =>
  api.db.insert(schema.coinTransactions).values({
    userId,
    sourceType: "level",
    amount,
    reason: "Thử",
    idempotencyKey: `thu:${++gifts}`,
  });

test("cấp và tuổi tính từ XP và điểm lớn", () => {
  expect([0, 49, 50, 149, 150, 300].map((xp) => levelOf(xp).level)).toEqual([1, 1, 2, 2, 3, 4]);
  expect(levelOf(60)).toEqual({ level: 2, from: 50, to: 150 });
  expect([0, 19, 20, 100, 300].map(stageOf)).toEqual([0, 0, 1, 2, 3]);
});

test("trứng đầu được tặng, làm nhiệm vụ thì nở, rồi mới cho ăn được", async () => {
  expect((await api.call("GET /me/pets")).status).toBe(401);
  expect(await home()).toMatchObject({ coins: 0, pets: [], asleep: false });
  let now = await home("POST /me/pets", { species: "cat", name: "Mướp" });
  expect(now.pets).toMatchObject([{ species: "cat", name: "Mướp", growth: 0, active: true }]);
  expect(await code("POST /me/pets", { species: "cat", name: "Hai" })).toBe("PET_OWNED");
  expect(await code("POST /me/pets", { species: "fox", name: "Cáo" })).toBe("COINS_SHORT");
  expect(await code("POST /me/pets/food", { food: "tangerine" })).toBe("PET_EGG");

  expect(await code("POST /me/pets/tasks", { task: "study" })).toBe("TASK_UNDONE");
  const award = { userId, source: "lesson" as const, sourceId: crypto.randomUUID(), points: 5 };
  await awardXp(api.db, { ...award, reason: "Bài một" });
  now = await home("POST /me/pets/tasks", { task: "study" });
  expect(now).toMatchObject({ coins: 10, pets: [{ growth: 10 }] });
  // Nhận lại thì không có thêm.
  expect(await home("POST /me/pets/tasks", { task: "study" })).toEqual(now);

  await api.db.update(schema.pets).set({ growth: 20 }).where(eq(schema.pets.userId, userId));
  expect(await home("POST /me/pets/food", { food: "tangerine" })).toMatchObject({
    coins: 5,
    pets: [{ growth: 25 }],
  });
  expect(await code("POST /me/pets/food", { food: "milk" })).toBe("COINS_SHORT");
});

test("mua cùng lúc không tiêu quá số xu, lớn hết cỡ thì thôi ăn", async () => {
  const two = await Promise.all(
    [1, 2].map(() => send("POST /me/pets/food", { food: "tangerine" })),
  );
  expect(two.map((r) => r.status).sort()).toEqual([200, 409]);
  expect((await home()).coins).toBe(0);
  await giveCoins(500);
  await api.db.update(schema.pets).set({ growth: 290 }).where(eq(schema.pets.userId, userId));
  expect((await home("POST /me/pets/food", { food: "basket" })).pets[0]?.growth).toBe(300);
  expect(await code("POST /me/pets/food", { food: "basket" })).toBe("PET_GROWN");
});

test("đồ trong nhà: mua một lần, mỗi chỗ một món", async () => {
  const before = (await home()).coins;
  await home("POST /me/pets/items", { item: "tree" });
  await home("POST /me/pets/items", { item: "tree" });
  let now = await home("POST /me/pets/items", { item: "blossom" });
  expect(now.coins).toBe(before - 120);
  const placed = () => now.items.filter((i) => i.placed).map((i) => i.item);
  expect(placed()).toEqual(["blossom"]);
  now = await home("PUT /me/pets/items/tree", { placed: true });
  expect(placed()).toEqual(["tree"]);
  now = await home("PUT /me/pets/items/tree", { placed: false });
  expect(placed()).toEqual([]);
  // Chưa mua thì không bày được.
  now = await home("PUT /me/pets/items/lab", { placed: true });
  expect(now.items.map((i) => i.item)).not.toContain("lab");
});

test("nhiều bạn: đổi tên, đổi bạn đi cùng; nghỉ lâu thì ngủ", async () => {
  let now = await home("POST /me/pets", { species: "dragon", name: "Rồng" });
  const dragon = now.pets[1];
  expect(now.pets.map((p) => p.active)).toEqual([true, false]);
  now = await home(`PUT /me/pets/${dragon?.id}`, { name: "Lửa", active: true });
  expect(now.pets.map((p) => [p.name, p.active])).toEqual([
    ["Mướp", false],
    ["Lửa", true],
  ]);
  const stranger = await send(`PUT /me/pets/${crypto.randomUUID()}`, { name: "A", active: true });
  expect(stranger.status).toBe(404);
  expect((await petHome(api.db, userId, new Date(Date.now() + 5 * 86_400_000))).asleep).toBe(true);
  const mine = JSON.stringify((await send("GET /me/data")).body.data);
  expect(mine).toContain("Lửa");
});
