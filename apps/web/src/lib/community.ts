import {
  commentListResponseSchema,
  commentResponseSchema,
  idInputSchema,
  likeResponseSchema,
  type OwnPost,
  ownPostResponseSchema,
  ownPostsResponseSchema,
  type PostKind,
  postListResponseSchema,
  postResponseSchema,
  type PostSort,
  recentCommentsResponseSchema,
  type ReportAction,
  type ReportCommentBody,
  reportedCommentsResponseSchema,
  type ReportReason,
  type RoleCode,
  type SavePostBody,
} from "@thayquyt/contracts";
import { z } from "zod";
import { call, find } from "./classes.ts";
import { authorized } from "./session.ts";

const removedSchema = z.object({ data: idInputSchema });
export type CommentTarget = { postId: string } | { problemId: string };

/** Chưa đăng nhập vẫn đọc được bài viết; máy chủ tự biết ai đang hỏi. */
export const community = {
  posts: (query: URLSearchParams) =>
    authorized(`/posts?${query}`, postListResponseSchema, { method: "GET" }),
  post: (id: string) => find(`/posts/${encodeURIComponent(id)}`, postResponseSchema),
  like: (id: string, liked: boolean) =>
    call("PUT", `/posts/${id}/like`, likeResponseSchema, { liked }),
  comments: (target: CommentTarget, page: number) =>
    authorized(
      `/comments?${new URLSearchParams({ ...target, page: String(page) })}`,
      commentListResponseSchema,
      { method: "GET" },
    ),
  recent: () => call("GET", "/comments/recent", recentCommentsResponseSchema),
  say: (target: CommentTarget, body: string) =>
    call("POST", "/comments", commentResponseSchema, { ...target, body }),
  remove: (id: string) => call("DELETE", `/comments/${id}`, removedSchema),
  report: (id: string, body: ReportCommentBody) =>
    call("POST", `/comments/${id}/reports`, removedSchema, body),
};

/** Hàng chờ bình luận bị báo cáo, cho người phụ trách. */
export const reportDesk = {
  list: () => call("GET", "/teacher/reports", reportedCommentsResponseSchema),
  handle: (id: string, action: ReportAction) =>
    call("POST", `/teacher/reports/${id}`, reportedCommentsResponseSchema, { action }),
};

const path = (id: string) => `/teacher/posts/${encodeURIComponent(id)}`;
export const postDesk = {
  list: () => call("GET", "/teacher/posts", ownPostsResponseSchema),
  get: (id: string) => find(path(id), ownPostResponseSchema),
  create: (body: SavePostBody): Promise<OwnPost> =>
    call("POST", "/teacher/posts", ownPostResponseSchema, body),
  save: (id: string, body: SavePostBody) => call("PUT", path(id), ownPostResponseSchema, body),
  remove: (id: string) => call("DELETE", path(id), removedSchema),
};

/** Chỉ để quyết định có hiện đường vào phần viết bài hay không; API tự kiểm tra quyền. */
export const canPost = (roles: RoleCode[]) =>
  roles.includes("content_editor") || roles.includes("admin");

/** Ai gỡ được bình luận của người khác thì cũng xem được hàng chờ báo cáo. */
export const canModerate = (roles: RoleCode[]) =>
  roles.some((r) => r === "teacher" || r === "content_editor" || r === "support" || r === "admin");

export const REPORT_REASONS: Record<ReportReason, string> = {
  rude: "Nói tục, xúc phạm",
  bully: "Trêu chọc, bắt nạt",
  contact: "Xin thông tin riêng, rủ gặp",
  answer: "Lộ đáp án",
  spam: "Quảng cáo, không liên quan",
};

export const POST_KINDS: Record<PostKind, string> = {
  news: "Thông báo",
  tip: "Mẹo học",
  event: "Sự kiện",
};
export const POST_SORTS: Record<PostSort, string> = {
  new: "Mới đăng",
  top: "Nổi bật",
  active: "Vừa bình luận",
};
