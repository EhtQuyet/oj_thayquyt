/**
 * Identity, RBAC, danh mục gốc, khoá học, bài tập, bài nộp, Scratch, lớp học, bài giao, trắc nghiệm,
 * kỳ thi, sổ điểm XP, rating, bảng tin, thông báo, audit và outbox (docs/04 mục 2, 3, 5 tới 10).
 * Bảng của module khác thêm bằng migration khi làm module đó. guardian_consents chờ chốt pháp lý.
 */
import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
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
  /** Không đổi sau khi tạo: mọi nội dung trỏ vào đây. */
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  slug: text("slug").notNull().unique(),
  color: text("color").notNull().default("blue"),
  icon: text("icon").notNull().default("book"),
  mark: text("mark").notNull().default(""),
  coverId: uuid("cover_id").references((): AnyPgColumn => mediaAssets.id),
  sortOrder: integer("sort_order").notNull().default(0),
  open: boolean("open").notNull().default(true),
});

const subjectColumn = () =>
  text("subject")
    .notNull()
    .default("informatics")
    .references(() => subjects.code);
/** null: dùng chung cho cả cấp. */
const gradeCheck = (column: AnyPgColumn) => sql`${column} between 1 and 12`;

export const users = pgTable(
  "users",
  {
    id: id(),
    /** null: tài khoản giáo viên tạo cho học sinh, đăng nhập bằng `username`. */
    email: citext("email").unique(),
    username: citext("username").unique(),
    /** Lớp đã tạo tài khoản này. Chỉ người phụ trách lớp đó cấp lại được mật khẩu. */
    homeClassroomId: uuid("home_classroom_id").references((): AnyPgColumn => classrooms.id, {
      onDelete: "set null",
    }),
    /** Đang dùng mật khẩu người khác cấp: phải đổi xong mới làm được việc khác. */
    mustChangePassword: boolean("must_change_password").notNull().default(false),
    /** null: chỉ vào bằng Google, chưa từng đặt mật khẩu. */
    passwordHash: text("password_hash"),
    /** Mã cố định của tài khoản Google. Email Google đổi được, mã này thì không. */
    googleSubject: text("google_subject").unique(),
    displayName: text("display_name").notNull(),
    avatarUrl: text("avatar_url"),
    /** Ảnh tự tải lên. Mọi người đã đăng nhập đều thấy. */
    avatarId: uuid("avatar_id").references((): AnyPgColumn => mediaAssets.id, {
      onDelete: "set null",
    }),
    status: text("status").notNull().default("active"),
    emailVerifiedAt: at("email_verified_at"),
    /** Có gửi thông báo của lớp qua email không. Email chưa xác nhận thì không gửi. */
    emailNotices: boolean("email_notices").notNull().default(true),
    lastLoginAt: at("last_login_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index().on(t.homeClassroomId),
    check("users_status_check", sql`${t.status} in ('active', 'suspended', 'deleted')`),
    check("users_login_check", sql`${t.email} is not null or ${t.username} is not null`),
    // Không có @ thì không bao giờ lẫn với email lúc đăng nhập.
    check("users_username_check", sql`${t.username}::text ~ '^[a-z][a-z0-9]{1,29}$'`),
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
  // null: em chưa chọn, API tự lấy một màu cố định theo mã tài khoản.
  bugColor: text("bug_color"),
  ageGroup: text("age_group"),
  birthYear: integer("birth_year"),
  // Mặc định hiện trên bảng xếp hạng, em tắt lúc nào cũng được (docs/08 mục 4).
  profileVisibility: text("profile_visibility").notNull().default("public"),
  learningGoal: text("learning_goal"),
  cppPlacement: jsonb("cpp_placement").$type<{
    score: number;
    reviewTopic: string | null;
    assessedAt: string;
  }>(),
  /** Mỗi ngày em tự hẹn làm chừng này việc. */
  dailyGoal: integer("daily_goal").notNull().default(1),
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
      sql`${t.purpose} in ('reset_password', 'verify_email')`,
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
    index().on(t.createdAt.desc()),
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
    subject: subjectColumn(),
    grade: integer("grade"),
    language: text("language"),
    difficulty: text("difficulty").notNull(),
    status: text("status").notNull().default("draft"),
    coverId: uuid("cover_id").references((): AnyPgColumn => mediaAssets.id, {
      onDelete: "set null",
    }),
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
    check("courses_grade_check", gradeCheck(t.grade)),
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
    subject: subjectColumn(),
    grade: integer("grade"),
    language: text("language"),
    difficulty: text("difficulty").notNull(),
    lessonCount: integer("lesson_count").notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    contentJson: jsonb("content_json").notNull(),
    coverId: uuid("cover_id").references((): AnyPgColumn => mediaAssets.id, {
      onDelete: "set null",
    }),
    publishedBy: uuid("published_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [
    unique().on(t.courseId, t.version),
    check("course_versions_grade_check", gradeCheck(t.grade)),
  ],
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
  /** Mã chủ đề, theo topicSchema. */
  topics: text("topics")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  languages: text("languages").array().notNull(),
  timeLimitMs: integer("time_limit_ms").notNull(),
  memoryLimitMb: integer("memory_limit_mb").notNull(),
  allowCustomRun: boolean("allow_custom_run").notNull(),
  /** Cách so đáp án, theo checkerSchema. */
  checkerJson: jsonb("checker_json").notNull().default({ mode: "exact", digits: 6 }),
  /** Lời giải. Tách riêng cột vì chỉ mở cho người đủ điều kiện. */
  solutionJson: jsonb("solution_json").notNull().default({ text: "", cpp17: "", python3: "" }),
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

/** Bài nộp code. Không có cột ngữ cảnh nào nghĩa là luyện tập tự do. */
export const submissions = pgTable(
  "submissions",
  {
    id: id(),
    problemId: uuid("problem_id")
      .notNull()
      .references(() => problems.id),
    problemVersionId: uuid("problem_version_id")
      .notNull()
      .references(() => problemVersions.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    clientRequestId: uuid("client_request_id").notNull(),
    assignmentItemId: uuid("assignment_item_id").references((): AnyPgColumn => assignmentItems.id),
    examAttemptId: uuid("exam_attempt_id").references((): AnyPgColumn => attempts.id),
    contestId: uuid("contest_id").references((): AnyPgColumn => contests.id),
    trialId: uuid("trial_id").references((): AnyPgColumn => trials.id),
    languageCode: text("language_code").notNull(),
    sourceCode: text("source_code").notNull(),
    status: text("status").notNull().default("QUEUED"),
    verdict: text("verdict"),
    score: integer("score"),
    /** Điểm và kết quả từng nhóm test, chỉ gồm phần học sinh được xem. */
    groupResultsJson: jsonb("group_results_json"),
    compileOutput: text("compile_output"),
    executionTimeMs: integer("execution_time_ms"),
    memoryKb: integer("memory_kb"),
    submittedAt: at("submitted_at").notNull().defaultNow(),
    /** Lần vào hàng chờ gần nhất. Khác giờ nộp khi quản trị viên cho chấm lại. */
    queuedAt: at("queued_at").notNull().defaultNow(),
    judgedAt: at("judged_at"),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique().on(t.userId, t.clientRequestId),
    index().on(t.userId, t.submittedAt.desc()),
    // Danh sách bài nộp của người quản lý, mới nhất đứng trước.
    index().on(t.submittedAt.desc(), t.id.desc()),
    // Đếm số người đã thử và đã giải được của từng bài mà không phải mở bảng bài nộp.
    index("submissions_people_index")
      .on(t.problemId, t.userId, t.verdict)
      .where(sql`${t.examAttemptId} is null`),
    index("submissions_waiting_index")
      .on(t.submittedAt)
      .where(sql`${t.status} <> 'FINAL'`),
    index().on(t.assignmentItemId, t.userId),
    index().on(t.examAttemptId),
    // Bảng điểm đọc mọi bài nộp của một contest.
    index()
      .on(t.contestId)
      .where(sql`${t.contestId} is not null`),
    index()
      .on(t.trialId)
      .where(sql`${t.trialId} is not null`),
    check(
      "submissions_context_check",
      sql`num_nonnulls(${t.assignmentItemId}, ${t.examAttemptId}, ${t.contestId}, ${t.trialId}) <= 1`,
    ),
    check("submissions_status_check", sql`${t.status} in ('QUEUED', 'RUNNING', 'FINAL')`),
    check(
      "submissions_final_check",
      sql`(${t.status} = 'FINAL') = (${t.verdict} is not null and ${t.score} is not null)`,
    ),
  ],
);

/** Gợi ý sửa lỗi đã mở cho một bài nộp, để xem lại không tốn thêm lượt hỏi. */
export const submissionHints = pgTable(
  "submission_hints",
  {
    submissionId: uuid("submission_id")
      .notNull()
      .references(() => submissions.id, { onDelete: "cascade" }),
    step: integer("step").notNull(),
    /** `ai` hoặc `guide` (hướng dẫn soạn sẵn). */
    source: text("source").notNull(),
    text: text("text").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.submissionId, t.step] }),
    check("submission_hints_step_check", sql`${t.step} between 1 and 3`),
    check("submission_hints_source_check", sql`${t.source} in ('ai', 'guide')`),
  ],
);

/** Kết quả từng test, để chấm tiếp sau sự cố mà không chạy lại từ đầu, và để xem lại từng test. */
export const submissionTestResults = pgTable(
  "submission_test_results",
  {
    id: id(),
    submissionId: uuid("submission_id")
      .notNull()
      .references(() => submissions.id),
    groupIndex: integer("group_index").notNull(),
    testIndex: integer("test_index").notNull(),
    verdict: text("verdict").notNull(),
    /** Trạng thái gốc của Judge0, để phân loại lại khi chỉnh ngưỡng bộ nhớ (docs/05 mục 7.1). go-judge không có. */
    judge0StatusId: integer("judge0_status_id"),
    executionTimeMs: integer("execution_time_ms"),
    memoryKb: integer("memory_kb"),
    judgedAt: at("judged_at").notNull().defaultNow(),
  },
  (t) => [unique().on(t.submissionId, t.groupIndex, t.testIndex)],
);

const activityContent = () => ({
  title: text("title").notNull(),
  difficulty: text("difficulty").notNull(),
  /** Mục tiêu, các bước, tài liệu và tiêu chí. Học sinh xem được hết. */
  contentJson: jsonb("content_json").notNull(),
});

/** Bản đang soạn. Học sinh chỉ thấy bản chụp mà publishedVersionId trỏ tới. */
export const scratchActivities = pgTable(
  "scratch_activities",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    ...activityContent(),
    status: text("status").notNull().default("draft"),
    reviewNote: text("review_note"),
    publishedVersionId: uuid("published_version_id").references(
      (): AnyPgColumn => scratchActivityVersions.id,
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
      "scratch_activities_status_check",
      sql`${t.status} in ('draft', 'review', 'published', 'archived')`,
    ),
    check(
      "scratch_activities_difficulty_check",
      sql`${t.difficulty} in ('basic', 'intermediate', 'advanced')`,
    ),
  ],
);

