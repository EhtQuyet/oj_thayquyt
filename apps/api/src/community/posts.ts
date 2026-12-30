import {
  EXCERPT_LENGTH,
  type OwnPost,
  type Post,
  type PostKind,
  type postListQuerySchema,
  POSTS_PAGE,
  type PostSummary,
  type RoleCode,
  type savePostBodySchema,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import type { FileStorage } from "@thayquyt/db/storage";
import { and, desc, eq, isNotNull, type SQL, sql } from "drizzle-orm";
import type { z } from "zod";
import type { AuthUser } from "../auth/sessions.ts";
import { audit, conflict, invalid, iso, notFound } from "../classes/shared.ts";
import { ownFile, refOrNull } from "../files/store.ts";

const { comments, contests, contestProblems, mediaAssets, postLikes, posts, users } = schema;
const publicContest = and(eq(contests.status, "published"), eq(contests.audience, "public"));

/** Bảng tin là tiếng nói chung của cả trang nên chỉ người phụ trách nội dung viết được. */
export const POST_ROLES = ["content_editor", "admin"] satisfies RoleCode[];

const likes = sql<number>`(select count(*)::int from ${postLikes} where ${postLikes.postId} = ${posts.id})`;
const talk = sql`from ${comments} where ${comments.postId} = ${posts.id} and ${comments.removedAt} is null`;
const commentCount = sql<number>`(select count(*)::int ${talk})`;
const lastActive = sql`greatest(${posts.publishedAt}, (select max(${comments.createdAt}) ${talk}))`;

const columns = {
  post: posts,
  contest: {
    id: contests.id,
    title: contests.title,
    startsAt: contests.startsAt,
    endsAt: contests.endsAt,
  },
  problemCount: sql<number>`(select count(*)::int from ${contestProblems} where ${contestProblems.contestId} = ${contests.id})`,
  image: mediaAssets,
  author: users.displayName,
  likes,
  comments: commentCount,
};
const isOpen = isNotNull(posts.publishedAt);

/** Cắt ở chỗ hết chữ, bỏ xuống dòng. */
function excerptOf(body: string) {
  const line = body.replace(/\s+/g, " ").trim();
  if (line.length <= EXCERPT_LENGTH) return line;
  return `${line.slice(0, EXCERPT_LENGTH).replace(/\s\S*$/, "")}…`;
}

export function postReader(db: Database, storage: FileStorage | null) {
  const read = (viewer: AuthUser | null, where: SQL | undefined) =>
    db
      .select({
        ...columns,
        liked: viewer
          ? sql<boolean>`exists (select 1 from ${postLikes} where ${postLikes.postId} = ${posts.id} and ${postLikes.userId} = ${viewer.id})`
          : sql<boolean>`false`,
      })
      .from(posts)
      .innerJoin(users, eq(users.id, posts.createdBy))
      .leftJoin(contests, and(eq(contests.id, posts.contestId), publicContest))
      .leftJoin(mediaAssets, eq(mediaAssets.id, posts.imageId))
      .where(where)
      .$dynamic();
  type Row = Awaited<ReturnType<typeof read>>[number];

  const toSummary = async ({
    post,
    image,
    contest,
    problemCount,
    ...rest
  }: Row): Promise<PostSummary> => ({
    ...rest,
    id: post.id,
    contest:
      contest?.startsAt && contest.endsAt
        ? {
            id: contest.id,
            title: contest.title,
            startsAt: contest.startsAt.toISOString(),
            endsAt: contest.endsAt.toISOString(),
            problemCount,
            serverNow: new Date().toISOString(),
          }
        : null,
    title: post.title,
    kind: post.kind as PostKind,
    pinned: post.pinned,
    excerpt: excerptOf(post.body),
    image: await refOrNull(storage, image),
    publishedAt: iso(post.publishedAt) ?? "",
  });
  const toOwn = async ({ post, image, author, ...rest }: Omit<Row, "liked">): Promise<OwnPost> => ({
    id: post.id,
    title: post.title,
    kind: post.kind as PostKind,
    body: post.body,
    contestId: post.contestId,
    image: await refOrNull(storage, image),
    pinned: post.pinned,
    publishedAt: iso(post.publishedAt),
    updatedAt: post.updatedAt.toISOString(),
    author,
    likes: rest.likes,
    comments: rest.comments,
  });

  return {
    async list(
      viewer: AuthUser | null,
      { kind, sort, page }: z.output<typeof postListQuerySchema>,
    ) {
      const where = and(isOpen, kind ? eq(posts.kind, kind) : undefined);
      const order = {
        new: [desc(posts.pinned), desc(posts.publishedAt)],
        top: [sql`${likes} + ${commentCount} desc`, desc(posts.publishedAt)],
        active: [sql`${lastActive} desc`],
      }[sort];
      const [rows, total] = await Promise.all([
        read(viewer, where)
          .orderBy(...order, desc(posts.id))
          .limit(POSTS_PAGE)
          .offset((page - 1) * POSTS_PAGE),
        db.$count(posts, where),
      ]);
      return {
        data: await Promise.all(rows.map(toSummary)),
        meta: { page, pageSize: POSTS_PAGE, total },
      };
    },

    async get(viewer: AuthUser | null, id: string): Promise<Post> {
      const [row] = await read(viewer, and(isOpen, eq(posts.id, id)));
      if (!row) throw notFound();
      return { ...(await toSummary(row)), body: row.post.body };
    },

    async listOwn(): Promise<OwnPost[]> {
      const rows = await read(null, undefined).orderBy(desc(posts.createdAt)).limit(200);
      return Promise.all(rows.map(toOwn));
    },

    async getOwn(id: string): Promise<OwnPost> {
      const [row] = await read(null, eq(posts.id, id));
      if (!row) throw notFound();
      return toOwn(row);
    },
  };
}

/** Chặn bài chưa đăng, để không thích hay bình luận vào thứ chưa ai thấy. */
export async function assertOpenPost(db: Database, id: string) {
  const [post] = await db
    .select({ id: posts.id })
    .from(posts)
    .where(and(eq(posts.id, id), isOpen));
  if (!post) throw notFound();
}

export async function setLike(db: Database, postId: string, userId: string, liked: boolean) {
  await assertOpenPost(db, postId);
  if (liked) await db.insert(postLikes).values({ postId, userId }).onConflictDoNothing();
  else {
    await db
      .delete(postLikes)
      .where(and(eq(postLikes.postId, postId), eq(postLikes.userId, userId)));
  }
  return { liked, likes: await db.$count(postLikes, eq(postLikes.postId, postId)) };
}

type Content = z.output<typeof savePostBodySchema>;

async function assertPublicContest(db: Pick<Database, "$count">, id: string) {
  if (!(await db.$count(contests, and(eq(contests.id, id), publicContest)))) {
    throw invalid("contestId", "Chọn cuộc thi đã mở cho mọi người.");
  }
}

export function createPost(db: Database, user: AuthUser, { published, ...content }: Content) {
  return db.transaction(async (tx) => {
    if (content.contestId) await assertPublicContest(tx, content.contestId);
    if (content.imageId) await ownFile(tx, content.imageId, user.id, "lesson_image");
    const [created] = await tx
      .insert(posts)
      .values({ ...content, createdBy: user.id, publishedAt: published ? new Date() : null })
      .returning({ id: posts.id });
    if (!created) throw new Error("Không tạo được bài viết");
    if (published) await audit(tx, user, "post.publish", created.id);
    return created.id;
  });
}

export function savePost(
  db: Database,
  user: AuthUser,
  id: string,
  { published, ...content }: Content,
) {
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(posts).where(eq(posts.id, id)).for("update");
    if (!before) throw notFound();
    if (content.contestId && content.contestId !== before.contestId) {
      await assertPublicContest(tx, content.contestId);
    }
    // Ảnh đã nằm sẵn trong bài thì ai sửa cũng giữ được.
    if (content.imageId && content.imageId !== before.imageId) {
      await ownFile(tx, content.imageId, user.id, "lesson_image");
    }
    const was = before.publishedAt !== null;
    await tx
      .update(posts)
      .set({ ...content, publishedAt: published ? (before.publishedAt ?? new Date()) : null })
      .where(eq(posts.id, id));
    if (was !== published) await audit(tx, user, published ? "post.publish" : "post.withdraw", id);
  });
}

/** Xoá hẳn cả lượt thích và bình luận, nên phải rút về trước. */
export function removePost(db: Database, user: AuthUser, id: string) {
  return db.transaction(async (tx) => {
    const [post] = await tx.select().from(posts).where(eq(posts.id, id)).for("update");
    if (!post) throw notFound();
    if (post.publishedAt) throw conflict("POST_OPEN", "Bài đang hiện. Rút về rồi mới xoá được.");
    await tx.delete(posts).where(eq(posts.id, id));
    await audit(tx, user, "post.remove", id, { before: { title: post.title } });
  });
}
