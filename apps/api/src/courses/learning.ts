import {
  courseSnapshotSchema,
  type Enrollment,
  type LearningCourse,
  type Language,
  type LearningLesson,
  learningLessonSchema,
  type ProgressStatus,
  type SaveProgressBody,
  XP,
  type Subject,
} from "@thayquyt/contracts";
import { awardXp, type Database, schema } from "@thayquyt/db";
import type { FileStorage } from "@thayquyt/db/storage";
import { and, eq, sql } from "drizzle-orm";
import { AppError } from "../errors.ts";
import { keyOf, lessonFiles } from "../files/store.ts";
import { withCover } from "./store.ts";

const {
  courseModules,
  courses,
  courseVersions,
  educationLevels,
  enrollments,
  lessonProgress,
  lessons,
} = schema;

const notFound = () => new AppError(404, "NOT_FOUND", "Không tìm thấy nội dung này");

type Progress = Pick<typeof lessonProgress.$inferSelect, "lessonId" | "status" | "updatedAt">;

/** Ghép tiến độ vào danh sách bài của bản đang xuất bản. Bài đã bị bỏ khỏi khoá không được tính. */
export function mergeProgress<L extends { id: string }>(list: L[], progress: Progress[]) {
  const byLesson = new Map(progress.map((p) => [p.lessonId, p]));
  const merged = list.map((lesson) => ({
    ...lesson,
    status: (byLesson.get(lesson.id)?.status ?? "not_started") as ProgressStatus,
  }));
  const openedAt = (id: string) => byLesson.get(id)?.updatedAt.getTime() ?? 0;
  const [unfinished] = merged
    .filter((l) => l.status === "in_progress")
    .sort((a, b) => openedAt(b.id) - openedAt(a.id));
  const next = unfinished ?? merged.find((l) => l.status !== "completed");
  return { lessons: merged, nextLessonId: next?.id ?? null };
}

/** Khoá đang xuất bản. Khoá nháp hoặc đã cất coi như không tồn tại với người học. */
const liveCourses = (db: Database) =>
  db
    .select({
      courseId: courses.id,
      slug: courses.slug,
      title: courseVersions.title,
      subject: sql<Subject>`${courseVersions.subject}`,
      language: sql<Language | null>`${courseVersions.language}`,
      coverKey: keyOf(courseVersions.coverId),
      educationLevel: { code: educationLevels.code, name: educationLevels.name },
      content: courseVersions.contentJson,
    })
    .from(courses)
    .innerJoin(courseVersions, eq(courseVersions.id, courses.publishedVersionId))
    .innerJoin(educationLevels, eq(educationLevels.id, courseVersions.educationLevelId));

async function requireEnrollment(db: Database, userId: string, courseId: string) {
  const [row] = await db
    .select()
    .from(enrollments)
    .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)));
  if (!row) throw new AppError(403, "NOT_ENROLLED", "Bạn chưa vào học khoá này");
  return row;
}

/** Vào học. Gọi lại nhiều lần vẫn chỉ có một lượt ghi danh. */
export async function enroll(db: Database, userId: string, courseId: string): Promise<boolean> {
  const live = await db.$count(
    courses,
    and(eq(courses.id, courseId), sql`${courses.publishedVersionId} is not null`),
  );
  if (live === 0) throw notFound();
  const created = await db
    .insert(enrollments)
    .values({ userId, courseId })
    .onConflictDoNothing()
    .returning({ id: enrollments.id });
  return created.length > 0;
}

export async function loadLearningCourse(
  db: Database,
  storage: FileStorage | null,
  userId: string,
  courseId: string,
): Promise<LearningCourse> {
  const [course] = await liveCourses(db).where(eq(courses.id, courseId));
  if (!course) throw notFound();
  const { completedAt } = await requireEnrollment(db, userId, courseId);
  const { content, ...rest } = await withCover(storage, course);
  const { modules } = courseSnapshotSchema.parse(content);
  const progress = await db
    .select()
    .from(lessonProgress)
    .where(and(eq(lessonProgress.userId, userId), eq(lessonProgress.courseId, courseId)));
  const all = modules.flatMap((m) => m.lessons);
  const { lessons: merged, nextLessonId } = mergeProgress(all, progress);
  const status = new Map(merged.map((l) => [l.id, l.status]));
  return {
    ...rest,
    nextLessonId,
    completedAt: completedAt?.toISOString() ?? null,
    modules: modules.map((m) => ({
      id: m.id,
      title: m.title,
      lessons: m.lessons.map(({ id, title, type, durationMinutes }) => ({
        id,
        title,
        type,
        durationMinutes,
        status: status.get(id) ?? "not_started",
      })),
    })),
  };
}