/** Bản chụp bất biến, để dự án luôn được chấm theo tiêu chí mà học sinh đã đọc lúc nộp. */
export const scratchActivityVersions = pgTable(
  "scratch_activity_versions",
  {
    id: id(),
    activityId: uuid("activity_id")
      .notNull()
      .references(() => scratchActivities.id),
    version: integer("version").notNull(),
    ...activityContent(),
    searchText: text("search_text").notNull(),
    publishedBy: uuid("published_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [unique().on(t.activityId, t.version)],
);

/** Dự án Scratch đã nộp. Mỗi em có tối đa một dự án đang chờ chấm cho mỗi bài, tính riêng từng bài giao. */
export const scratchSubmissions = pgTable(
  "scratch_submissions",
  {
    id: id(),
    activityId: uuid("activity_id")
      .notNull()
      .references(() => scratchActivities.id),
    activityVersionId: uuid("activity_version_id")
      .notNull()
      .references(() => scratchActivityVersions.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    assignmentItemId: uuid("assignment_item_id").references((): AnyPgColumn => assignmentItems.id),
    projectUrl: text("project_url"),
    assetId: uuid("asset_id").references((): AnyPgColumn => mediaAssets.id),
    note: text("note").notNull(),
    status: text("status").notNull().default("SUBMITTED"),
    submittedAt: at("submitted_at").notNull(),
    /** Điểm từng tiêu chí, theo thứ tự trong phiên bản bài. */
    points: integer("points").array(),
    score: integer("score"),
    feedback: text("feedback"),
    reviewerId: uuid("reviewer_id").references(() => users.id),
    reviewedAt: at("reviewed_at"),
  },
  (t) => [
    uniqueIndex("scratch_submissions_waiting_unique")
      .on(t.activityId, t.userId)
      .where(sql`${t.status} = 'SUBMITTED' and ${t.assignmentItemId} is null`),
    uniqueIndex("scratch_submissions_waiting_item_unique")
      .on(t.assignmentItemId, t.userId)
      .where(sql`${t.status} = 'SUBMITTED' and ${t.assignmentItemId} is not null`),
    index().on(t.userId, t.submittedAt.desc()),
    index().on(t.activityId, t.status, t.submittedAt),
    index().on(t.assetId),
    check(
      "scratch_submissions_project_check",
      sql`num_nonnulls(${t.projectUrl}, ${t.assetId}) = 1`,
    ),
    check("scratch_submissions_status_check", sql`${t.status} in ('SUBMITTED', 'REVIEWED')`),
    check(
      "scratch_submissions_review_check",
      sql`(${t.status} = 'REVIEWED') = (num_nonnulls(${t.points}, ${t.score}, ${t.feedback}, ${t.reviewerId}, ${t.reviewedAt}) = 5)`,
    ),
  ],
);

// ---- Lớp học ----

export const classrooms = pgTable(
  "classrooms",
  {
    id: id(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    subject: subjectColumn(),
    grade: integer("grade"),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => users.id),
    joinCode: text("join_code").notNull().unique(),
    status: text("status").notNull().default("active"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index().on(t.teacherId),
    check("classrooms_grade_check", gradeCheck(t.grade)),
    check("classrooms_status_check", sql`${t.status} in ('active', 'archived')`),
  ],
);

/** Ra khỏi lớp thì giữ dòng ở trạng thái removed, để bài đã nộp không mất chủ. */
export const classroomMembers = pgTable(
  "classroom_members",
  {
    classroomId: uuid("classroom_id")
      .notNull()
      .references(() => classrooms.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    status: text("status").notNull().default("active"),
    joinedAt: at("joined_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.classroomId, t.userId] }),
    index().on(t.userId),
    check("classroom_members_status_check", sql`${t.status} in ('active', 'removed')`),
  ],
);

export const classroomSchedules = pgTable(
  "classroom_schedules",
  {
    id: id(),
    classroomId: uuid("classroom_id")
      .notNull()
      .references(() => classrooms.id),
    title: text("title").notNull(),
    startsAt: at("starts_at").notNull(),
    endsAt: at("ends_at").notNull(),
    timezone: text("timezone").notNull().default("Asia/Ho_Chi_Minh"),
    meetingProvider: text("meeting_provider"),
    /** Chỉ trả cho thành viên và giáo viên của lớp. */
    meetingUrl: text("meeting_url"),
    status: text("status").notNull().default("scheduled"),
    /** Các buổi tạo cùng lúc trong một lịch hằng tuần có chung mã. */
    seriesId: uuid("series_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index().on(t.classroomId, t.startsAt),
    index().on(t.seriesId),
    check("classroom_schedules_status_check", sql`${t.status} in ('scheduled', 'cancelled')`),
    check("classroom_schedules_time_check", sql`${t.endsAt} > ${t.startsAt}`),
    check(
      "classroom_schedules_meeting_check",
      sql`(${t.meetingProvider} is null) = (${t.meetingUrl} is null) and ${t.meetingProvider} in ('meet', 'zoom', 'other')`,
    ),
  ],
);

/** Chưa điểm danh thì không có dòng. */
export const attendance = pgTable(
  "attendance",
  {
    scheduleId: uuid("schedule_id")
      .notNull()
      .references(() => classroomSchedules.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    status: text("status").notNull(),
    markedBy: uuid("marked_by")
      .notNull()
      .references(() => users.id),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ columns: [t.scheduleId, t.userId] }),
    index().on(t.userId),
    check("attendance_status_check", sql`${t.status} in ('present', 'late', 'excused', 'absent')`),
  ],
);

/** Nhận xét của giáo viên trên phiếu tháng gửi gia đình. Bỏ trống thì không có dòng. */
export const slipComments = pgTable(
  "slip_comments",
  {
    classroomId: uuid("classroom_id")
      .notNull()
      .references(() => classrooms.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    /** Theo giờ Việt Nam, dạng 2026-12. */
    month: text("month").notNull(),
    comment: text("comment").notNull(),
    writtenBy: uuid("written_by")
      .notNull()
      .references(() => users.id),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ columns: [t.classroomId, t.userId, t.month] }),
    index().on(t.userId),
    check("slip_comments_month_check", sql`${t.month} ~ '^20[0-9]{2}-(0[1-9]|1[0-2])$'`),
  ],
);

// ---- Trắc nghiệm và kỳ thi ----

const revealCheck = (column: AnyPgColumn) => sql`${column} in ('submit', 'closed', 'never')`;

/** Bộ câu hỏi của một giáo viên. Sửa thoải mái: mỗi lượt làm giữ bản chụp riêng. */
const shareCheck = (column: AnyPgColumn) => sql`${column} in ('private', 'review', 'open')`;

export const quizzes = pgTable(
  "quizzes",
  {
    id: id(),
    title: text("title").notNull(),
    subject: subjectColumn(),
    grade: integer("grade"),
    questionsJson: jsonb("questions_json").notNull().default([]),
    durationMinutes: integer("duration_minutes"),
    reveal: text("reveal").notNull().default("submit"),
    shuffle: boolean("shuffle").notNull().default(false),
    /** Mở cho học sinh cả trang tự luyện hay chưa. */
    share: text("share").notNull().default("private"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index().on(t.createdBy),
    check("quizzes_grade_check", gradeCheck(t.grade)),
    check("quizzes_reveal_check", revealCheck(t.reveal)),
    check("quizzes_share_check", shareCheck(t.share)),
  ],
);

/** Câu hỏi đã có người đọc kỹ và cho đạt. Câu bị sửa thì dấu vân tay lệch, phải đọc lại. */
export const questionChecks = pgTable(
  "question_checks",
  {
    quizId: uuid("quiz_id")
      .notNull()
      .references(() => quizzes.id, { onDelete: "cascade" }),
    questionId: uuid("question_id").notNull(),
    stamp: text("stamp").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.quizId, t.questionId] }), index().on(t.userId)],
);

export const exams = pgTable(
  "exams",
  {
    id: id(),
    classroomId: uuid("classroom_id")
      .notNull()
      .references(() => classrooms.id),
    title: text("title").notNull(),
    instructions: text("instructions").notNull().default(""),
    startsAt: at("starts_at"),
    endsAt: at("ends_at"),
    durationMinutes: integer("duration_minutes").notNull().default(45),
    questionsJson: jsonb("questions_json").notNull().default([]),
    reveal: text("reveal").notNull().default("closed"),
    shuffle: boolean("shuffle").notNull().default(false),
    status: text("status").notNull().default("draft"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index().on(t.classroomId),
    check("exams_status_check", sql`${t.status} in ('draft', 'published')`),
    check("exams_reveal_check", revealCheck(t.reveal)),
    check("exams_time_check", sql`${t.endsAt} > ${t.startsAt}`),
    check(
      "exams_published_check",
      sql`${t.status} = 'draft' or num_nonnulls(${t.startsAt}, ${t.endsAt}) = 2`,
    ),
  ],
);

export const examProblems = pgTable(
  "exam_problems",
  {
    examId: uuid("exam_id")
      .notNull()
      .references(() => exams.id),
    problemId: uuid("problem_id")
      .notNull()
      .references(() => problems.id),
    points: integer("points").notNull(),
    sortOrder: integer("sort_order").notNull(),
  },
  (t) => [primaryKey({ columns: [t.examId, t.problemId] })],
);

/** Cuộc thi code có bảng điểm, mở cho nhiều lớp hoặc cho mọi người đã đăng nhập. */
export const contests = pgTable(
  "contests",
  {
    id: id(),
    title: text("title").notNull(),
    instructions: text("instructions").notNull().default(""),
    startsAt: at("starts_at"),
    endsAt: at("ends_at"),
    scoring: text("scoring").notNull().default("ioi"),
    /** Không dùng nữa: từ 25/12/2026 bảng điểm luôn hiện trực tiếp. */
    board: text("board").notNull().default("live"),
    audience: text("audience").notNull().default("classes"),
    /** Đang thi vẫn ghi tên được. false thì hết nhận từ giờ bắt đầu. */
    lateJoin: boolean("late_join").notNull().default(true),
    status: text("status").notNull().default("draft"),
    /** Lúc đã tính rating xong. Mỗi contest chỉ tính một lần. */
    ratedAt: at("rated_at"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index().on(t.createdBy),
    index().on(t.startsAt.desc()),
    check("contests_scoring_check", sql`${t.scoring} in ('ioi', 'icpc')`),
    check("contests_board_check", sql`${t.board} in ('live', 'after')`),
    check("contests_audience_check", sql`${t.audience} in ('classes', 'public')`),
    check("contests_status_check", sql`${t.status} in ('draft', 'published')`),
    check("contests_time_check", sql`${t.endsAt} > ${t.startsAt}`),
    check(
      "contests_published_check",
      sql`${t.status} = 'draft' or num_nonnulls(${t.startsAt}, ${t.endsAt}) = 2`,
    ),
  ],
);

export const contestClassrooms = pgTable(
  "contest_classrooms",
  {
    contestId: uuid("contest_id")
      .notNull()
      .references(() => contests.id),
    classroomId: uuid("classroom_id")
      .notNull()
      .references(() => classrooms.id),
  },
  (t) => [primaryKey({ columns: [t.contestId, t.classroomId] }), index().on(t.classroomId)],
);

export const contestProblems = pgTable(
  "contest_problems",
  {
    contestId: uuid("contest_id")
      .notNull()
      .references(() => contests.id),
    problemId: uuid("problem_id")
      .notNull()
      .references(() => problems.id),
    points: integer("points").notNull(),
    sortOrder: integer("sort_order").notNull(),
  },
  (t) => [primaryKey({ columns: [t.contestId, t.problemId] })],
);

export const contestParticipants = pgTable(
  "contest_participants",
  {
    contestId: uuid("contest_id")
      .notNull()
      .references(() => contests.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    /** Số báo danh: tên trên bảng điểm của em không bật biệt danh công khai. */
    seat: integer("seat").notNull(),
    joinedAt: at("joined_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.contestId, t.userId] }),
    unique().on(t.contestId, t.seat),
    index().on(t.userId),
  ],
);

/** Đề thi các năm, ghép từ những bài code đang mở. */
export const papers = pgTable(
  "papers",
  {
    id: id(),
    title: text("title").notNull(),
    kind: text("kind").notNull(),
    year: integer("year").notNull(),
    /** Nơi ra đề, để trống được. */
    place: text("place").notNull().default(""),
    durationMinutes: integer("duration_minutes").notNull().default(150),
    instructions: text("instructions").notNull().default(""),
    status: text("status").notNull().default("draft"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index().on(t.year.desc()),
    check(
      "papers_kind_check",
      sql`${t.kind} in ('thcs', 'chuyen', 'thpt', 'quocgia', 'tre', 'olympic', 'khac')`,
    ),
    check("papers_status_check", sql`${t.status} in ('draft', 'published')`),
    check("papers_duration_check", sql`${t.durationMinutes} > 0`),
  ],
);

export const paperProblems = pgTable(
  "paper_problems",
  {
    paperId: uuid("paper_id")
      .notNull()
      .references(() => papers.id),
    problemId: uuid("problem_id")
      .notNull()
      .references(() => problems.id),
    points: integer("points").notNull(),
    sortOrder: integer("sort_order").notNull(),
  },
  (t) => [primaryKey({ columns: [t.paperId, t.problemId] }), index().on(t.problemId)],
);

/** Lượt thi thử một đề. Mỗi người chỉ có một lượt còn giờ, API khoá dòng tài khoản để giữ luật này. */
export const trials = pgTable(
  "trials",
  {
    id: id(),
    paperId: uuid("paper_id")
      .notNull()
      .references(() => papers.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    startedAt: at("started_at").notNull().defaultNow(),
    deadlineAt: at("deadline_at").notNull(),
    /** Lúc bấm kết thúc sớm. null mà đã qua hạn là hết giờ. */
    finishedAt: at("finished_at"),
    /** Bài và điểm lúc bắt đầu, để sửa đề sau đó không đổi kết quả cũ. */
    problemsJson: jsonb("problems_json").$type<{ id: string; points: number }[]>().notNull(),
  },
  (t) => [
    index().on(t.userId, t.startedAt.desc()),
    index().on(t.paperId),
    check("trials_time_check", sql`${t.deadlineAt} > ${t.startedAt}`),
  ],
);

/** Rating thay đổi sau từng contest. Rating hiện tại là `after` của dòng mới nhất. */
export const ratingChanges = pgTable(
  "rating_changes",
  {
    contestId: uuid("contest_id")
      .notNull()
      .references(() => contests.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    rank: integer("rank").notNull(),
    /** Số người có nộp bài, chỉ những người này được tính. */
    players: integer("players").notNull(),
    before: integer("before").notNull(),
    after: integer("after").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.contestId, t.userId] }),
    index().on(t.userId, t.createdAt.desc()),
  ],
);

/** Một lượt làm trắc nghiệm được giao hoặc một lượt thi. Câu hỏi là bản chụp lúc bắt đầu. */
export const attempts = pgTable(
  "attempts",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    assignmentItemId: uuid("assignment_item_id").references((): AnyPgColumn => assignmentItems.id),
    examId: uuid("exam_id").references(() => exams.id),
    /** Tự luyện: làm thẳng một bộ câu hỏi đang mở, không qua bài giao. */
    practiceQuizId: uuid("practice_quiz_id").references(() => quizzes.id),
    questionsJson: jsonb("questions_json").notNull(),
    /** Thứ tự câu và đáp án em nhìn thấy; null: theo đề gốc. */
    orderJson: jsonb("order_json"),
    answersJson: jsonb("answers_json").notNull().default({}),
    status: text("status").notNull().default("IN_PROGRESS"),
    startedAt: at("started_at").notNull(),
    deadlineAt: at("deadline_at"),
    savedAt: at("saved_at"),
    submittedAt: at("submitted_at"),
    /** Điểm phần câu hỏi. Điểm bài code tính từ submissions. */
    questionScore: numeric("question_score", { precision: 7, scale: 2, mode: "number" }),
    /** Điểm từng ý và lời nhận xét của các câu tự luận, theo mã câu. */
    gradesJson: jsonb("grades_json").notNull().default({}),
    /** Số câu tự luận em đã làm mà giáo viên chưa chấm. */
    waiting: integer("waiting").notNull().default(0),
    gradedBy: uuid("graded_by").references(() => users.id),
    gradedAt: at("graded_at"),
    /** Lúc các câu sai được đưa vào phần ôn lại; null: chưa, hoặc đáp án chưa được công bố. */
    collectedAt: at("collected_at"),
  },
  (t) => [
    index("attempts_uncollected_index")
      .on(t.userId)
      .where(sql`${t.status} = 'SUBMITTED' and ${t.collectedAt} is null`),
    index().on(t.assignmentItemId, t.userId),
    // Mỗi em chỉ có một lượt đang mở cho một mục, và chỉ một lượt cho cả kỳ thi.
    uniqueIndex("attempts_open_unique")
      .on(t.assignmentItemId, t.userId)
      .where(sql`${t.status} = 'IN_PROGRESS'`),
    uniqueIndex("attempts_exam_unique").on(t.examId, t.userId),
    check("attempts_status_check", sql`${t.status} in ('IN_PROGRESS', 'SUBMITTED')`),
    index().on(t.practiceQuizId, t.userId),
    uniqueIndex("attempts_practice_open_unique")
      .on(t.practiceQuizId, t.userId)
      .where(sql`${t.status} = 'IN_PROGRESS'`),
    check(
      "attempts_context_check",
      sql`num_nonnulls(${t.assignmentItemId}, ${t.examId}, ${t.practiceQuizId}) = 1`,
    ),
    check(
      "attempts_submitted_check",
      sql`(${t.status} = 'SUBMITTED') = (num_nonnulls(${t.submittedAt}, ${t.questionScore}) = 2)`,
    ),
  ],
);

// ---- Bài giao ----

export const assignments = pgTable(
  "assignments",
  {
    id: id(),
    classroomId: uuid("classroom_id")
      .notNull()
      .references(() => classrooms.id),
    title: text("title").notNull(),
    instructions: text("instructions").notNull().default(""),
    opensAt: at("opens_at"),
    dueAt: at("due_at"),
    latePolicy: text("late_policy").notNull().default("accept"),
    maxAttempts: integer("max_attempts"),
    scoringPolicy: text("scoring_policy").notNull().default("best"),
    status: text("status").notNull().default("draft"),
    publishedAt: at("published_at"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index().on(t.classroomId),
    check("assignments_status_check", sql`${t.status} in ('draft', 'published', 'archived')`),
    check("assignments_late_check", sql`${t.latePolicy} in ('block', 'accept')`),
    check("assignments_scoring_check", sql`${t.scoringPolicy} in ('best', 'last')`),
    check("assignments_time_check", sql`${t.dueAt} > ${t.opensAt}`),
  ],
);

export const assignmentItems = pgTable(
  "assignment_items",
  {
    id: id(),
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => assignments.id),
    itemType: text("item_type").notNull(),
    problemId: uuid("problem_id").references(() => problems.id),
    activityId: uuid("activity_id").references(() => scratchActivities.id),
    quizId: uuid("quiz_id").references(() => quizzes.id),
    journeyId: uuid("journey_id").references((): AnyPgColumn => journeyChapters.id),
    prompt: text("prompt").notNull(),
    points: integer("points").notNull(),
    sortOrder: integer("sort_order").notNull(),
  },
  (t) => [
    index().on(t.assignmentId),
    index().on(t.quizId),
    index().on(t.journeyId),
    check(
      "assignment_items_type_check",
      sql`case ${t.itemType}
        when 'problem' then ${t.problemId} is not null and num_nonnulls(${t.activityId}, ${t.quizId}, ${t.journeyId}) = 0
        when 'scratch' then ${t.activityId} is not null and num_nonnulls(${t.problemId}, ${t.quizId}, ${t.journeyId}) = 0
        when 'quiz' then ${t.quizId} is not null and num_nonnulls(${t.problemId}, ${t.activityId}, ${t.journeyId}) = 0
        when 'journey' then ${t.journeyId} is not null and num_nonnulls(${t.problemId}, ${t.activityId}, ${t.quizId}) = 0
        when 'text' then num_nonnulls(${t.problemId}, ${t.activityId}, ${t.quizId}, ${t.journeyId}) = 0
        when 'url' then num_nonnulls(${t.problemId}, ${t.activityId}, ${t.quizId}, ${t.journeyId}) = 0
        when 'file' then num_nonnulls(${t.problemId}, ${t.activityId}, ${t.quizId}, ${t.journeyId}) = 0
        else false end`,
    ),
  ],
);

/** Câu trả lời viết và liên kết. Code, Scratch và trắc nghiệm nằm ở bảng riêng của chúng. */
export const assignmentAnswers = pgTable(
  "assignment_answers",
  {
    id: id(),
    assignmentItemId: uuid("assignment_item_id")
      .notNull()
      .references(() => assignmentItems.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    /** Với mục nộp tệp thì là tên tệp. */
    content: text("content").notNull(),
    assetId: uuid("asset_id").references((): AnyPgColumn => mediaAssets.id),
    submittedAt: at("submitted_at").notNull(),
  },
  (t) => [index().on(t.assignmentItemId, t.userId, t.submittedAt), index().on(t.assetId)],
);

/** Tệp người dùng tải lên. Ruột tệp nằm ở kho S3, ở đây chỉ có thông tin về nó. */
export const mediaAssets = pgTable(
  "media_assets",
  {
    id: id(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id),
    purpose: text("purpose").notNull(),
    objectKey: text("object_key").notNull().unique(),
    originalName: text("original_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    createdAt: createdAt(),
    /** Đã bỏ, chờ xoá khỏi kho. */
    removedAt: at("removed_at"),
  },
  (t) => [
    index().on(t.ownerId),
    check(
      "media_assets_purpose_check",
      sql`${t.purpose} in ('lesson_image', 'lesson_file', 'scratch', 'answer', 'essay', 'avatar', 'course_cover')`,
    ),
  ],
);

/** Tài liệu của từng môn: đề cương, đề thi, phiếu bài tập để tải về. */
export const documents = pgTable(
  "documents",
  {
    id: id(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    subject: subjectColumn(),
    grade: integer("grade"),
    assetId: uuid("asset_id")
      .notNull()
      .references(() => mediaAssets.id),
    share: text("share").notNull().default("private"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index().on(t.subject, t.share),
    index().on(t.createdBy),
    check("documents_grade_check", gradeCheck(t.grade)),
    check("documents_share_check", shareCheck(t.share)),
  ],
);

/** Phần giáo viên thêm vào: điểm sửa tay và lời phê. Điểm tự chấm luôn tính từ bài nộp, không chép ra đây. */
export const assignmentGrades = pgTable(
  "assignment_grades",
  {
    assignmentItemId: uuid("assignment_item_id")
      .notNull()
      .references(() => assignmentItems.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    /** null: dùng điểm tự chấm. */
    score: numeric("score", { precision: 6, scale: 2, mode: "number" }),
    feedback: text("feedback").notNull(),
    gradedBy: uuid("graded_by")
      .notNull()
      .references(() => users.id),
    gradedAt: at("graded_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.assignmentItemId, t.userId] })],
);

export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    type: text("type").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    link: text("link").notNull(),
    readAt: at("read_at"),
    createdAt: createdAt(),
  },
  (t) => [
    index().on(t.userId, t.createdAt.desc()),
    index("notifications_unread_index")
      .on(t.userId)
      .where(sql`${t.readAt} is null`),
  ],
);

// ---- Điểm kinh nghiệm ----

/** Sổ chỉ ghi thêm. Muốn thu hồi thì ghi một dòng âm, không sửa hay xoá dòng cũ. */
export const xpTransactions = pgTable(
  "xp_transactions",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    sourceType: text("source_type").notNull(),
    /** Mã bài học, khoá, bài tập, bài Scratch hoặc lượt làm trắc nghiệm. Rỗng khi điều chỉnh tay. */
    sourceId: uuid("source_id"),
    /** Độ khó lúc được điểm, chỉ có ở bài tập và bài Scratch. */
    difficulty: text("difficulty"),
    points: integer("points").notNull(),
    reason: text("reason").notNull(),
    /** Chặn cộng hai lần cho cùng một việc. */
    idempotencyKey: text("idempotency_key").notNull().unique(),
    createdAt: createdAt(),
  },
  (t) => [
    index().on(t.userId, t.createdAt.desc()),
    index().on(t.createdAt),
    check(
      "xp_transactions_source_check",
      sql`${t.sourceType} in ('lesson', 'course', 'problem', 'scratch', 'quiz', 'quiz_more', 'journey', 'mission', 'adjustment')`,
    ),
    check("xp_transactions_points_check", sql`${t.points} <> 0`),
  ],
);

/**
 * Câu trắc nghiệm em đã được cộng XP. Mỗi câu một lần, kể cả khi làm lại hay gặp lại ở bộ nhân bản,
 * vì bản sao giữ nguyên mã câu. Câu nằm trong JSON của bộ nên không có khoá ngoại.
 */
export const questionAwards = pgTable(
  "question_awards",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    questionId: uuid("question_id").notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.questionId] })],
);

/**
 * Câu trắc nghiệm em từng làm sai và lịch gặp lại. Nội dung câu nằm trong bản chụp đề của `attempt_id`.
 * `step` là số lần ôn đúng liền nhau, đủ ba lần thì `due_on` thành null.
 */
export const questionReviews = pgTable(
  "question_reviews",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    questionId: uuid("question_id").notNull(),
    /** Câu sai ở một bài trắc nghiệm, hoặc ở một ải hành trình. */
    attemptId: uuid("attempt_id").references(() => attempts.id),
    journeyRunId: uuid("journey_run_id").references((): AnyPgColumn => journeyRuns.id),
    subject: subjectColumn(),
    step: integer("step").notNull().default(0),
    dueOn: date("due_on"),
    /** Lần gần nhất em trả lời câu này: lúc nộp bài có câu sai, hoặc lúc ôn. */
    answeredAt: at("answered_at").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.questionId] }),
    index().on(t.userId, t.subject, t.dueOn),
    index().on(t.attemptId),
    index().on(t.journeyRunId),
    check("question_reviews_from_check", sql`num_nonnulls(${t.attemptId}, ${t.journeyRunId}) = 1`),
    check("question_reviews_step_check", sql`${t.step} between 0 and 3`),
    check("question_reviews_due_check", sql`(${t.step} = 3) = (${t.dueOn} is null)`),
  ],
);

// ---- Trò chơi học tập ----

/** Một ván chơi. Câu hỏi giữ nguyên như lúc phát ra để chấm lại ở máy chủ. */
export const gameRounds = pgTable(
  "game_rounds",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    game: text("game").notNull(),
    subject: subjectColumn(),
    grade: integer("grade").notNull(),
    itemsJson: jsonb("items_json").notNull(),
    /** Lần chọn đầu tiên của từng câu, theo mã câu. */
    answersJson: jsonb("answers_json").notNull().default({}),
    startedAt: at("started_at").notNull().defaultNow(),
    /** null: đang chơi hoặc đã bỏ giữa chừng. */
    finishedAt: at("finished_at"),
  },
  (t) => [
    index().on(t.userId, t.finishedAt),
    check("game_rounds_game_check", sql`${t.game} in ('catch', 'pairs', 'frog', 'shop', 'tiles')`),
    check("game_rounds_grade_check", sql`${t.grade} between 1 and 5`),
  ],
);

// ---- Hành trình chinh phục kiến thức ----

/** Một chặng đường của một lớp, ví dụ Phân số lớp 6. */
export const journeyChapters = pgTable(
  "journey_chapters",
  {
    id: id(),
    subject: subjectColumn(),
    grade: integer("grade").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull().default(""),
    /** Mọi ải mở sẵn, em chọn ải nào trước cũng được. */
    freeOrder: boolean("free_order").notNull().default(false),
    /** Mở cho cả trang hay chưa. Chặng riêng của giáo viên thì chỉ lớp được giao thấy. */
    share: text("share").notNull().default("private"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index().on(t.subject, t.share),
    index().on(t.createdBy),
    check("journey_chapters_grade_check", gradeCheck(t.grade)),
    check("journey_chapters_share_check", shareCheck(t.share)),
  ],
);

/** Một ải. Câu hỏi nằm ở một bộ trắc nghiệm, nên soạn và sửa bằng đúng công cụ sẵn có. */
export const journeyLevels = pgTable(
  "journey_levels",
  {
    id: id(),
    chapterId: uuid("chapter_id")
      .notNull()
      .references(() => journeyChapters.id),
    position: integer("position").notNull(),
    kind: text("kind").notNull().default("normal"),
    title: text("title").notNull(),
    goal: text("goal").notNull().default(""),
    /** null: Thần Hộ Môn trộn câu của các ải khác trong chặng. */
    quizId: uuid("quiz_id").references(() => quizzes.id),
  },
  (t) => [
    uniqueIndex().on(t.chapterId, t.position),
    index().on(t.quizId),
    check("journey_levels_kind_check", sql`${t.kind} in ('normal', 'boss')`),
    check("journey_levels_quiz_check", sql`${t.kind} = 'boss' or ${t.quizId} is not null`),
  ],
);

/** Một lượt vượt ải. Giữ bản chụp câu hỏi, và chỗ đang dở để hôm sau chơi tiếp. */
export const journeyRuns = pgTable(
  "journey_runs",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    levelId: uuid("level_id")
      .notNull()
      .references(() => journeyLevels.id),
    questionsJson: jsonb("questions_json").notNull(),
    stateJson: jsonb("state_json").notNull(),
    stars: integer("stars"),
    startedAt: at("started_at").notNull().defaultNow(),
    finishedAt: at("finished_at"),
  },
  (t) => [
    index().on(t.userId, t.levelId),
    index().on(t.levelId),
    uniqueIndex("journey_runs_open_unique")
      .on(t.userId, t.levelId)
      .where(sql`${t.finishedAt} is null`),
    check(
      "journey_runs_finished_check",
      sql`(${t.finishedAt} is null) = (${t.stars} is null) and ${t.stars} between 1 and 3`,
    ),
  ],
);

/** Sổ xu của game: cộng khi chơi và làm nhiệm vụ, trừ khi mua. Số xu của em là tổng `amount`. */
export const coinTransactions = pgTable(
  "coin_transactions",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    sourceType: text("source_type").notNull(),
    amount: integer("amount").notNull(),
    /** Ải nào, món gì, để em tải dữ liệu về đọc vẫn hiểu. */
    reason: text("reason").notNull(),
    /** Chặn cộng hay trừ hai lần cho cùng một việc. */
    idempotencyKey: text("idempotency_key").notNull().unique(),
    createdAt: createdAt(),
  },
  (t) => [
    index().on(t.userId, t.createdAt.desc()),
    check(
      "coin_transactions_source_check",
      sql`${t.sourceType} in ('level', 'task', 'egg', 'food', 'item')`,
    ),
    check(
      "coin_transactions_amount_check",
      sql`case when ${t.sourceType} in ('level', 'task') then ${t.amount} > 0 else ${t.amount} < 0 end`,
    ),
  ],
);

