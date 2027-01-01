import { type Database, schema } from "@thayquyt/db";
import { eq, sql } from "drizzle-orm";
import { conflict } from "../classes/shared.ts";

const { coinTransactions, users } = schema;

export async function coinsOf(db: Database, userId: string): Promise<number> {
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${coinTransactions.amount}), 0)::int` })
    .from(coinTransactions)
    .where(eq(coinTransactions.userId, userId));
  return row?.total ?? 0;
}

/** Giữ dòng của em tới hết transaction, để bấm mua hai lần cùng lúc không tiêu quá số xu đang có. */
export const holdUser = (tx: Database, userId: string) =>
  tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");

/** Trừ xu. Gọi sau `holdUser`, trong cùng transaction với món được mua. */
export async function spend(
  tx: Database,
  userId: string,
  entry: { sourceType: "egg" | "food" | "item"; price: number; reason: string; key: string },
) {
  if (entry.price === 0) return;
  if ((await coinsOf(tx, userId)) < entry.price)
    throw conflict("COINS_SHORT", "Em chưa đủ xu. Qua ải hoặc làm nhiệm vụ để có thêm nhé");
  await tx.insert(coinTransactions).values({
    userId,
    sourceType: entry.sourceType,
    amount: -entry.price,
    reason: entry.reason,
    idempotencyKey: entry.key,
  });
}
