import { and, eq, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import type { Database } from "./client.ts";
import {
  assignmentAnswers,
  courses,
  courseVersions,
  lessons,
  mediaAssets,
  outboxEvents,
  posts,
  refreshSessions,
  scratchSubmissions,
  userActionTokens,
  users,
} from "./schema.ts";
import type { FileStorage } from "./storage.ts";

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

/** Tệp tải lên rồi bỏ đó, hoặc đã bị tệp khác thay, thì giữ thêm chừng này ngày. */
export const KEEP_UNUSED_FILE_DAYS = 7;

/** Đánh dấu các tệp không còn bài nào dùng. */
export async function markUnusedFiles(db: Database, now = new Date()) {
  const limit = new Date(now.getTime() - KEEP_UNUSED_FILE_DAYS * 86_400_000);
  // Mã tệp trong bài học nằm giữa JSON. Mã là UUID nên tìm theo chữ không thể trúng nhầm.
  const inJson = (table: typeof lessons | typeof courseVersions) =>
    sql`exists (select 1 from ${table} where position(${mediaAssets.id}::text in ${table.contentJson}::text) > 0)`;
  await db
    .update(mediaAssets)
    .set({ removedAt: now })
    .where(
      and(
        isNull(mediaAssets.removedAt),
        lt(mediaAssets.createdAt, limit),
        sql`not exists (select 1 from ${scratchSubmissions} where ${scratchSubmissions.assetId} = ${mediaAssets.id})`,
        sql`not exists (select 1 from ${assignmentAnswers} where ${assignmentAnswers.assetId} = ${mediaAssets.id})`,
        sql`not exists (select 1 from ${posts} where ${posts.imageId} = ${mediaAssets.id})`,
        sql`not exists (select 1 from ${users} where ${users.avatarId} = ${mediaAssets.id})`,
        sql`not exists (select 1 from ${courses} where ${courses.coverId} = ${mediaAssets.id})`,
        sql`not exists (select 1 from ${courseVersions} where ${courseVersions.coverId} = ${mediaAssets.id})`,
        sql`not ${inJson(lessons)}`,
        sql`not ${inJson(courseVersions)}`,
      ),
    );
}

/** Xoá khỏi kho các tệp đã đánh dấu bỏ. Xoá tệp trước, xoá dòng sau, nên hỏng giữa chừng thì chạy lại được. */
export async function purgeFiles(db: Database, storage: FileStorage): Promise<number> {
  const gone = await db.select().from(mediaAssets).where(isNotNull(mediaAssets.removedAt));
  for (const { id, objectKey } of gone) {
    await storage.remove(objectKey);
    await db.delete(mediaAssets).where(eq(mediaAssets.id, id));
  }
  return gone.length;
}
