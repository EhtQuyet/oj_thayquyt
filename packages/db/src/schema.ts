/**
 * Identity, RBAC, danh mục gốc, khoá học, bài tập, audit và outbox (docs/04 mục 2, 3, 5, 10).
 * Bảng của module khác thêm bằng migration khi làm module đó. guardian_consents chờ chốt pháp lý.
 */
import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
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
    status: text("status").notNull().default("active"),
    emailVerifiedAt: at("email_verified_at"),
    lastLoginAt: at("last_login_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [check("users_status_check", sql`${t.status} in ('active', 'suspended', 'deleted')`)],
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
    check("user_action_tokens_purpose_check", sql`${t.purpose} in ('reset_password')`),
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

/** Bản đang soạn. Học sinh chỉ thấy bản chụp mà publishedVersionId trỏ tới. */
export const courses = pgTable(
  "courses",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    summary: text("summary").notNull().default(""),
    description: text("description").notNull().default(""),
    outcomes: text("outcomes").array().notNull().default([]),
    educationLevelId: uuid("education_level_id")
      .notNull()
      .references(() => educationLevels.id),
    language: text("language"),
    difficulty: text("difficulty").notNull(),
    status: text("status").notNull().default("draft"),
    reviewNote: text("review_note"),
    publishedVersionId: uuid("published_version_id").references(
      (): AnyPgColumn => courseVersions.id,
    ),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index().on(t.createdBy),
    index().on(t.publishedVersionId),
    check("courses_status_check", sql`${t.status} in ('draft', 'review', 'published', 'archived')`),
    check("courses_language_check", sql`${t.language} in ('scratch', 'cpp', 'python')`),
    check(
      "courses_difficulty_check",
      sql`${t.difficulty} in ('basic', 'intermediate', 'advanced')`,
    ),
  ],
);

/** Bản chụp bất biến, tạo mỗi lần xuất bản. Cũng là lịch sử nội dung (FR-04.5). */
export const courseVersions = pgTable(
  "course_versions",
  {
    id: id(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id),
    version: integer("version").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    /** Tên và tóm tắt đã bỏ dấu, để gõ không dấu vẫn tìm được. */
    searchText: text("search_text").notNull(),
    educationLevelId: uuid("education_level_id")
      .notNull()
      .references(() => educationLevels.id),
    language: text("language"),
    difficulty: text("difficulty").notNull(),
    lessonCount: integer("lesson_count").notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    contentJson: jsonb("content_json").notNull(),
    publishedBy: uuid("published_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [unique().on(t.courseId, t.version)],
);

/** Chương và bài bị xoá chỉ đánh dấu, vì bản đã xuất bản và tiến độ học vẫn trỏ tới. */
export const courseModules = pgTable(
  "course_modules",
  {
    id: id(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id),
    title: text("title").notNull(),
    sortOrder: integer("sort_order").notNull(),
    removedAt: at("removed_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.courseId)],
);

export const lessons = pgTable(
  "lessons",
  {
    id: id(),
    moduleId: uuid("module_id")
      .notNull()
      .references(() => courseModules.id),
    title: text("title").notNull(),
    lessonType: text("lesson_type").notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    contentJson: jsonb("content_json").notNull(),
    sortOrder: integer("sort_order").notNull(),
    removedAt: at("removed_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index().on(t.moduleId),
    check("lessons_type_check", sql`${t.lessonType} in ('theory', 'practice')`),
  ],
);

export const enrollments = pgTable(
  "enrollments",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id),
    enrolledAt: at("enrolled_at").notNull().defaultNow(),
    /** Lần đầu xong hết bài. Khoá thêm bài mới sau đó thì vẫn giữ. */
    completedAt: at("completed_at"),
  },
  (t) => [unique().on(t.userId, t.courseId), index().on(t.courseId)],
);

/** Không có dòng nào nghĩa là chưa mở bài. */
export const lessonProgress = pgTable(
  "lesson_progress",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id),
    // Bài không bao giờ chuyển sang khoá khác nên lưu sẵn để đọc nhanh.
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id),
    status: text("status").notNull(),
    startedAt: at("started_at").notNull().defaultNow(),
    completedAt: at("completed_at"),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique().on(t.userId, t.lessonId),
    index().on(t.userId, t.courseId),
    check("lesson_progress_status_check", sql`${t.status} in ('in_progress', 'completed')`),
  ],
);

/** Phần giống nhau giữa bài đang soạn và bản đã xuất bản. */
const problemContent = () => ({
  title: text("title").notNull(),
  difficulty: text("difficulty").notNull(),
  languages: text("languages").array().notNull(),
  timeLimitMs: integer("time_limit_ms").notNull(),
  memoryLimitMb: integer("memory_limit_mb").notNull(),
  allowCustomRun: boolean("allow_custom_run").notNull(),
  /** Đề bài và ví dụ: phần được phép cho học sinh xem. */
  statementJson: jsonb("statement_json").notNull(),
  /** Test ẩn. Tách riêng cột để truy vấn công khai không vô tình đọc phải. */
  testGroupsJson: jsonb("test_groups_json").notNull(),
});

/** Bản đang soạn. Học sinh chỉ thấy bản chụp mà publishedVersionId trỏ tới. */
export const problems = pgTable(
  "problems",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    ...problemContent(),
    status: text("status").notNull().default("draft"),
    reviewNote: text("review_note"),
    publishedVersionId: uuid("published_version_id").references(
      (): AnyPgColumn => problemVersions.id,
    ),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index().on(t.createdBy),
    index().on(t.publishedVersionId),
    check(
      "problems_status_check",
      sql`${t.status} in ('draft', 'review', 'published', 'archived')`,
    ),
    check(
      "problems_difficulty_check",
      sql`${t.difficulty} in ('basic', 'intermediate', 'advanced')`,
    ),
  ],
);

/** Bản chụp bất biến. Bài nộp sẽ trỏ tới đây để luôn biết đã chấm bằng bộ test nào. */
export const problemVersions = pgTable(
  "problem_versions",
  {
    id: id(),
    problemId: uuid("problem_id")
      .notNull()
      .references(() => problems.id),
    version: integer("version").notNull(),
    ...problemContent(),
    searchText: text("search_text").notNull(),
    publishedBy: uuid("published_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [unique().on(t.problemId, t.version)],
);
