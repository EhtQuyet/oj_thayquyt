import type { ShareAction, ShareStatus } from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { and, eq, ne, or, type SQL } from "drizzle-orm";
import type { AuthUser } from "../auth/sessions.ts";
import { isPublisher } from "../courses/workflow.ts";

/**
 * Bộ tự luyện và tài liệu ra trước học sinh cả trang nên qua đúng một cửa với khoá học:
 * giáo viên gửi duyệt, người duyệt nội dung mở.
 */
export const nextShare = (action: ShareAction, user: AuthUser): ShareStatus =>
  action === "close" ? "private" : isPublisher(user) ? "open" : "review";

/** Giáo viên sửa thứ đang mở thì phải duyệt lại, để thứ học sinh thấy luôn là thứ đã được đọc. */
export const shareAfterEdit = (share: string, user: AuthUser): ShareStatus =>
  share === "open" && !isPublisher(user) ? "review" : (share as ShareStatus);

/** Của mình thì luôn thấy. Người duyệt thấy thêm những thứ người khác đã gửi. */
export const visibleTo = (
  table: typeof schema.quizzes | typeof schema.documents,
  user: AuthUser,
): SQL | undefined => {
  const own = eq(table.createdBy, user.id);
  return isPublisher(user) ? or(own, ne(table.share, "private")) : own;
};
/**
 * Câu lấy dùng lại được trong ngân hàng: bộ thấy được, cộng với bộ đã mở cho cả trang của người soạn
 * khác. Bộ riêng của người khác thì không ai lấy được.
 */
export const bankVisible = (user: AuthUser) =>
  or(visibleTo(schema.quizzes, user), eq(schema.quizzes.share, "open"));
export const oneVisible = (
  table: typeof schema.quizzes | typeof schema.documents,
  id: string,
  user: AuthUser,
) => and(eq(table.id, id), visibleTo(table, user));
