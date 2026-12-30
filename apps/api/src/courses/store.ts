import {
  type CourseSnapshot,
  type CourseStatus,
  courseDetailSchema,
  courseSnapshotSchema,
  type Difficulty,
  type Language,
  type LessonContent,
  type LessonType,
  lessonContentSchema,
  type TeacherCourse,
  type TeacherLesson,
  type Subject,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import type { FileStorage } from "@thayquyt/db/storage";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import type { AuthUser } from "../auth/sessions.ts";
import { AppError } from "../errors.ts";
import { imageLink, keyOf, lessonFiles } from "../files/store.ts";
import { plain } from "./text.ts";
import { allowedActions, isEditable, isPublisher } from "./workflow.ts";

const { courseModules, courses, courseVersions, educationLevels, enrollments, lessons, users } =
  schema;

export type Course = typeof courses.$inferSelect;
/** Giống nhau cho khoá không tồn tại và khoá của người khác, để không dò được. */
const notFound = () => new AppError(404, "NOT_FOUND", "Không tìm thấy nội dung này");

function assertVisible(course: Course | undefined, user: AuthUser): Course {
  if (!course || (course.createdBy !== user.id && !isPublisher(user))) throw notFound();
  return course;
}

/** Khoá dòng khoá học tới hết transaction: sửa và xuất bản không bao giờ chạy chồng lên nhau. */
export async function lockCourse(tx: Database, id: string, user: AuthUser): Promise<Course> {
  const [course] = await tx.select().from(courses).where(eq(courses.id, id)).for("update");
  return assertVisible(course, user);
}

async function lockEditable(tx: Database, id: string, user: AuthUser): Promise<Course> {
  const course = await lockCourse(tx, id, user);
  if (!isEditable(course.status as CourseStatus)) {
    throw new AppError(409, "COURSE_LOCKED", "Khoá đang chờ duyệt hoặc đã cất, chưa sửa được");
  }
  return course;
}

/** Sửa nội dung khoá. Khoá đã xuất bản trở về bản nháp; học sinh vẫn thấy bản cũ. */
export function editCourse<T>(
  db: Database,
  id: string,
  user: AuthUser,
  change: (tx: Database, course: Course) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    const course = await lockEditable(tx, id, user);
    const result = await change(tx, course);
    await tx
      .update(courses)
      .set({ status: "draft", updatedAt: new Date() })
      .where(eq(courses.id, id));
    return result;
  });
}

export async function editModule<T>(
  db: Database,
  moduleId: string,
  user: AuthUser,
  change: (tx: Database, course: Course) => Promise<T>,
): Promise<T> {
  const live = and(eq(courseModules.id, moduleId), isNull(courseModules.removedAt));
  const [found] = await db
    .select({ courseId: courseModules.courseId })
    .from(courseModules)
    .where(live);
  if (!found) throw notFound();
  return editCourse(db, found.courseId, user, async (tx, course) => {
    // Đọc lại sau khi khoá: chương có thể vừa bị xoá ở cửa sổ khác.
    if ((await tx.$count(courseModules, live)) === 0) throw notFound();
    return change(tx, course);
  });
}

async function findLesson(db: Database, id: string) {
  const [row] = await db
    .select({ lesson: lessons, course: courses })
    .from(lessons)
    .innerJoin(courseModules, eq(courseModules.id, lessons.moduleId))
    .innerJoin(courses, eq(courses.id, courseModules.courseId))
    .where(and(eq(lessons.id, id), isNull(lessons.removedAt), isNull(courseModules.removedAt)));
  if (!row) throw notFound();
  return row;
}

export async function editLesson<T>(
  db: Database,
  lessonId: string,
  user: AuthUser,
  change: (tx: Database, before: LessonContent) => Promise<T>,
): Promise<T> {
  const { course } = await findLesson(db, lessonId);
  return editCourse(db, course.id, user, async (tx) => {
    const { lesson } = await findLesson(tx, lessonId);
    return change(tx, lessonContentSchema.parse(lesson.contentJson));
  });
}

export async function loadLesson(
  db: Database,
  storage: FileStorage | null,
  id: string,
  user: AuthUser,
): Promise<TeacherLesson> {
  const { lesson, course } = await findLesson(db, id);
  assertVisible(course, user);
  const content = lessonContentSchema.parse(lesson.contentJson);
  return {
    id,
    title: lesson.title,
    type: lesson.lessonType as LessonType,
    durationMinutes: lesson.durationMinutes,
    content,
    files: await lessonFiles(db, storage, content.blocks),
    course: { id: course.id, title: course.title, subject: course.subject as Subject },
    editable: isEditable(course.status as CourseStatus),
  };
}