export const pets = pgTable(
  "pets",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    species: text("species").notNull(),
    name: text("name").notNull(),
    /** Điểm lớn, chỉ tăng. Tuổi tính ra từ đây. */
    growth: integer("growth").notNull().default(0),
    /** Bạn đang đi cùng em. */
    active: boolean("active").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    unique().on(t.userId, t.species),
    uniqueIndex("pets_active_unique")
      .on(t.userId)
      .where(sql`${t.active}`),
    check("pets_growth_check", sql`${t.growth} >= 0`),
  ],
);

/** Cảnh nền và đồ bày em đã mua cho nhà thú cưng. */
export const petItems = pgTable(
  "pet_items",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    item: text("item").notNull(),
    placed: boolean("placed").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.item] })],
);

// ---- Bảng tin và bình luận ----

export const posts = pgTable(
  "posts",
  {
    id: id(),
    contestId: uuid("contest_id").references(() => contests.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    kind: text("kind").notNull().default("news"),
    body: text("body").notNull().default(""),
    imageId: uuid("image_id").references(() => mediaAssets.id),
    pinned: boolean("pinned").notNull().default(false),
    /** null: bản nháp, chỉ người soạn thấy. */
    publishedAt: at("published_at"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index().on(t.publishedAt.desc()),
    index().on(t.imageId),
    check("posts_kind_check", sql`${t.kind} in ('news', 'tip', 'event')`),
  ],
);

export const postLikes = pgTable(
  "post_likes",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.postId, t.userId] }), index().on(t.userId)],
);

