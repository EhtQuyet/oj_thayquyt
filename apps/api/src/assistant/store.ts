import {
  type AssistantSettings,
  DEFAULT_ASSISTANT_MODEL,
  liveModel,
  type saveAssistantBodySchema,
  statementSchema,
  TIME_ZONE,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, eq, isNotNull, or, sql } from "drizzle-orm";
import type { z } from "zod";
import type { AuthUser } from "../auth/sessions.ts";
import { audit, conflict } from "../classes/shared.ts";
import { inContest } from "../contests/entry.ts";
import { runningTrial } from "../papers/entry.ts";
import { AppError } from "../errors.ts";
import { openKey, sealKey } from "./key.ts";

const { assistantSettings, assistantUsage, attempts, problems, problemVersions } = schema;
/** Nhật ký ghi theo mã; bảng cấu hình chỉ có một dòng nên dùng tên cố định. */
const RESOURCE = "openrouter";
const today = sql`(now() at time zone ${sql.raw(`'${TIME_ZONE}'`)})::date`;

const DEFAULTS = {
  enabled: false,
  model: DEFAULT_ASSISTANT_MODEL,
  apiKeySealed: null,
  keyLastFour: null,
  dailyLimit: 20,
  totalDailyLimit: 500,
  instructions: "",
};
async function readRow(db: Database) {
  const [row] = await db.select().from(assistantSettings);
  return row ?? DEFAULTS;
}

/** Cấu hình dùng được ngay, hoặc null khi bot đang tắt hay chưa có khoá đọc được. */
export async function activeSettings(db: Database, secret: string) {
  const row = await readRow(db);
  const apiKey = row.apiKeySealed ? openKey(secret, row.apiKeySealed) : null;
  return { ...row, model: liveModel(row.model), apiKey, ready: row.enabled && apiKey !== null };
}

async function usageSince(db: Database, days: number) {
  const [row] = await db
    .select({
      people: sql<number>`count(distinct ${assistantUsage.userId})::int`,
      questions: sql<number>`coalesce(sum(${assistantUsage.questions}), 0)::int`,
      tokens: sql<number>`coalesce(sum(${assistantUsage.tokens}), 0)::float8`,
      micros: sql<number>`coalesce(sum(${assistantUsage.costMicros}), 0)::float8`,
    })
    .from(assistantUsage)
    .where(sql`${assistantUsage.day} > ${today} - ${days}::int`);
  const { micros = 0, ...rest } = row ?? { people: 0, questions: 0, tokens: 0 };
  return { ...rest, costUsd: micros / 1e6 };
}

export async function loadSettings(db: Database, secret: string): Promise<AssistantSettings> {
  const [row, day, month] = await Promise.all([
    activeSettings(db, secret),
    usageSince(db, 1),
    usageSince(db, 30),
  ]);
  const { enabled, model, dailyLimit, totalDailyLimit, instructions, keyLastFour } = row;
  const state = !row.apiKeySealed ? "missing" : row.apiKey ? "ok" : "unreadable";
  return {
    enabled,
    model,
    dailyLimit,
    totalDailyLimit,
    instructions,
    key: { state, lastFour: keyLastFour },
    usage: { today: day, month },
  };
}

export function saveSettings(
  db: Database,
  secret: string,
  user: AuthUser,
  { apiKey, ...input }: z.output<typeof saveAssistantBodySchema>,
) {
  return db.transaction(async (tx) => {
    const before = await readRow(tx);
    if (input.enabled && !apiKey) {
      const usable = before.apiKeySealed && openKey(secret, before.apiKeySealed);
      if (!usable) {
        const message = "Nhập khoá API trước khi bật bot";
        throw new AppError(422, "VALIDATION_ERROR", message, [{ path: "apiKey", message }]);
      }
    }
    const values = {
      ...input,
      ...(apiKey && { apiKeySealed: sealKey(secret, apiKey), keyLastFour: apiKey.slice(-4) }),
    };
    await tx
      .insert(assistantSettings)
      .values({ id: 1, ...values })
      .onConflictDoUpdate({ target: assistantSettings.id, set: values });
    const logged = ({ enabled, model, dailyLimit, totalDailyLimit }: typeof input) => ({
      enabled,
      model,
      dailyLimit,
      totalDailyLimit,
    });
    // Nhật ký chỉ ghi là có đổi khoá, không ghi khoá.
    await audit(tx, user, "assistant.save", RESOURCE, {
      before: logged(before),
      after: { ...logged(input), ...(apiKey && { keyChanged: true }) },
    });
  });
}