async function loadModules(db: Database, courseId: string): Promise<CourseSnapshot["modules"]> {
  const modules = await db
    .select({ id: courseModules.id, title: courseModules.title })
    .from(courseModules)
    .where(and(eq(courseModules.courseId, courseId), isNull(courseModules.removedAt)))
    .orderBy(asc(courseModules.sortOrder), asc(courseModules.createdAt));
  const rows = await db
    .select({ lesson: lessons })
    .from(lessons)
    .innerJoin(courseModules, eq(courseModules.id, lessons.moduleId))
    .where(and(eq(courseModules.courseId, courseId), isNull(lessons.removedAt)))
    .orderBy(asc(lessons.sortOrder), asc(lessons.createdAt));
  return modules.map((module) => ({
    ...module,
    lessons: rows
      .filter(({ lesson }) => lesson.moduleId === module.id)
      .map(({ lesson }) => ({
        id: lesson.id,
        title: lesson.title,
        type: lesson.lessonType as LessonType,
        durationMinutes: lesson.durationMinutes,
        content: lessonContentSchema.parse(lesson.contentJson),
      })),
  }));
}

const teacherRows = (db: Database) =>
  db
    .select({
      course: courses,
      level: { code: educationLevels.code, name: educationLevels.name },
      author: users.displayName,
      liveVersion: courseVersions.version,
      learnerCount: db.$count(enrollments, eq(enrollments.courseId, courses.id)),
      coverKey: keyOf(courses.coverId),
    })
    .from(courses)
    .innerJoin(educationLevels, eq(educationLevels.id, courses.educationLevelId))
    .innerJoin(users, eq(users.id, courses.createdBy))
    .leftJoin(courseVersions, eq(courseVersions.id, courses.publishedVersionId));

type TeacherRow = Awaited<ReturnType<typeof teacherRows>>[number];
const toSummary = async (
  storage: FileStorage | null,
  { course, level, author, liveVersion, learnerCount, coverKey }: TeacherRow,
) => ({
  id: course.id,
  slug: course.slug,
  title: course.title,
  status: course.status as CourseStatus,
  subject: course.subject as Subject,
  grade: course.grade,
  educationLevel: level,
  language: course.language as Language | null,
  author,
  liveVersion,
  learnerCount,
  updatedAt: course.updatedAt.toISOString(),
  cover: await imageLink(storage, coverKey),
});

export async function listTeacherCourses(
  db: Database,
  storage: FileStorage | null,
  user: AuthUser,
) {
  const rows = await teacherRows(db)
    .where(isPublisher(user) ? undefined : eq(courses.createdBy, user.id))
    // Khoá chờ duyệt lên đầu vì có người đang đợi.
    .orderBy(desc(sql`${courses.status} = 'review'`), desc(courses.updatedAt));
  return Promise.all(rows.map((row) => toSummary(storage, row)));
}

export async function loadCourse(
  db: Database,
  storage: FileStorage | null,
  id: string,
  user: AuthUser,
): Promise<TeacherCourse> {
  const [row] = await teacherRows(db).where(eq(courses.id, id));
  const course = assertVisible(row?.course, user);
  const modules = await loadModules(db, id);
  const summary = await toSummary(storage, row as TeacherRow);
  return {
    ...summary,
    summary: course.summary,
    description: course.description,
    outcomes: course.outcomes,
    difficulty: course.difficulty as Difficulty,
    reviewNote: course.reviewNote,
    actions: allowedActions(summary.status, {
      publisher: isPublisher(user),
      owner: course.createdBy === user.id,
    }),
    editable: isEditable(summary.status),
    modules: modules.map((m) => ({
      ...m,
      lessons: m.lessons.map(({ content, ...lesson }) => ({
        ...lesson,
        blockCount: content.blocks.length,
      })),
    })),
  };
}

