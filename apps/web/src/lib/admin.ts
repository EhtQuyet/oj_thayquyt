import {
  type AccountStatus,
  type AdjustXpBody,
  adminUserResponseSchema,
  auditListResponseSchema,
  type EraseUserBody,
  judgeMonitorResponseSchema,
  platformReportResponseSchema,
  type RoleCode,
  type SetRolesBody,
  type SetStatusBody,
  userListResponseSchema,
} from "@thayquyt/contracts";
import type { Method } from "./api.ts";
import { authorized } from "./session.ts";

export const judgeRoom = {
  read: async () =>
    (await authorized("/admin/judge", judgeMonitorResponseSchema, { method: "GET" })).data,
  /** Trả về tình trạng mới sau khi đã xếp hàng lại. */
  rejudge: async (id: string) => {
    const path = `/admin/submissions/${id}/rejudge`;
    return (await authorized(path, judgeMonitorResponseSchema, { method: "POST" })).data;
  },
};

export const platformReport = async (days: number) =>
  (await authorized(`/admin/report?days=${days}`, platformReportResponseSchema, { method: "GET" }))
    .data;

export const ROLES: Record<RoleCode, { name: string; can: string }> = {
  student: { name: "Học sinh", can: "Học bài, làm bài, vào lớp." },
  teacher: { name: "Giáo viên", can: "Soạn bài, mở lớp, giao bài, chấm bài." },
  content_editor: { name: "Biên tập nội dung", can: "Duyệt và xuất bản khoá, bài tập." },
  exam_manager: { name: "Quản lý kỳ thi", can: "Mở contest cho mọi tài khoản trên trang." },
  support: { name: "Hỗ trợ", can: "Tìm tài khoản, gửi thư đặt lại mật khẩu, gỡ biệt danh." },
  admin: { name: "Quản trị viên", can: "Làm được mọi việc, kể cả đổi vai trò người khác." },
};
export const ROLE_NAMES = Object.fromEntries(
  Object.entries(ROLES).map(([code, { name }]) => [code, name]),
) as Record<RoleCode, string>;

/** Màu nhãn vai trò, để lướt danh sách thấy ngay ai có quyền cao. Chữ vẫn luôn đi kèm. */
export const ROLE_COLORS: Partial<Record<RoleCode, string>> = {
  teacher: "troi",
  content_editor: "tim",
  support: "vang",
  admin: "do",
};

export const ACCOUNT_STATUSES: Record<AccountStatus, string> = {
  active: "Đang dùng",
  suspended: "Đang khoá",
  deleted: "Đã xoá",
};

/** Người được vào khu tài khoản. Từng việc cụ thể do API trả về trong `actions`. */
export const canSupport = (roles: RoleCode[]) =>
  roles.includes("admin") || roles.includes("support");

const change = async (path: string, method: Method, body?: unknown) =>
  (await authorized(path, adminUserResponseSchema, { method, body })).data;

export const accounts = {
  list: (query: URLSearchParams) =>
    authorized(`/admin/users?${query}`, userListResponseSchema, { method: "GET" }),
  get: (id: string) => change(`/admin/users/${id}`, "GET"),
  setStatus: (id: string, body: SetStatusBody) => change(`/admin/users/${id}/status`, "PUT", body),
  setRoles: (id: string, roles: RoleCode[]) =>
    change(`/admin/users/${id}/roles`, "PUT", { roles } satisfies SetRolesBody),
  adjustXp: (id: string, body: AdjustXpBody) => change(`/admin/users/${id}/xp`, "POST", body),
  sendReset: (id: string) => change(`/admin/users/${id}/reset-mail`, "POST"),
  clearNickname: (id: string) => change(`/admin/users/${id}/nickname`, "DELETE"),
  clearAvatar: (id: string) => change(`/admin/users/${id}/avatar`, "DELETE"),
  erase: (id: string, body: EraseUserBody) => change(`/admin/users/${id}/erase`, "POST", body),
  audit: (query: URLSearchParams) =>
    authorized(`/admin/audit-logs?${query}`, auditListResponseSchema, { method: "GET" }),
};
