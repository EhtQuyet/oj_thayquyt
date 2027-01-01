import {
  type addCommentInputSchema,
  type handleReportInputSchema,
  type reportCommentInputSchema,
  type ReportedComment,
  reportReasonSchema,
  type Comment,
  type commentListQuerySchema,
  COMMENTS_PAGE,
  hasContact,
  RECENT_COMMENTS,
  type RecentComment,
  type RoleCode,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import type { FileStorage } from "@thayquyt/db/storage";
import { and, asc, desc, eq, inArray, isNotNull, isNull, ne, or, type SQL, sql } from "drizzle-orm";
import type { z } from "zod";
import { assertNotInTest, inTest } from "../assistant/store.ts";
import { bugColorOf } from "../auth/me.ts";
import type { AuthUser } from "../auth/sessions.ts";
import { audit, conflict, invalid, notFound } from "../classes/shared.ts";
import { plain } from "../courses/text.ts";
import { imageLink, keyOf } from "../files/store.ts";
import { assertOpenPost } from "./posts.ts";

const {
  commentReports,
  comments,
  posts,
  problems,
  problemVersions,
  roles,
  studentProfiles,
  userRoles,
  users,
} = schema;

export const MODERATORS: RoleCode[] = ["teacher", "content_editor", "support", "admin"];
export const isModerator = (user: AuthUser) => user.roles.some((r) => MODERATORS.includes(r));

const staff = sql<boolean>`exists (select 1 from ${userRoles} inner join ${roles} on ${roles.id} = ${userRoles.roleId} where ${userRoles.userId} = ${users.id} and ${roles.code} <> 'student')`;
const columns = {
  id: comments.id,
  userId: comments.userId,
  body: comments.body,
  createdAt: comments.createdAt,
  staff: staff.as("staff"),
  displayName: users.displayName,
  nickname: studentProfiles.publicNickname,
  bugColor: studentProfiles.bugColor,
  avatarKey: keyOf(users.avatarId),
};
interface Row {
  id: string;
  userId: string;
  body: string;
  createdAt: Date;
  staff: boolean;
  displayName: string;
  nickname: string | null;
  bugColor: string | null;
  avatarKey: string | null;
}

/** Tên thật của học sinh không bao giờ ra tới đây, kể cả khi biệt danh vừa bị gỡ. */
const toPublic = async (
  storage: FileStorage | null,
  { id, userId, body, createdAt, ...who }: Row,
) => ({
  id,
  body,
  createdAt: createdAt.toISOString(),
  author: {
    name: who.staff ? who.displayName : (who.nickname ?? "Bạn chưa đặt biệt danh"),
    staff: who.staff,
    bugColor: bugColorOf(userId, who.bugColor),
    avatar: await imageLink(storage, who.avatarKey),
  },
});
const toComment = async (
  storage: FileStorage | null,
  viewer: AuthUser,
  row: Row,
  reported = false,
): Promise<Comment> => ({
  ...(await toPublic(storage, row)),
  mine: row.userId === viewer.id,
  canRemove: row.userId === viewer.id || isModerator(viewer),
  reported,
});

/** Bình luận ở bài code dễ lộ cách làm, nên đang thi thì không xem được. */
async function openTarget(
  db: Database,
  viewer: AuthUser,
  { postId, problemId }: { postId?: string | undefined; problemId?: string | undefined },
): Promise<SQL> {
  if (postId) {
    await assertOpenPost(db, postId);
    return eq(comments.postId, postId);
  }
  const id = problemId ?? "";
  const [problem] = await db
    .select({ id: problems.id })
    .from(problems)
    .where(and(eq(problems.id, id), isNotNull(problems.publishedVersionId)));
  if (!problem) throw notFound();
  await assertNotInTest(db, viewer.id);
  return eq(comments.problemId, id);
}

const people = (db: Database) =>
  db
    .select(columns)
    .from(comments)
    .innerJoin(users, eq(users.id, comments.userId))
    .leftJoin(studentProfiles, eq(studentProfiles.userId, comments.userId))
    .$dynamic();

export async function listComments(
  db: Database,
  storage: FileStorage | null,
  viewer: AuthUser,
  { page, ...target }: z.output<typeof commentListQuerySchema>,
) {
  const where = and(await openTarget(db, viewer, target), isNull(comments.removedAt));
  const [rows, total] = await Promise.all([
    people(db)
      .where(where)
      .orderBy(desc(comments.createdAt), desc(comments.id))
      .limit(COMMENTS_PAGE)
      .offset((page - 1) * COMMENTS_PAGE),
    db.$count(comments, where),
  ]);
  const mine = new Set(
    rows.length === 0
      ? []
      : (
          await db
            .select({ id: commentReports.commentId })
            .from(commentReports)
            .where(
              and(
                eq(commentReports.userId, viewer.id),
                inArray(
                  commentReports.commentId,
                  rows.map((r) => r.id),
                ),
              ),
            )
        ).map((r) => r.id),
  );
  return {
    data: await Promise.all(rows.map((row) => toComment(storage, viewer, row, mine.has(row.id)))),
    meta: { page, pageSize: COMMENTS_PAGE, total },
  };
}

/** Bình luận kèm nơi nó nằm: bài viết ở bảng tin hoặc bài code. */
const placed = (db: Database) =>
  db
    .select({
      ...columns,
      postId: comments.postId,
      slug: problems.slug,
      title: sql<string>`coalesce(${posts.title}, ${problemVersions.title})`,
    })
    .from(comments)
    .innerJoin(users, eq(users.id, comments.userId))
    .leftJoin(studentProfiles, eq(studentProfiles.userId, comments.userId))
    .leftJoin(posts, eq(posts.id, comments.postId))
    .leftJoin(problems, eq(problems.id, comments.problemId))
    .leftJoin(problemVersions, eq(problemVersions.id, problems.publishedVersionId))
    .$dynamic();
const placeOf = ({
  postId,
  slug,
  title,
}: {
  postId: string | null;
  slug: string | null;
  title: string;
}) => ({
  title,
  link: postId ? `/tin-hoc/bang-tin/${postId}` : `/tin-hoc/luyen-tap/${slug}?muc=binh-luan`,
});

export async function recentComments(
  db: Database,
  storage: FileStorage | null,
  viewer: AuthUser,
): Promise<RecentComment[]> {
  const testing = await inTest(db, viewer.id);
  const rows = await placed(db)
    .where(
      and(
        isNull(comments.removedAt),
        or(isNotNull(posts.publishedAt), testing ? undefined : isNotNull(problemVersions.id)),
      ),
    )
    .orderBy(desc(comments.createdAt), desc(comments.id))
    .limit(RECENT_COMMENTS);
  return Promise.all(
    rows.map(async ({ postId, slug, title, ...row }) => ({
      ...(await toPublic(storage, row)),
      place: placeOf({ postId, slug, title }),
    })),
  );
}

export async function addComment(
  db: Database,
  storage: FileStorage | null,
  viewer: AuthUser,
  { body, ...target }: z.output<typeof addCommentInputSchema>,
): Promise<Comment> {
  await openTarget(db, viewer, target);
  const [who] = await db
    .select({ name: users.displayName, nickname: studentProfiles.publicNickname, staff })
    .from(users)
    .leftJoin(studentProfiles, eq(studentProfiles.userId, users.id))
    .where(eq(users.id, viewer.id));
  if (!who?.staff) {
    const same = (value: string) => plain(value).replace(/\s+/g, " ").trim();
    if (!who?.nickname || same(who.nickname) === same(who.name)) {
      throw conflict(
        "NEED_NICKNAME",
        "Đặt một biệt danh khác tên thật trong hồ sơ rồi mới bình luận được.",
      );
    }
    if (hasContact(body)) {
      throw invalid("body", "Đừng ghi liên kết, email hay số điện thoại ở đây");
    }
  }
  const [created] = await db
    .insert(comments)
    .values({ ...target, body, userId: viewer.id })
    .returning({ id: comments.id });
  const [row] = await people(db).where(eq(comments.id, created?.id ?? ""));
  if (!row) throw new Error("Không ghi được bình luận");
  return toComment(storage, viewer, row);
}

export function removeComment(db: Database, viewer: AuthUser, id: string) {
  return db.transaction(async (tx) => {
    const [found] = await tx
      .select()
      .from(comments)
      .where(and(eq(comments.id, id), isNull(comments.removedAt)))
      .for("update");
    const own = found?.userId === viewer.id;
    if (!found || (!own && !isModerator(viewer))) throw notFound();
    await tx.update(comments).set({ removedAt: new Date() }).where(eq(comments.id, id));
    await closeReports(tx, viewer, id);
    if (!own) await audit(tx, viewer, "comment.remove", id);
  });
}

/** Đã xử lý bình luận thì mọi lượt báo đang chờ của nó cũng xong. */
const closeReports = (tx: Database, { id: handledBy }: AuthUser, commentId: string) =>
  tx
    .update(commentReports)
    .set({ handledAt: new Date(), handledBy })
    .where(and(eq(commentReports.commentId, commentId), isNull(commentReports.handledAt)));

/** Báo lại lần nữa thì giữ lượt cũ: bấm đúp không thành hai lượt, và thứ đã xem không mở lại. */
export async function reportComment(
  db: Database,
  viewer: AuthUser,
  { id: commentId, reason, note }: z.output<typeof reportCommentInputSchema>,
) {
  const [found] = await db
    .select({ postId: comments.postId, problemId: comments.problemId })
    .from(comments)
    .where(
      and(eq(comments.id, commentId), isNull(comments.removedAt), ne(comments.userId, viewer.id)),
    );
  if (!found) throw notFound();
  await openTarget(db, viewer, {
    postId: found.postId ?? undefined,
    problemId: found.problemId ?? undefined,
  });
  await db
    .insert(commentReports)
    .values({ commentId, userId: viewer.id, reason, note })
    .onConflictDoNothing();
}

const waiting = and(isNull(commentReports.handledAt), isNull(comments.removedAt));
export async function countReported(db: Database): Promise<number> {
  const [row] = await db
    .select({ total: sql<number>`count(distinct ${commentReports.commentId})::int` })
    .from(commentReports)
    .innerJoin(comments, eq(comments.id, commentReports.commentId))
    .where(waiting);
  return row?.total ?? 0;
}

/** Hàng chờ của người phụ trách: bình luận bị báo sớm nhất đứng trước. */
export async function listReported(
  db: Database,
  storage: FileStorage | null,
  viewer: AuthUser,
): Promise<ReportedComment[]> {
  const reports = await db
    .select({
      commentId: commentReports.commentId,
      reason: commentReports.reason,
      note: commentReports.note,
      createdAt: commentReports.createdAt,
    })
    .from(commentReports)
    .innerJoin(comments, eq(comments.id, commentReports.commentId))
    .where(waiting)
    .orderBy(asc(commentReports.createdAt))
    .limit(REPORTS_SHOWN);
  const ids = [...new Set(reports.map((r) => r.commentId))];
  if (ids.length === 0) return [];
  const rows = await placed(db).where(inArray(comments.id, ids));
  const mayOpenAccount = viewer.roles.some((r) => r === "admin" || r === "support");
  return Promise.all(
    ids.flatMap((id) => {
      const found = rows.find((r) => r.id === id);
      if (!found) return [];
      const { postId, slug, title, ...row } = found;
      return [
        toPublic(storage, row).then((comment) => ({
          ...comment,
          place: placeOf({ postId, slug, title }),
          userId: mayOpenAccount ? row.userId : null,
          reports: reports
            .filter((r) => r.commentId === id)
            .map(({ reason, note, createdAt }) => ({
              reason: reportReasonSchema.parse(reason),
              note,
              createdAt: createdAt.toISOString(),
            })),
        })),
      ];
    }),
  );
}
const REPORTS_SHOWN = 200;

export async function handleReport(
  db: Database,
  viewer: AuthUser,
  { id, action }: z.output<typeof handleReportInputSchema>,
) {
  if (action === "remove") return removeComment(db, viewer, id);
  await db.transaction(async (tx) => {
    const closed = await closeReports(tx, viewer, id).returning({ id: commentReports.commentId });
    // Người khác vừa xử lý xong thì thôi, không ghi nhật ký hai lần.
    if (closed.length > 0) await audit(tx, viewer, "comment.keep", id);
  });
}
