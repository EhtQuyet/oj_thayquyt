import { z } from "zod";
import { bugColorSchema } from "./bugs.ts";
import { imageLinkSchema, fileRefSchema } from "./files.ts";
import { id, text } from "./fields.ts";

export const POSTS_PAGE = 10;
export const COMMENTS_PAGE = 20;
export const RECENT_COMMENTS = 6;
export const COMMENTS_PER_MINUTE = 5;
export const LIKES_PER_MINUTE = 30;
/** Phần đầu bài viết hiện ở bảng tin. */
export const EXCERPT_LENGTH = 240;

export const postContestSchema = z.object({
  id,
  title: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
  problemCount: z.number().int(),
  serverNow: z.string(),
});
export type PostContest = z.infer<typeof postContestSchema>;

export const postKindSchema = z.enum(["news", "tip", "event"]);
export type PostKind = z.infer<typeof postKindSchema>;

export const savePostBodySchema = z
  .object({
    title: text(140).min(3, "Tên bài viết từ 3 ký tự"),
    kind: postKindSchema,
    body: text(20_000),
    imageId: id.nullable(),
    contestId: id.nullable().optional(),
    pinned: z.boolean(),
    published: z.boolean(),
  })
  .refine((v) => !v.published || v.body.length > 0, {
    path: ["body"],
    message: "Viết nội dung trước khi đăng",
  });
export type SavePostBody = z.input<typeof savePostBodySchema>;
export const savePostInputSchema = z.intersection(z.object({ id }), savePostBodySchema);

const page = z.coerce.number().int().min(1).max(1000).default(1);
const meta = z.object({ page: z.number(), pageSize: z.number(), total: z.number() });

export const postListQuerySchema = z.object({
  kind: postKindSchema.optional(),
  /** Mới đăng, nhiều người thích và bình luận, hay vừa có bình luận mới. */
  sort: z.enum(["new", "top", "active"]).default("new"),
  page,
});
export type PostSort = z.infer<typeof postListQuerySchema>["sort"];

export const postSummarySchema = z.object({
  id,
  title: z.string(),
  kind: postKindSchema,
  excerpt: z.string(),
  contest: postContestSchema.nullable().optional(),
  image: fileRefSchema.nullable(),
  pinned: z.boolean(),
  author: z.string(),
  publishedAt: z.string(),
  likes: z.number().int(),
  comments: z.number().int(),
  /** Người đang xem đã thích chưa; khách thì luôn là chưa. */
  liked: z.boolean(),
});
export type PostSummary = z.infer<typeof postSummarySchema>;
export const postListResponseSchema = z.object({ data: z.array(postSummarySchema), meta });
export const postSchema = postSummarySchema.extend({ body: z.string() });
export type Post = z.infer<typeof postSchema>;
export const postResponseSchema = z.object({ data: postSchema });
export const likeInputSchema = z.object({ id, liked: z.boolean() });
export const likeResponseSchema = z.object({
  data: z.object({ liked: z.boolean(), likes: z.number().int() }),
});

export const ownPostSchema = z.object({
  contestId: id.nullable().optional(),
  id,
  title: z.string(),
  kind: postKindSchema,
  body: z.string(),
  image: fileRefSchema.nullable(),
  pinned: z.boolean(),
  publishedAt: z.string().nullable(),
  updatedAt: z.string(),
  author: z.string(),
  likes: z.number().int(),
  comments: z.number().int(),
});
export type OwnPost = z.infer<typeof ownPostSchema>;
export const ownPostResponseSchema = z.object({ data: ownPostSchema });
export const ownPostsResponseSchema = z.object({ data: z.array(ownPostSchema) });

/** Trẻ em dùng chung chỗ này, nên không nhận cách liên lạc ra ngoài. */
export const hasContact = (value: string) =>
  /https?:|www\.|\S@\S+\.\S|\b[\w-]+\.(com|vn|net|org|me|gg|io)\b/i.test(value) ||
  /(?:\d[\s.-]?){9,}/.test(value);
export const commentText = text(1000).min(1, "Viết gì đó rồi hãy gửi");

export const commentTargetSchema = z
  .object({ postId: id.optional(), problemId: id.optional() })
  .refine((v) => (v.postId === undefined) !== (v.problemId === undefined), "Chọn đúng một chỗ");
export const commentListQuerySchema = commentTargetSchema.and(z.object({ page }));
export const addCommentInputSchema = commentTargetSchema.and(z.object({ body: commentText }));

const authorSchema = z.object({
  /** Học sinh chỉ hiện biệt danh. */
  name: z.string(),
  /** Người của ThayQuyt: giáo viên, người soạn, quản trị viên. */
  staff: z.boolean(),
  bugColor: bugColorSchema,
  avatar: imageLinkSchema,
});
export const commentSchema = z.object({
  id,
  author: authorSchema,
  body: z.string(),
  createdAt: z.string(),
  mine: z.boolean(),
  canRemove: z.boolean(),
  /** Người đang xem đã báo cáo bình luận này. */
  reported: z.boolean().default(false),
});
export type Comment = z.infer<typeof commentSchema>;
export const commentListResponseSchema = z.object({ data: z.array(commentSchema), meta });
export const commentResponseSchema = z.object({ data: commentSchema });

export const recentCommentSchema = commentSchema
  .pick({ id: true, author: true, body: true, createdAt: true })
  .extend({ place: z.object({ title: z.string(), link: z.string() }) });
export type RecentComment = z.infer<typeof recentCommentSchema>;
export const recentCommentsResponseSchema = z.object({ data: z.array(recentCommentSchema) });

// ---- Báo cáo bình luận ----

export const REPORTS_PER_HOUR = 20;
export const MAX_REPORT_NOTE = 300;
export const reportReasonSchema = z.enum(["rude", "bully", "contact", "answer", "spam"]);
export type ReportReason = z.infer<typeof reportReasonSchema>;
export const reportCommentBodySchema = z.object({
  reason: reportReasonSchema,
  note: text(MAX_REPORT_NOTE).default(""),
});
export type ReportCommentBody = z.input<typeof reportCommentBodySchema>;
export const reportCommentInputSchema = reportCommentBodySchema.extend({ id });

/** Một bình luận đang chờ xem, kèm mọi lượt báo. Không nói ai báo. */
export const reportedCommentSchema = recentCommentSchema.extend({
  /** Để mở trang tài khoản; chỉ quản trị viên và người hỗ trợ nhận được. */
  userId: id.nullable(),
  reports: z.array(
    z.object({ reason: reportReasonSchema, note: z.string(), createdAt: z.string() }),
  ),
});
export type ReportedComment = z.infer<typeof reportedCommentSchema>;
export const reportedCommentsResponseSchema = z.object({ data: z.array(reportedCommentSchema) });
export const handleReportInputSchema = z.object({
  /** Mã bình luận. */
  id,
  action: z.enum(["remove", "keep"]),
});
export type ReportAction = z.infer<typeof handleReportInputSchema>["action"];
