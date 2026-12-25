import { type Database, schema } from "@thayquyt/db";
import { and, asc, eq, inArray, isNotNull, isNull, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { writeMail } from "../mail-layout.ts";
import type { Mail, Mailer } from "../mailer.ts";
import { hashToken, newToken } from "./crypto.ts";

const { notifications, outboxEvents, userActionTokens, users } = schema;

export type AccountMail = "user.reset_password" | "user.verify_email" | "user.notice";
type Purpose = "reset_password" | "verify_email";
const noticePayload = z.object({ notificationId: z.uuid() });

export const RESET_TTL_MINUTES = 30;
const VERIFY_TTL_HOURS = 24;
export const MAX_MAIL_ATTEMPTS = 8;

/** Ghi yêu cầu gửi thư cùng transaction với dữ liệu. Payload không chứa token. */
export async function enqueueMail(
  db: Database,
  userId: string,
  eventType: Exclude<AccountMail, "user.notice">,
) {
  await db
    .insert(outboxEvents)
    .values({ aggregateType: "user", aggregateId: userId, eventType, payloadJson: {} });
}

/** Xếp thư cho các thông báo vừa ghi, chỉ với người đã xác nhận email và còn bật thư. */
export async function enqueueNotices(db: Database, notificationIds: string[]) {
  if (notificationIds.length === 0) return;
  const rows = await db
    .select({ id: notifications.id, userId: users.id })
    .from(notifications)
    .innerJoin(users, eq(users.id, notifications.userId))
    .where(
      and(
        inArray(notifications.id, notificationIds),
        isNotNull(users.emailVerifiedAt),
        eq(users.emailNotices, true),
        eq(users.status, "active"),
      ),
    );
  if (rows.length === 0) return;
  await db.insert(outboxEvents).values(
    rows.map(({ id, userId }) => ({
      aggregateType: "user",
      aggregateId: userId,
      eventType: "user.notice" satisfies AccountMail,
      payloadJson: { notificationId: id },
    })),
  );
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
  if (!user?.email || user.status !== "active") return null;
  const head = { to: user.email, hello: `Chào ${user.displayName},` };
  // Token nằm sau dấu # để không lọt vào log máy chủ hay header Referer.
  switch (event.eventType as AccountMail) {
    case "user.reset_password": {
      const token = await issueToken(db, user.id, "reset_password", RESET_TTL_MINUTES * 60_000);
      return writeMail({
        ...head,
        subject: "Đặt lại mật khẩu ThayQuyt",
        lines: [
          `Bấm nút dưới đây để đặt mật khẩu mới. Liên kết dùng được một lần trong ${RESET_TTL_MINUTES} phút.`,
        ],
        button: { label: "Đặt mật khẩu mới", url: `${webOrigin}/dat-lai-mat-khau#token=${token}` },
        note: "Nếu không phải bạn yêu cầu, hãy bỏ qua thư này. Mật khẩu hiện tại vẫn giữ nguyên.",
      });
    }
    case "user.verify_email": {
      if (user.emailVerifiedAt) return null;
      const token = await issueToken(db, user.id, "verify_email", VERIFY_TTL_HOURS * 3_600_000);
      return writeMail({
        ...head,
        subject: "Xác nhận email ở ThayQuyt",
        lines: [
          `Xác nhận email để nhận thông báo của lớp qua thư. Liên kết dùng được một lần trong ${VERIFY_TTL_HOURS} giờ.`,
        ],
        button: { label: "Xác nhận email", url: `${webOrigin}/xac-nhan-email#token=${token}` },
        note: "Nếu không phải bạn yêu cầu, hãy bỏ qua thư này.",
      });
    }
    case "user.notice": {
      // Xem lại lúc gửi: người nhận có thể vừa tắt thư, hoặc đã đọc thông báo trên trang.
      if (!user.emailVerifiedAt || !user.emailNotices) return null;
      const { notificationId } = noticePayload.parse(event.payloadJson);
      const [notice] = await db
        .select()
        .from(notifications)
        .where(
          and(
            eq(notifications.id, notificationId),
            eq(notifications.userId, user.id),
            isNull(notifications.readAt),
          ),
        );
      if (!notice) return null;
      return writeMail({
        ...head,
        subject: notice.title,
        lines: [`${notice.title}.`, notice.body],
        button: { label: "Xem trên ThayQuyt", url: `${webOrigin}${notice.link}` },
        note: `Bạn nhận thư này vì đang bật thông báo qua email. Tắt ở trang hồ sơ: ${webOrigin}/ho-so`,
      });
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
          lte(outboxEvents.attempts, MAX_MAIL_ATTEMPTS - 1),
          eq(outboxEvents.aggregateType, "user"),
        ),
      )
      // Người đang chờ đặt lại mật khẩu không phải đợi hết loạt thư báo cho cả lớp.
      .orderBy(sql`${outboxEvents.eventType} = 'user.notice'`, asc(outboxEvents.availableAt))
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
