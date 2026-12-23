/**
 * Phase 0: identity, RBAC, danh mục gốc, audit và outbox (docs/04 mục 2, 3, 10).
 * Bảng của module khác thêm bằng migration khi làm module đó. guardian_consents chờ chốt pháp lý.
 */
import { sql } from "drizzle-orm";
import {
  check,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

const citext = customType<{ data: string }>({ dataType: () => "citext" });
const at = (name: string) => timestamp(name, { withTimezone: true });
const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => at("created_at").notNull().defaultNow();
const updatedAt = () =>
  at("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const educationLevels = pgTable("education_levels", {
  id: id(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull(),
});

export const subjects = pgTable("subjects", {
  id: id(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
});

export const users = pgTable(
  "users",
  {
    id: id(),
    email: citext("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    displayName: text("display_name").notNull(),
    avatarUrl: text("avatar_url"),
    status: text("status").notNull().default("pending_verification"),
    emailVerifiedAt: at("email_verified_at"),
    lastLoginAt: at("last_login_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check(
      "users_status_check",
      sql`${t.status} in ('pending_verification', 'active', 'suspended', 'deleted')`,
    ),
  ],
);

export const studentProfiles = pgTable("student_profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id),
  educationLevelId: uuid("education_level_id")
    .notNull()
    .references(() => educationLevels.id),
  grade: integer("grade"),
  publicNickname: text("public_nickname"),
  ageGroup: text("age_group"),
  birthYear: integer("birth_year"),
  // Mặc định riêng tư vì phần lớn người dùng là trẻ em (docs/08 mục 4).
  profileVisibility: text("profile_visibility").notNull().default("private"),
  learningGoal: text("learning_goal"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const teacherProfiles = pgTable("teacher_profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id),
  bio: text("bio"),
  expertise: text("expertise"),
  approvalStatus: text("approval_status").notNull().default("pending"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const roles = pgTable("roles", {
  id: id(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
});

export const permissions = pgTable("permissions", {
  id: id(),
  code: text("code").notNull().unique(),
  description: text("description"),
});

export const userRoles = pgTable(
  "user_roles",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.roleId] }), index().on(t.roleId)],
);

export const rolePermissions = pgTable(
  "role_permissions",
  {
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id),
    permissionId: uuid("permission_id")
      .notNull()
      .references(() => permissions.id),
  },
  (t) => [primaryKey({ columns: [t.roleId, t.permissionId] }), index().on(t.permissionId)],
);

export const refreshSessions = pgTable(
  "refresh_sessions",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    tokenHash: text("token_hash").notNull().unique(),
    // Token ngay trước lần xoay gần nhất: dùng lại nó là dấu hiệu bị đánh cắp.
    previousTokenHash: text("previous_token_hash"),
    rotatedAt: at("rotated_at"),
    expiresAt: at("expires_at").notNull(),
    revokedAt: at("revoked_at"),
    deviceLabel: text("device_label"),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.userId), index().on(t.previousTokenHash)],
);

export const userActionTokens = pgTable(
  "user_action_tokens",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    purpose: text("purpose").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: at("expires_at").notNull(),
    usedAt: at("used_at"),
    createdAt: createdAt(),
  },
  (t) => [
    index().on(t.userId, t.purpose),
    check(
      "user_action_tokens_purpose_check",
      sql`${t.purpose} in ('verify_email', 'reset_password')`,
    ),
  ],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: id(),
    actorUserId: uuid("actor_user_id").references(() => users.id),
    action: text("action").notNull(),
    resourceType: text("resource_type").notNull(),
    resourceId: text("resource_id"),
    beforeJson: jsonb("before_json"),
    afterJson: jsonb("after_json"),
    ipHash: text("ip_hash"),
    createdAt: createdAt(),
  },
  (t) => [
    index().on(t.resourceType, t.resourceId, t.createdAt),
    index().on(t.actorUserId, t.createdAt),
  ],
);

export const outboxEvents = pgTable(
  "outbox_events",
  {
    id: id(),
    aggregateType: text("aggregate_type").notNull(),
    aggregateId: text("aggregate_id").notNull(),
    eventType: text("event_type").notNull(),
    payloadJson: jsonb("payload_json").notNull(),
    attempts: integer("attempts").notNull().default(0),
    availableAt: at("available_at").notNull().defaultNow(),
    publishedAt: at("published_at"),
    createdAt: createdAt(),
  },
  (t) => [
    index("outbox_events_unpublished_idx")
      .on(t.availableAt)
      .where(sql`${t.publishedAt} is null`),
  ],
);
