import { z } from "zod";
import { imageLinkSchema } from "./files.ts";
import { roleCodeSchema } from "./auth.ts";
import { levelRef } from "./courses.ts";
import { id, text } from "./fields.ts";

export const accountStatusSchema = z.enum(["active", "suspended", "deleted"]);
export type AccountStatus = z.infer<typeof accountStatusSchema>;

const page = z.coerce.number().int().min(1).max(10_000).default(1);
const pageMeta = z.object({
  page: z.number().int(),
  pageSize: z.number().int(),
  total: z.number().int(),
});

export const userListQuerySchema = z.object({
  /** Một phần tên, email hoặc tên tài khoản. */
  q: z.string().trim().max(100).optional(),
  role: roleCodeSchema.optional(),
  status: accountStatusSchema.optional(),
  page,
});

export const adminUserSchema = z.object({
  id: z.uuid(),
  email: z.string().nullable(),
  username: z.string().nullable().default(null),
  displayName: z.string(),
  status: accountStatusSchema,
  roles: z.array(roleCodeSchema),
  createdAt: z.string(),
  lastLoginAt: z.string().nullable(),
  avatar: imageLinkSchema,
});
export type AdminUser = z.infer<typeof adminUserSchema>;
export const userListResponseSchema = z.object({ data: z.array(adminUserSchema), meta: pageMeta });

/** Việc người đang xem được làm với tài khoản này. */
export const userActionSchema = z.enum([
  "suspend",
  "restore",
  "roles",
  "adjust_xp",
  "send_reset",
  "clear_nickname",
  "clear_avatar",
  "erase",
]);
export type UserAction = z.infer<typeof userActionSchema>;

export const adminUserDetailSchema = adminUserSchema.extend({
  emailVerified: z.boolean(),
  student: z
    .object({
      educationLevel: levelRef,
      grade: z.number().int().nullable(),
      publicNickname: z.string().nullable(),
      showOnLeaderboard: z.boolean(),
    })
    .nullable(),
  xp: z.number().int(),
  actions: z.array(userActionSchema),
});
export type AdminUserDetail = z.infer<typeof adminUserDetailSchema>;
export const adminUserResponseSchema = z.object({ data: adminUserDetailSchema });

const reason = text(200).min(5, "Ghi rõ lý do để người sau đọc nhật ký còn hiểu");
export const setStatusBodySchema = z.object({
  status: accountStatusSchema.exclude(["deleted"]),
  reason,
});
export type SetStatusBody = z.input<typeof setStatusBodySchema>;
export const setStatusInputSchema = setStatusBodySchema.extend({ id });

export const setRolesBodySchema = z.object({
  roles: z.array(roleCodeSchema).min(1, "Chọn ít nhất một vai trò").max(6),
});
export type SetRolesBody = z.infer<typeof setRolesBodySchema>;
export const setRolesInputSchema = setRolesBodySchema.extend({ id });

export const auditListQuerySchema = z.object({
  /** Loại bị tác động, ví dụ "course" gồm mọi việc trên khoá học. */
  group: z
    .string()
    .regex(/^[a-z_]{1,40}$/)
    .optional(),
  /** Chỉ xem nhật ký của một tài khoản: việc người đó làm và việc làm với tài khoản đó. */
  user: z.uuid().optional(),
  page,
});
export const auditEntrySchema = z.object({
  id: z.uuid(),
  action: z.string(),
  actor: z.object({ id: z.uuid(), displayName: z.string() }).nullable(),
  resourceType: z.string(),
  resourceId: z.string().nullable(),
  /** Tên của thứ bị tác động, null khi không tra được. */
  resourceName: z.string().nullable(),
  before: z.unknown(),
  after: z.unknown(),
  createdAt: z.string(),
});
export type AuditEntry = z.infer<typeof auditEntrySchema>;
export const auditListResponseSchema = z.object({
  data: z.array(auditEntrySchema),
  meta: pageMeta,
});
