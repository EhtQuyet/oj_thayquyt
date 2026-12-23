import type { CourseAction, CourseStatus, RoleCode } from "@thayquyt/contracts";
import type { AuthUser } from "../auth/sessions.ts";

export const AUTHORS = ["teacher", "content_editor", "admin"] satisfies RoleCode[];
const PUBLISHERS: string[] = ["content_editor", "admin"] satisfies RoleCode[];

/** Người duyệt thấy và sửa được mọi khoá. Giáo viên chỉ làm việc trên khoá của mình. */
export const isPublisher = (user: AuthUser) => user.roles.some((r) => PUBLISHERS.includes(r));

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
