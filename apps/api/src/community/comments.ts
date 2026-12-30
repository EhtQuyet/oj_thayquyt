import {
  type addCommentInputSchema,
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
import { and, desc, eq, isNotNull, isNull, or, type SQL, sql } from "drizzle-orm";
import type { z } from "zod";
import { assertNotInTest, inTest } from "../assistant/store.ts";
import { bugColorOf } from "../auth/me.ts";
import type { AuthUser } from "../auth/sessions.ts";
import { audit, conflict, invalid, notFound } from "../classes/shared.ts";
import { plain } from "../courses/text.ts";
import { imageLink, keyOf } from "../files/store.ts";
import { assertOpenPost } from "./posts.ts";

const { comments, posts, problems, problemVersions, roles, studentProfiles, userRoles, users } =
  schema;

const MODERATORS: RoleCode[] = ["teacher", "content_editor", "support", "admin"];
const isModerator = (user: AuthUser) => user.roles.some((r) => MODERATORS.includes(r));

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
): Promise<Comment> => ({
  ...(await toPublic(storage, row)),
  mine: row.userId === viewer.id,
  canRemove: row.userId === viewer.id || isModerator(viewer),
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
  return {
    data: await Promise.all(rows.map((row) => toComment(storage, viewer, row))),
    meta: { page, pageSize: COMMENTS_PAGE, total },
  };
}

export async function recentComments(
  db: Database,
  storage: FileStorage | null,
  viewer: AuthUser,
): Promise<RecentComment[]> {
  const testing = await inTest(db, viewer.id);
  const rows = await db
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
      place: {
        title,
        link: postId ? `/tin-hoc/bang-tin/${postId}` : `/tin-hoc/luyen-tap/${slug}?muc=binh-luan`,
      },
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
    if (!own) await audit(tx, viewer, "comment.remove", id);
  });
}