export async function listEnrollments(
  db: Database,
  storage: FileStorage | null,
  userId: string,
): Promise<Enrollment[]> {
  // Chỉ lấy mã và tên bài, không kéo cả nội dung của mọi khoá.
  const rows = await db
    .select({
      courseId: courses.id,
      slug: courses.slug,
      title: courseVersions.title,
      subject: sql<Subject>`${courseVersions.subject}`,
      language: sql<Language | null>`${courseVersions.language}`,
      coverKey: keyOf(courseVersions.coverId),
      educationLevel: { code: educationLevels.code, name: educationLevels.name },
      ids: sql<
        string[]
      >`jsonb_path_query_array(${courseVersions.contentJson}, '$.modules[*].lessons[*].id')`,
      titles: sql<
        string[]
      >`jsonb_path_query_array(${courseVersions.contentJson}, '$.modules[*].lessons[*].title')`,
      enrolledAt: enrollments.enrolledAt,
      completedAt: enrollments.completedAt,
    })
    .from(enrollments)
    .innerJoin(courses, eq(courses.id, enrollments.courseId))
    .innerJoin(courseVersions, eq(courseVersions.id, courses.publishedVersionId))
    .innerJoin(educationLevels, eq(educationLevels.id, courseVersions.educationLevelId))
    .where(eq(enrollments.userId, userId));
  const progress = await db.select().from(lessonProgress).where(eq(lessonProgress.userId, userId));

  const withCovers = await Promise.all(rows.map((row) => withCover(storage, row)));
  return withCovers
    .map(({ ids, titles, enrolledAt, completedAt, ...course }) => {
      const mine = progress.filter((p) => p.courseId === course.courseId);
      const last = Math.max(enrolledAt.getTime(), ...mine.map((p) => p.updatedAt.getTime()));
      return {
        ...course,
        ...mergeProgress(
          ids.map((id, i) => ({ id, title: titles[i] ?? "" })),
          mine,
        ),
        completedAt: completedAt?.toISOString() ?? null,
        lastActivityAt: new Date(last).toISOString(),
      };
    })
    .sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
}

/** Bài trong bản đang xuất bản, không bao giờ lấy từ bản giáo viên đang sửa. */
async function findLearningLesson(db: Database, userId: string, lessonId: string) {
  const [row] = await db
    .select({
      courseId: courses.id,
      lesson: sql<unknown>`jsonb_path_query_first(${courseVersions.contentJson}, '$.modules[*].lessons[*] ? (@.id == $id)', jsonb_build_object('id', ${lessonId}::text))`,
    })
    .from(lessons)
    .innerJoin(courseModules, eq(courseModules.id, lessons.moduleId))
    .innerJoin(courses, eq(courses.id, courseModules.courseId))
    .innerJoin(courseVersions, eq(courseVersions.id, courses.publishedVersionId))
    .where(eq(lessons.id, lessonId));
  if (!row?.lesson) throw notFound();
  await requireEnrollment(db, userId, row.courseId);
  return learningLessonSchema
    .omit({ files: true })
    .parse({ ...row.lesson, courseId: row.courseId });
}

export async function loadLearningLesson(
  db: Database,
  storage: FileStorage | null,
  userId: string,
  lessonId: string,
): Promise<LearningLesson> {
  const lesson = await findLearningLesson(db, userId, lessonId);
  return { ...lesson, files: await lessonFiles(db, storage, lesson.content.blocks) };
}

/** Gọi lặp không đổi kết quả, và bài đã xong không bao giờ quay về đang học. */
export async function saveProgress(
  db: Database,
  storage: FileStorage | null,
  userId: string,
  lessonId: string,
  status: SaveProgressBody["status"],
): Promise<LearningCourse> {
  const lesson = await findLearningLesson(db, userId, lessonId);
  const { courseId } = lesson;
  return db.transaction(async (tx) => {
    const enrollment = and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId));
    // Hai bài cuối xong cùng lúc vẫn phải thấy nhau để ghi nhận xong khoá.
    await tx.select({ id: enrollments.id }).from(enrollments).where(enrollment).for("update");
    const now = new Date();
    const done = status === "completed";
    await tx
      .insert(lessonProgress)
      .values({ userId, lessonId, courseId, status, completedAt: done ? now : null })
      .onConflictDoUpdate({
        target: [lessonProgress.userId, lessonProgress.lessonId],
        set: {
          updatedAt: now,
          ...(done && {
            status,
            completedAt: sql`coalesce(${lessonProgress.completedAt}, excluded.completed_at)`,
          }),
        },
      });
    if (done) {
      const points = XP.lesson;
      await awardXp(tx, {
        userId,
        source: "lesson",
        sourceId: lessonId,
        points,
        reason: lesson.title,
      });
    }
    const course = await loadLearningCourse(tx, storage, userId, courseId);
    if (course.nextLessonId !== null || course.completedAt !== null) return course;
    await tx.update(enrollments).set({ completedAt: now }).where(enrollment);
    await awardXp(tx, {
      userId,
      source: "course",
      sourceId: courseId,
      points: XP.course,
      reason: course.title,
    });
    return { ...course, completedAt: now.toISOString() };
  });
}