/** Bình luận dưới một bài viết hoặc một bài code. Gỡ thì giữ lại dòng để còn tra. */
export const comments = pgTable(
  "comments",
  {
    id: id(),
    postId: uuid("post_id").references(() => posts.id, { onDelete: "cascade" }),
    problemId: uuid("problem_id").references(() => problems.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    body: text("body").notNull(),
    createdAt: createdAt(),
    removedAt: at("removed_at"),
  },
  (t) => [
    index().on(t.postId, t.createdAt.desc()),
    index().on(t.problemId, t.createdAt.desc()),
    index().on(t.userId),
    index("comments_recent_index")
      .on(t.createdAt.desc())
      .where(sql`${t.removedAt} is null`),
    check("comments_target_check", sql`num_nonnulls(${t.postId}, ${t.problemId}) = 1`),
  ],
);

/** Người đọc báo một bình luận không hay. Mỗi người báo một bình luận một lần. */
export const commentReports = pgTable(
  "comment_reports",
  {
    commentId: uuid("comment_id")
      .notNull()
      .references(() => comments.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    reason: text("reason").notNull(),
    note: text("note").notNull().default(""),
    createdAt: createdAt(),
    /** Người phụ trách đã xem, dù gỡ hay giữ. */
    handledAt: at("handled_at"),
    handledBy: uuid("handled_by").references(() => users.id),
  },
  (t) => [
    primaryKey({ columns: [t.commentId, t.userId] }),
    index().on(t.userId),
    index("comment_reports_waiting_index")
      .on(t.createdAt)
      .where(sql`${t.handledAt} is null`),
  ],
);

/** Cấu hình bot hỏi đáp, chỉ một dòng. Khoá API mã hoá bằng khoá suy ra từ AUTH_TOKEN_SECRET. */
export const assistantSettings = pgTable(
  "assistant_settings",
  {
    id: integer("id").primaryKey().default(1),
    enabled: boolean("enabled").notNull().default(false),
    model: text("model").notNull(),
    apiKeySealed: text("api_key_sealed"),
    /** Bốn ký tự cuối, để quản trị viên nhận ra đang dùng khoá nào. */
    keyLastFour: text("key_last_four"),
    dailyLimit: integer("daily_limit").notNull(),
    totalDailyLimit: integer("total_daily_limit").notNull(),
    instructions: text("instructions").notNull().default(""),
    updatedAt: updatedAt(),
  },
  (t) => [check("assistant_settings_one_row_check", sql`${t.id} = 1`)],
);

/** Số câu mỗi người hỏi bot trong một ngày theo giờ Việt Nam. Không có nội dung hỏi đáp. */
export const assistantUsage = pgTable(
  "assistant_usage",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    day: date("day").notNull(),
    questions: integer("questions").notNull().default(0),
    tokens: integer("tokens").notNull().default(0),
    costMicros: integer("cost_micros").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] }), index().on(t.day)],
);
