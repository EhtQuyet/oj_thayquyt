import {
  addCommentInputSchema,
  commentListQuerySchema,
  COMMENTS_PER_MINUTE,
  handleReportInputSchema,
  idInputSchema,
  likeInputSchema,
  LIKES_PER_MINUTE,
  postListQuerySchema,
  reportCommentInputSchema,
  REPORTS_PER_HOUR,
  savePostBodySchema,
  savePostInputSchema,
} from "@thayquyt/contracts";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import {
  addComment,
  handleReport,
  listComments,
  listReported,
  MODERATORS,
  recentComments,
  removeComment,
  reportComment,
} from "../community/comments.ts";
import {
  createPost,
  POST_ROLES,
  postReader,
  removePost,
  savePost,
  setLike,
} from "../community/posts.ts";
import { enforceLimit } from "../rate-limit.ts";

/** Bảng tin, lượt thích và bình luận. Khách đọc được bài viết, bình luận thì phải đăng nhập. */
export function communityService(deps: Dependencies): ServiceSchema {
  const { db, limiter, storage } = deps;
  const defineAction = actionFactory(deps);
  const reader = postReader(db, storage);
  return {
    name: "community",
    actions: {
      posts: defineAction({
        access: "anyone",
        input: postListQuerySchema,
        handler: ({ input, user }) => reader.list(user, input),
      }),
      post: defineAction({
        access: "anyone",
        input: idInputSchema,
        handler: async ({ input, user }) => ({ data: await reader.get(user, input.id) }),
      }),
      like: defineAction({
        access: "user",
        input: likeInputSchema,
        async handler({ input: { id, liked }, user }) {
          await enforceLimit(limiter, `like:${user.id}`, LIKES_PER_MINUTE, 60);
          return { data: await setLike(db, id, user.id, liked) };
        },
      }),

      comments: defineAction({
        access: "user",
        input: commentListQuerySchema,
        handler: ({ input, user }) => listComments(db, storage, user, input),
      }),
      recent: defineAction({
        access: "user",
        handler: async ({ user }) => ({ data: await recentComments(db, storage, user) }),
      }),
      comment: defineAction({
        access: "user",
        input: addCommentInputSchema,
        async handler({ input, user, meta }) {
          await enforceLimit(limiter, `comment:${user.id}`, COMMENTS_PER_MINUTE, 60);
          const data = await addComment(db, storage, user, input);
          meta.$statusCode = 201;
          return { data };
        },
      }),
      removeComment: defineAction({
        access: "user",
        input: idInputSchema,
        async handler({ input, user }) {
          await removeComment(db, user, input.id);
          return { data: { id: input.id } };
        },
      }),

      reportComment: defineAction({
        access: "user",
        input: reportCommentInputSchema,
        async handler({ input, user }) {
          await enforceLimit(limiter, `report:${user.id}`, REPORTS_PER_HOUR, 3600);
          await reportComment(db, user, input);
          return { data: { id: input.id } };
        },
      }),
      reported: defineAction({
        access: MODERATORS,
        handler: async ({ user }) => ({ data: await listReported(db, storage, user) }),
      }),
      handleReport: defineAction({
        access: MODERATORS,
        input: handleReportInputSchema,
        async handler({ input, user }) {
          await handleReport(db, user, input);
          return { data: await listReported(db, storage, user) };
        },
      }),

      ownPosts: defineAction({
        access: POST_ROLES,
        handler: async () => ({ data: await reader.listOwn() }),
      }),
      ownPost: defineAction({
        access: POST_ROLES,
        input: idInputSchema,
        handler: async ({ input }) => ({ data: await reader.getOwn(input.id) }),
      }),
      createPost: defineAction({
        access: POST_ROLES,
        input: savePostBodySchema,
        async handler({ input, user, meta }) {
          const id = await createPost(db, user, input);
          meta.$statusCode = 201;
          return { data: await reader.getOwn(id) };
        },
      }),
      savePost: defineAction({
        access: POST_ROLES,
        input: savePostInputSchema,
        async handler({ input: { id, ...content }, user }) {
          await savePost(db, user, id, content);
          return { data: await reader.getOwn(id) };
        },
      }),
      removePost: defineAction({
        access: POST_ROLES,
        input: idInputSchema,
        async handler({ input, user }) {
          await removePost(db, user, input.id);
          return { data: { id: input.id } };
        },
      }),
    },
  };
}
