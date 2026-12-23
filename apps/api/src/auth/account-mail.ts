import { type Database, schema } from "@thayquyt/db";
import { and, asc, eq, isNull, lte } from "drizzle-orm";
import type { Mail, Mailer } from "../mailer.ts";
import { hashToken, newToken } from "./crypto.ts";

const { outboxEvents, userActionTokens, users } = schema;

export type AccountMail = "user.reset_password";
type Purpose = "reset_password";

export const RESET_TTL_MINUTES = 30;
const MAX_ATTEMPTS = 8;

/** Ghi yêu cầu gửi thư cùng transaction với dữ liệu. Payload không chứa token. */
export async function enqueueMail(db: Database, userId: string, eventType: AccountMail) {
  await db
    .insert(outboxEvents)
    .values({ aggregateType: "user", aggregateId: userId, eventType, payloadJson: {} });
}

/** Tạo token lúc gửi thư, nên database chỉ thấy hash. Token cũ cùng mục đích mất hiệu lực. */
async function issueToken(db: Database, userId: string, purpose: Purpose, ttlMs: number) {
  const token = newToken();
  await db
    .update(userActionTokens)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(userActionTokens.userId, userId),
        eq(userActionTokens.purpose, purpose),
        isNull(userActionTokens.usedAt),
      ),
    );
  await db.insert(userActionTokens).values({
    userId,
    purpose,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + ttlMs),
  });
  return token;
}

async function compose(
  db: Database,
  event: typeof outboxEvents.$inferSelect,
  webOrigin: string,
): Promise<Mail | null> {
  const [user] = await db.select().from(users).where(eq(users.id, event.aggregateId));
  if (!user) return null;
  const hello = `Chào ${user.displayName},`;
  const ignore = "Nếu không phải bạn yêu cầu, hãy bỏ qua thư này.";
  // Token nằm sau dấu # để không lọt vào log máy chủ hay header Referer.
  switch (event.eventType as AccountMail) {
    case "user.reset_password": {
      if (user.status !== "active") return null;
      const token = await issueToken(db, user.id, "reset_password", RESET_TTL_MINUTES * 60_000);
      return {
        to: user.email,
        subject: "Đặt lại mật khẩu ThayQuyt",
        text: `${hello}\n\nMở liên kết này để đặt mật khẩu mới. Liên kết dùng được một lần trong ${RESET_TTL_MINUTES} phút:\n${webOrigin}/dat-lai-mat-khau#token=${token}\n\n${ignore} Mật khẩu hiện tại vẫn giữ nguyên.\n`,
      };
    }
    default:
      return null;
  }
}

/**
 * Gửi một thư đang chờ, trả false khi không còn thư nào. SKIP LOCKED cho phép chạy nhiều tiến trình API.
 * Gửi lỗi thì lùi dần và thử lại; hết lượt thì để nguyên trong outbox cho người vận hành xem.
 */
export async function sendNextMail(
  db: Database,
  mailer: Mailer,
  webOrigin: string,
  onError: (error: unknown, eventId: string) => void,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [event] = await tx
      .select()
      .from(outboxEvents)
      .where(
        and(
          isNull(outboxEvents.publishedAt),
          lte(outboxEvents.availableAt, new Date()),
          lte(outboxEvents.attempts, MAX_ATTEMPTS - 1),
          eq(outboxEvents.aggregateType, "user"),
        ),
      )
      .orderBy(asc(outboxEvents.availableAt))
      .limit(1)
      .for("update", { skipLocked: true });
    if (!event) return false;

    const attempts = event.attempts + 1;
    let changes: Partial<typeof outboxEvents.$inferInsert>;
    try {
      const mail = await compose(tx, event, webOrigin);
      if (mail) await mailer.send(mail);
      changes = { attempts, publishedAt: new Date() };
    } catch (error) {
      onError(error, event.id);
      changes = { attempts, availableAt: new Date(Date.now() + 2 ** attempts * 5000) };
    }
    await tx.update(outboxEvents).set(changes).where(eq(outboxEvents.id, event.id));
    return true;
  });
}
