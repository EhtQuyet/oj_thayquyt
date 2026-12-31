import type { CourseAction, CourseStatus, RoleCode } from "@thayquyt/contracts";
import type { AuthUser } from "../auth/sessions.ts";
import { AppError } from "../errors.ts";

export const AUTHORS = ["teacher", "content_editor", "admin"] satisfies RoleCode[];
export const PUBLISHERS = ["content_editor", "admin"] satisfies RoleCode[];

/** Người duyệt thấy và sửa được mọi khoá. Giáo viên chỉ làm việc trên khoá của mình. */
export const isPublisher = (user: AuthUser) =>
  user.roles.some((r) => PUBLISHERS.some((p) => p === r));

export const NEXT_STATUS: Record<CourseAction, CourseStatus> = {
  submit: "review",
  withdraw: "draft",
  reject: "draft",
  publish: "published",
  archive: "archived",
  restore: "draft",
};

/** Đang chờ duyệt thì khoá nội dung, để thứ được xuất bản đúng là thứ người duyệt đã đọc. */
export const isEditable = (status: CourseStatus) => status === "draft" || status === "published";

export function allowedActions(
  status: CourseStatus,
  { publisher, owner }: { publisher: boolean; owner: boolean },
): CourseAction[] {
  switch (status) {
    case "draft":
      return [publisher ? "publish" : "submit", "archive"];
    case "review":
      return [
        ...(publisher ? (["publish"] as const) : []),
        ...(owner ? (["withdraw"] as const) : (["reject"] as const)),
      ];
    case "published":
      return ["archive"];
    case "archived":
      return ["restore"];
  }
}

/** Kiểm tra bước chuyển trên dòng đã khoá và trả về trạng thái trước, sau. */
export function startTransition(
  row: { status: string; createdBy: string },
  action: CourseAction,
  user: AuthUser,
) {
  const before = row.status as CourseStatus;
  const allowed = allowedActions(before, {
    publisher: isPublisher(user),
    owner: row.createdBy === user.id,
  });
  if (!allowed.includes(action)) {
    throw new AppError(
      409,
      "INVALID_TRANSITION",
      "Nội dung vừa đổi trạng thái hoặc bạn không được làm việc này. Tải lại trang để xem.",
    );
  }
  return { before, status: NEXT_STATUS[action] };
}