/** Xoá khoá thì bot tắt theo. */
export function removeKey(db: Database, user: AuthUser) {
  return db.transaction(async (tx) => {
    await tx
      .update(assistantSettings)
      .set({ apiKeySealed: null, keyLastFour: null, enabled: false });
    await audit(tx, user, "assistant.remove_key", RESOURCE);
  });
}

const mineToday = (userId: string) =>
  and(eq(assistantUsage.userId, userId), sql`${assistantUsage.day} = ${today}`);

export async function usedToday(db: Database, userId: string): Promise<number> {
  const [row] = await db
    .select({ questions: assistantUsage.questions })
    .from(assistantUsage)
    .where(mineToday(userId));
  return row?.questions ?? 0;
}

/** Giữ chỗ một câu hỏi trước khi gọi ra ngoài, để bấm nhiều tab cũng không vượt hạn mức. */
export async function reserve(
  db: Database,
  userId: string,
  limits: { dailyLimit: number; totalDailyLimit: number },
): Promise<number> {
  const full = (message: string) => new AppError(429, "ASSISTANT_LIMIT", message);
  if ((await usageSince(db, 1)).questions >= limits.totalDailyLimit) {
    throw full("Hôm nay cả trang đã dùng hết lượt. Mai quay lại nhé.");
  }
  const [row] = await db
    .insert(assistantUsage)
    .values({ userId, day: today, questions: 1 })
    .onConflictDoUpdate({
      target: [assistantUsage.userId, assistantUsage.day],
      set: { questions: sql`${assistantUsage.questions} + 1` },
      setWhere: sql`${assistantUsage.questions} < ${limits.dailyLimit}`,
    })
    .returning({ questions: assistantUsage.questions });
  if (!row) throw full(`Đã dùng đủ ${limits.dailyLimit} câu hôm nay. Mai hỏi tiếp nhé.`);
  return limits.dailyLimit - row.questions;
}

/** Ghi số token đã dùng, hoặc trả lại lượt khi không có câu trả lời. */
export const settle = (
  db: Database,
  userId: string,
  used: { tokens: number; costMicros: number } | null,
) =>
  db
    .update(assistantUsage)
    .set(
      used
        ? {
            tokens: sql`${assistantUsage.tokens} + ${used.tokens}`,
            costMicros: sql`${assistantUsage.costMicros} + ${used.costMicros}`,
          }
        : { questions: sql`greatest(${assistantUsage.questions} - 1, 0)` },
    )
    .where(mineToday(userId));

/** Đang thi, đang thi thử, đang trong giờ contest, hoặc đang làm trắc nghiệm có tính giờ. */
export async function inTest(db: Database, userId: string): Promise<boolean> {
  const busy = await db.$count(
    attempts,
    and(
      eq(attempts.userId, userId),
      eq(attempts.status, "IN_PROGRESS"),
      or(isNotNull(attempts.examId), isNotNull(attempts.deadlineAt)),
      sql`coalesce(${attempts.deadlineAt} > now(), true)`,
    ),
  );
  if (busy > 0 || (await inContest(db, userId))) return true;
  return (await runningTrial(db, userId)) !== null;
}

export async function assertNotInTest(db: Database, userId: string) {
  if (await inTest(db, userId)) {
    throw conflict("IN_EXAM", "Em đang trong giờ thi. Hết giờ rồi hỏi nhé.");
  }
}

/** Đề đang mở cho học sinh. Không có thì bot trả lời mà không cần đề. */
export async function openStatement(db: Database, slug: string) {
  const [row] = await db
    .select({ title: problemVersions.title, statement: problemVersions.statementJson })
    .from(problems)
    .innerJoin(problemVersions, eq(problemVersions.id, problems.publishedVersionId))
    .where(eq(problems.slug, slug));
  return row ? { title: row.title, statement: statementSchema.parse(row.statement) } : null;
}
