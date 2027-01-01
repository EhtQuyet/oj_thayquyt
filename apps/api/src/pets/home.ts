import { randomUUID } from "node:crypto";
import {
  DAILY_TASKS,
  type DailyTask,
  dailyTaskSchema,
  EGG_PRICE,
  PET_FOODS,
  PET_GROWN,
  PET_ITEMS,
  PET_STAGES,
  type PetFood,
  type PetHome,
  type PetItem,
  petItemSchema,
  type PetSpecies,
  petSpeciesSchema,
  TASK_GROWTH,
} from "@thayquyt/contracts";
import { type Database, dayOf, dayStart, schema, TASK_SOURCES } from "@thayquyt/db";
import { and, asc, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { conflict, notFound } from "../classes/shared.ts";
import { firstTry, stateSchema } from "../journey/runs.ts";
import { coinsOf, holdUser, spend } from "./coins.ts";

const { coinTransactions, gameRounds, journeyRuns, petItems, pets, xpTransactions } = schema;
/** Nghỉ quá ngần này ngày thì bạn ấy ngủ. */
const AWAKE_DAYS = 3;
const taskKey = (userId: string, day: string, task: DailyTask) => `task:${userId}:${day}:${task}`;

/** Hôm nay em làm được bao nhiêu của từng nhiệm vụ. */
async function doneToday(db: Database, userId: string, now: Date) {
  const since = dayStart(dayOf(now));
  const [runs, lessons, rounds] = await Promise.all([
    db
      .select({ stateJson: journeyRuns.stateJson })
      .from(journeyRuns)
      .where(and(eq(journeyRuns.userId, userId), gte(journeyRuns.finishedAt, since))),
    db.$count(
      xpTransactions,
      and(
        eq(xpTransactions.userId, userId),
        inArray(xpTransactions.sourceType, [...TASK_SOURCES]),
        gte(xpTransactions.createdAt, since),
      ),
    ),
    db.$count(gameRounds, and(eq(gameRounds.userId, userId), gte(gameRounds.finishedAt, since))),
  ]);
  const real = runs.map((r) => stateSchema.parse(r.stateJson)).filter((s) => s.real);
  return {
    level: real.length,
    clean: real.reduce((sum, state) => sum + firstTry(state), 0),
    study: lessons + rounds,
  } satisfies Record<DailyTask, number>;
}

export async function petHome(db: Database, userId: string, now = new Date()): Promise<PetHome> {
  const day = dayOf(now);
  const [coins, list, items, done, claimed, [lastCoin], [lastXp]] = await Promise.all([
    coinsOf(db, userId),
    db.select().from(pets).where(eq(pets.userId, userId)).orderBy(asc(pets.createdAt)),
    db.select().from(petItems).where(eq(petItems.userId, userId)),
    doneToday(db, userId, now),
    db
      .select({ key: coinTransactions.idempotencyKey })
      .from(coinTransactions)
      .where(
        and(eq(coinTransactions.userId, userId), gte(coinTransactions.createdAt, dayStart(day))),
      ),
    db
      .select({ at: coinTransactions.createdAt })
      .from(coinTransactions)
      .where(eq(coinTransactions.userId, userId))
      .orderBy(desc(coinTransactions.createdAt))
      .limit(1),
    db
      .select({ at: xpTransactions.createdAt })
      .from(xpTransactions)
      .where(eq(xpTransactions.userId, userId))
      .orderBy(desc(xpTransactions.createdAt))
      .limit(1),
  ]);
  const keys = new Set(claimed.map((c) => c.key));
  const active = Math.max(
    ...[lastCoin?.at, lastXp?.at, ...list.map((p) => p.createdAt)].map((d) => d?.getTime() ?? 0),
  );
  return {
    coins,
    pets: list.map(({ id, species, name, growth, active }) => ({
      id,
      species: petSpeciesSchema.parse(species),
      name,
      growth,
      active,
    })),
    items: items.flatMap(({ item, placed }) => {
      const known = petItemSchema.safeParse(item);
      return known.success ? [{ item: known.data, placed }] : [];
    }),
    tasks: dailyTaskSchema.options.map((task) => ({
      task,
      done: Math.min(done[task], DAILY_TASKS[task].need),
      claimed: keys.has(taskKey(userId, day, task)),
    })),
    asleep: list.length > 0 && now.getTime() - active > AWAKE_DAYS * 86_400_000,
  };
}

const activePet = async (tx: Database, userId: string) =>
  (
    await tx
      .select()
      .from(pets)
      .where(and(eq(pets.userId, userId), eq(pets.active, true)))
  )[0];

/** Nhận trứng: quả đầu tiên được tặng. Quả mới không tự đi cùng em nếu em đang có bạn khác. */
export const adoptPet = (db: Database, userId: string, species: PetSpecies, name: string) =>
  db.transaction(async (tx) => {
    await holdUser(tx, userId);
    const mine = await tx.select().from(pets).where(eq(pets.userId, userId));
    if (mine.some((p) => p.species === species))
      throw conflict("PET_OWNED", "Em đã có bạn này rồi");
    await spend(tx, userId, {
      sourceType: "egg",
      price: mine.length === 0 ? 0 : EGG_PRICE,
      reason: `Trứng của ${name}`,
      key: `egg:${userId}:${species}`,
    });
    await tx.insert(pets).values({ userId, species, name, active: mine.length === 0 });
  });

export const feedPet = (db: Database, userId: string, food: PetFood) =>
  db.transaction(async (tx) => {
    await holdUser(tx, userId);
    const pet = await activePet(tx, userId);
    if (!pet) throw notFound();
    if (pet.growth < PET_STAGES[1])
      throw conflict("PET_EGG", "Trứng chưa ăn được. Làm xong nhiệm vụ trong ngày thì trứng nở");
    if (pet.growth >= PET_GROWN) throw conflict("PET_GROWN", "Bạn ấy đã trưởng thành rồi");
    const { price, growth } = PET_FOODS[food];
    await spend(tx, userId, {
      sourceType: "food",
      price,
      reason: `Thức ăn cho ${pet.name}`,
      key: `food:${randomUUID()}`,
    });
    await grow(tx, pet.id, growth);
  });

const grow = (tx: Database, petId: string, by: number) =>
  tx
    .update(pets)
    .set({ growth: sql`least(${pets.growth} + ${by}, ${PET_GROWN})` })
    .where(eq(pets.id, petId));

/** Cất các món cùng chỗ, rồi bày món này nếu cần. */
async function place(tx: Database, userId: string, item: PetItem, placed: boolean) {
  const { slot } = PET_ITEMS[item];
  const rivals = petItemSchema.options.filter((i) => PET_ITEMS[i].slot === slot);
  await tx
    .update(petItems)
    .set({ placed: false })
    .where(and(eq(petItems.userId, userId), inArray(petItems.item, rivals)));
  if (placed)
    await tx
      .update(petItems)
      .set({ placed: true })
      .where(and(eq(petItems.userId, userId), eq(petItems.item, item)));
}

export const buyPetItem = (db: Database, userId: string, item: PetItem) =>
  db.transaction(async (tx) => {
    await holdUser(tx, userId);
    const owned = await tx.$count(
      petItems,
      and(eq(petItems.userId, userId), eq(petItems.item, item)),
    );
    // Bấm đúp thì lần sau chỉ là bày ra lại, không trừ xu nữa.
    if (owned === 0 && PET_ITEMS[item].price > 0) {
      await spend(tx, userId, {
        sourceType: "item",
        price: PET_ITEMS[item].price,
        reason: "Đồ cho nhà thú cưng",
        key: `item:${userId}:${item}`,
      });
      await tx.insert(petItems).values({ userId, item });
    }
    await place(tx, userId, item, true);
  });

export const placePetItem = (db: Database, userId: string, item: PetItem, placed: boolean) =>
  db.transaction((tx) => place(tx, userId, item, placed));

export const savePet = (
  db: Database,
  userId: string,
  { id, name, active }: { id: string; name: string; active: boolean },
) =>
  db.transaction(async (tx) => {
    await holdUser(tx, userId);
    const mine = and(eq(pets.id, id), eq(pets.userId, userId));
    if ((await tx.$count(pets, mine)) === 0) throw notFound();
    if (active) {
      await tx.update(pets).set({ active: false }).where(eq(pets.userId, userId));
      await tx.update(pets).set({ name, active: true }).where(mine);
    } else await tx.update(pets).set({ name }).where(mine);
  });

/** Nhận thưởng một nhiệm vụ của hôm nay: có xu, và bạn đang đi cùng lớn thêm. */
export const claimTask = (db: Database, userId: string, task: DailyTask, now = new Date()) =>
  db.transaction(async (tx) => {
    await holdUser(tx, userId);
    if ((await doneToday(tx, userId, now))[task] < DAILY_TASKS[task].need)
      throw conflict("TASK_UNDONE", "Nhiệm vụ này chưa xong");
    const added = await tx
      .insert(coinTransactions)
      .values({
        userId,
        sourceType: "task",
        amount: DAILY_TASKS[task].coins,
        reason: "Nhiệm vụ trong ngày",
        idempotencyKey: taskKey(userId, dayOf(now), task),
      })
      .onConflictDoNothing({ target: coinTransactions.idempotencyKey })
      .returning({ id: coinTransactions.id });
    const pet = await activePet(tx, userId);
    if (added.length > 0 && pet) await grow(tx, pet.id, TASK_GROWTH);
  });
