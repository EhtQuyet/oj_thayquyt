import { and, isNotNull, lt, or } from "drizzle-orm";
import type { Database } from "./client.ts";
import { outboxEvents, refreshSessions, userActionTokens } from "./schema.ts";

/** Giữ thêm một thời gian để còn tra khi có sự cố. */
export const KEEP_DAYS = 30;

/** Xoá phiên đăng nhập, liên kết đặt lại mật khẩu và thư đã gửi khi không còn dùng tới. */
export async function cleanExpired(db: Database, now = new Date()) {
  const limit = new Date(now.getTime() - KEEP_DAYS * 86_400_000);
  const removed = {
    sessions: await db
      .delete(refreshSessions)
      .where(or(lt(refreshSessions.expiresAt, limit), lt(refreshSessions.revokedAt, limit)))
      .returning({ id: refreshSessions.id }),
    links: await db
      .delete(userActionTokens)
      .where(lt(userActionTokens.expiresAt, limit))
      .returning({ id: userActionTokens.id }),
    mails: await db
      .delete(outboxEvents)
      .where(and(isNotNull(outboxEvents.publishedAt), lt(outboxEvents.publishedAt, limit)))
      .returning({ id: outboxEvents.id }),
  };
  return {
    sessions: removed.sessions.length,
    links: removed.links.length,
    mails: removed.mails.length,
  };
}