/** Những chỗ còn thiếu trước khi gửi duyệt hoặc xuất bản. */
function missingParts(course: Course, modules: CourseSnapshot["modules"]) {
  const missing: { path: string; message: string }[] = [];
  if (!course.summary) missing.push({ path: "summary", message: "Chưa có tóm tắt" });
  if (!course.description) missing.push({ path: "description", message: "Chưa có mô tả" });
  if (course.outcomes.length === 0) {
    missing.push({ path: "outcomes", message: "Chưa ghi học xong làm được gì" });
  }
  if (modules.length === 0) missing.push({ path: "modules", message: "Chưa có chương nào" });
  for (const m of modules) {
    if (m.lessons.length === 0) {
      missing.push({ path: "modules", message: `Chương "${m.title}" chưa có bài` });
    }
    for (const l of m.lessons) {
      if (l.content.blocks.length === 0) {
        missing.push({ path: "modules", message: `Bài "${l.title}" chưa có nội dung` });
      }
    }
  }
  return missing;
}

/** Nội dung đã kiểm tra đủ, sẵn sàng để gửi duyệt hoặc chụp thành phiên bản. */
export async function readyModules(tx: Database, course: Course) {
  const modules = await loadModules(tx, course.id);
  const missing = missingParts(course, modules);
  if (missing.length > 0) {
    throw new AppError(422, "COURSE_NOT_READY", "Khoá học còn thiếu nội dung", missing);
  }
  return modules;
}

/** Chụp bản đang soạn thành một phiên bản bất biến và trả về mã của nó. */
export async function createVersion(
  tx: Database,
  course: Course,
  modules: CourseSnapshot["modules"],
  publishedBy: string,
): Promise<{ id: string; version: number }> {
  const all = modules.flatMap((m) => m.lessons);
  const { title, summary, subject, grade, educationLevelId, language, difficulty } = course;
  const { description, outcomes } = course;
  const [version] = await tx
    .insert(courseVersions)
    .values({
      courseId: course.id,
      version: (await tx.$count(courseVersions, eq(courseVersions.courseId, course.id))) + 1,
      title,
      summary,
      searchText: plain(`${title} ${summary}`),
      subject,
      grade,
      educationLevelId,
      language,
      difficulty,
      lessonCount: all.length,
      durationMinutes: all.reduce((sum, l) => sum + l.durationMinutes, 0),
      coverId: course.coverId,
      contentJson: { description, outcomes, modules } satisfies CourseSnapshot,
      publishedBy,
    })
    .returning({ id: courseVersions.id, version: courseVersions.version });
  if (!version) throw new Error("Không tạo được phiên bản khoá học");
  return version;
}

const summaryColumns = {
  slug: courses.slug,
  title: courseVersions.title,
  summary: courseVersions.summary,
  subject: sql<Subject>`${courseVersions.subject}`,
  grade: courseVersions.grade,
  educationLevel: { code: educationLevels.code, name: educationLevels.name },
  language: courseVersions.language,
  difficulty: courseVersions.difficulty,
  lessonCount: courseVersions.lessonCount,
  durationMinutes: courseVersions.durationMinutes,
  coverKey: keyOf(courseVersions.coverId),
};

/** Đổi chỗ của ảnh bìa trong kho thành link xem được. */
export async function withCover<T extends { coverKey: string | null }>(
  storage: FileStorage | null,
  { coverKey, ...rest }: T,
) {
  return { ...rest, cover: await imageLink(storage, coverKey) };
}

/** Danh mục chỉ đọc từ bản đã xuất bản, không bao giờ từ bản đang soạn. */
export const publicCourses = (db: Database) =>
  db
    .select(summaryColumns)
    .from(courses)
    .innerJoin(courseVersions, eq(courseVersions.id, courses.publishedVersionId))
    .innerJoin(educationLevels, eq(educationLevels.id, courseVersions.educationLevelId));

export async function publicCourse(db: Database, storage: FileStorage | null, slug: string) {
  const [row] = await db
    .select({
      ...summaryColumns,
      id: courses.id,
      teacher: users.displayName,
      content: courseVersions.contentJson,
    })
    .from(courses)
    .innerJoin(courseVersions, eq(courseVersions.id, courses.publishedVersionId))
    .innerJoin(educationLevels, eq(educationLevels.id, courseVersions.educationLevelId))
    .innerJoin(users, eq(users.id, courses.createdBy))
    .where(eq(courses.slug, slug));
  if (!row) throw notFound();
  const { content, ...rest } = await withCover(storage, row);
  // Schema công khai bỏ nội dung bài: khách chỉ thấy tên bài, phải vào học mới đọc được.
  return courseDetailSchema.parse({ ...rest, ...courseSnapshotSchema.parse(content) });
}
