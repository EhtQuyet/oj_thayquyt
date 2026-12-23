import type { Database } from "./client.ts";
import { xpTransactions } from "./schema.ts";

interface Award {
  userId: string;
  source: "lesson" | "course" | "problem" | "scratch";
  sourceId: string;
  points: number;
  /** Tên bài, để em đọc lại sổ điểm vẫn hiểu. */
  reason: string;
  difficulty?: string;
}

/**
 * Cộng điểm cho một việc, đúng một lần dù gọi lại bao nhiêu lần. Gọi trong cùng transaction với việc
 * được cộng điểm. Cả API và máy chấm đều dùng hàm này; client không có đường nào tự cộng.
 */
export async function awardXp(tx: Database, { source, ...award }: Award): Promise<void> {
  await tx
    .insert(xpTransactions)
    .values({
      ...award,
      sourceType: source,
      idempotencyKey: `${source}:${award.userId}:${award.sourceId}`,
    })
    .onConflictDoNothing({ target: xpTransactions.idempotencyKey });
}
