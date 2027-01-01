import {
  createCourseInputSchema,
  idInputSchema,
  outlineInputSchema,
  titledInputSchema,
  transitionInputSchema,
  updateCourseInputSchema,
  updateLessonInputSchema,
  gradeFits,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, count, eq, isNull } from "drizzle-orm";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import { educationLevelId } from "../auth/me.ts";
import {
  createVersion,
  editCourse,
  editLesson,
  editModule,
  listTeacherCourses,
  loadCourse,
  loadLesson,
  lockCourse,
  readyModules,
} from "../courses/store.ts";
import { insertWithSlug } from "../courses/text.ts";
import { AUTHORS, isPublisher, startTransition } from "../courses/workflow.ts";
import { countReported, MODERATORS } from "../community/comments.ts";
import { AppError } from "../errors.ts";
import { assertLessonFiles, ownFile } from "../files/store.ts";
import { gradable } from "../scratch/submissions.ts";

const { auditLogs, courseModules, courses, educationLevels, lessons, problems } = schema;
const { documents, journeyChapters, quizzes, scratchActivities, scratchSubmissions } = schema;
const MAX_MODULES = 30;
const MAX_LESSONS = 50;

const tooMany = (message: string) => new AppError(409, "LIMIT_REACHED", message);
const sameSet = (a: string[], b: string[]) =>
  a.length === b.length && new Set(a).size === a.length && a.every((v) => b.includes(v));

/** Lớp phải thuộc cấp học đã chọn, nếu không bộ lọc sẽ xếp khoá vào hai chỗ khác nhau. */
function assertGrade(level: string, grade: number | null) {
  if (gradeFits(level, grade)) return;
  const message = "Lớp này không thuộc cấp học đã chọn";
  throw new AppError(422, "VALIDATION_ERROR", message, [{ path: "grade", message }]);
}

/** Soạn khoá học. Mọi action đều kiểm tra chủ khoá trong courses/store.ts. */
export function teachingService(deps: Dependencies): ServiceSchema {
  const { db, storage } = deps;
  const defineAction = actionFactory(deps);
  const liveModules = (tx: Database, courseId: string) =>
    tx
      .select({ id: courseModules.id })
      .from(courseModules)
      .where(and(eq(courseModules.courseId, courseId), isNull(courseModules.removedAt)));

  return {
    name: "teaching",
    actions: {
      /** Số việc đang chờ, hiện cạnh từng mục của khu quản lý. */
      desk: defineAction({
        access: MODERATORS,
        async handler({ user }) {
          const inReview = async (
            table: typeof courses | typeof problems | typeof scratchActivities,
          ) => (isPublisher(user) ? db.$count(table, eq(table.status, "review")) : 0);
          const asked = async (
            table: typeof quizzes | typeof documents | typeof journeyChapters,
          ) => (isPublisher(user) ? db.$count(table, eq(table.share, "review")) : 0);
          const [
            [waiting],
            ofCourses,
            ofProblems,
            ofScratch,
            ofQuizzes,
            ofDocuments,
            ofJourneys,
            reports,
          ] = await Promise.all([
            db
              .select({ total: count() })
              .from(scratchSubmissions)
              .innerJoin(scratchActivities, eq(scratchActivities.id, scratchSubmissions.activityId))
              .where(and(gradable(user), eq(scratchSubmissions.status, "SUBMITTED"))),
            inReview(courses),
            inReview(problems),
            inReview(scratchActivities),
            asked(quizzes),
            asked(documents),
            asked(journeyChapters),
            countReported(db),
          ]);
          return {
            data: {
              grading: user.roles.some((r) => AUTHORS.some((a) => a === r))
                ? (waiting?.total ?? 0)
                : 0,
              courses: ofCourses,
              problems: ofProblems,
              scratch: ofScratch,
              quizzes: ofQuizzes,
              documents: ofDocuments,
              journeys: ofJourneys,
              reports,
            },
          };
        },
      }),

      listCourses: defineAction({
        access: AUTHORS,
        handler: async ({ user }) => ({ data: await listTeacherCourses(db, storage, user) }),
      }),

      createCourse: defineAction({
        access: AUTHORS,
        input: createCourseInputSchema,
        async handler({ input, user, meta }) {
          const { title, subject, grade, language, difficulty, coverId } = input;
          assertGrade(input.educationLevel, grade);
          if (coverId) await ownFile(db, coverId, user.id, "course_cover");
          const values = {
            title,
            subject,
            grade,
            language: subject === "informatics" ? language : null,
            difficulty,
            coverId,
            educationLevelId: await educationLevelId(db, input.educationLevel),
            createdBy: user.id,
          };
          const id = await insertWithSlug(title, "khoa-hoc", (slug) =>
            db
              .insert(courses)
              .values({ ...values, slug })
              .onConflictDoNothing({ target: courses.slug })
              .returning({ id: courses.id }),
          );
          meta.$statusCode = 201;
          return { data: await loadCourse(db, storage, id, user) };
        },
      }),

      getCourse: defineAction({
        access: AUTHORS,
        input: idInputSchema,
        handler: async ({ input, user }) => ({
          data: await loadCourse(db, storage, input.id, user),
        }),
      }),

      updateCourse: defineAction({
        access: AUTHORS,
        input: updateCourseInputSchema,
        async handler({ input: { id, educationLevel, ...fields }, user }) {
          await editCourse(db, id, user, async (tx, before) => {
            // Ảnh đã nằm sẵn trong khoá thì ai sửa khoá cũng giữ được.
            if (fields.coverId && fields.coverId !== before.coverId) {
              await ownFile(tx, fields.coverId, user.id, "course_cover");
            }
            const levelId = educationLevel && (await educationLevelId(tx, educationLevel));
            const subject = fields.subject ?? before.subject;
            const grade = fields.grade === undefined ? before.grade : fields.grade;
            if (levelId !== undefined || fields.grade !== undefined) {
              const [level] = await tx
                .select({ code: educationLevels.code })
                .from(educationLevels)
                .where(eq(educationLevels.id, levelId ?? before.educationLevelId));
              assertGrade(level?.code ?? "", grade);
            }
            // Đổi khoá Tin học sang môn khác thì ngôn ngữ không còn nghĩa.
            if (subject !== "informatics") fields.language = null;
            await tx
              .update(courses)
              .set({ ...fields, educationLevelId: levelId, updatedAt: new Date() })
              .where(eq(courses.id, id));
          });
          return { data: await loadCourse(db, storage, id, user) };
        },
      }),

      transition: defineAction({
        access: AUTHORS,
        input: transitionInputSchema,
        async handler({ input: { id, action, note }, user }) {
          await db.transaction(async (tx) => {
            const course = await lockCourse(tx, id, user);
            const { before, status } = startTransition(course, action, user);
            let publishedVersionId = course.publishedVersionId;
            let version: number | undefined;
            if (action === "submit" || action === "publish") {
              const modules = await readyModules(tx, course);
              if (action === "publish") {
                const created = await createVersion(tx, course, modules, user.id);
                publishedVersionId = created.id;
                version = created.version;
              }
            }
            if (action === "archive") publishedVersionId = null;
            await tx
              .update(courses)
              .set({
                status,
                publishedVersionId,
                reviewNote: action === "reject" ? note : null,
              })
              .where(eq(courses.id, id));
            await tx.insert(auditLogs).values({
              actorUserId: user.id,
              action: `course.${action}`,
              resourceType: "course",
              resourceId: id,
              beforeJson: { status: before },
              afterJson: { status, version },
            });
          });
          return { data: await loadCourse(db, storage, id, user) };
        },
      }),

      addModule: defineAction({
        access: AUTHORS,
        input: titledInputSchema,
        async handler({ input: { id, title }, user, meta }) {
          await editCourse(db, id, user, async (tx) => {
            const sortOrder = (await liveModules(tx, id)).length;
            if (sortOrder >= MAX_MODULES) throw tooMany(`Một khoá có tối đa ${MAX_MODULES} chương`);
            await tx.insert(courseModules).values({ courseId: id, title, sortOrder });
          });
          meta.$statusCode = 201;
          return { data: await loadCourse(db, storage, id, user) };
        },
      }),

      renameModule: defineAction({
        access: AUTHORS,
        input: titledInputSchema,
        async handler({ input: { id, title }, user }) {
          const courseId = await editModule(db, id, user, async (tx, course) => {
            await tx.update(courseModules).set({ title }).where(eq(courseModules.id, id));
            return course.id;
          });
          return { data: await loadCourse(db, storage, courseId, user) };
        },
      }),

      removeModule: defineAction({
        access: AUTHORS,
        input: idInputSchema,
        async handler({ input: { id }, user }) {
          const courseId = await editModule(db, id, user, async (tx, course) => {
            const inside = and(eq(lessons.moduleId, id), isNull(lessons.removedAt));
            if ((await tx.$count(lessons, inside)) > 0) {
              throw new AppError(
                409,
                "MODULE_NOT_EMPTY",
                "Chuyển hoặc xoá các bài trong chương trước",
              );
            }
            await tx
              .update(courseModules)
              .set({ removedAt: new Date() })
              .where(eq(courseModules.id, id));
            return course.id;
          });
          return { data: await loadCourse(db, storage, courseId, user) };
        },
      }),

      /** Nhận thứ tự mới của toàn bộ chương và bài, kể cả bài chuyển sang chương khác. */
      saveOutline: defineAction({
        access: AUTHORS,
        input: outlineInputSchema,
        async handler({ input: { id, modules }, user }) {
          await editCourse(db, id, user, async (tx) => {
            const liveLessons = await tx
              .select({ id: lessons.id })
              .from(lessons)
              .innerJoin(courseModules, eq(courseModules.id, lessons.moduleId))
              .where(and(eq(courseModules.courseId, id), isNull(lessons.removedAt)));
            const moduleIds = (await liveModules(tx, id)).map((m) => m.id);
            const complete =
              sameSet(
                modules.map((m) => m.id),
                moduleIds,
              ) &&
              sameSet(
                modules.flatMap((m) => m.lessonIds),
                liveLessons.map((l) => l.id),
              );
            if (!complete) {
              throw new AppError(
                409,
                "OUTLINE_STALE",
                "Mục lục vừa thay đổi ở nơi khác. Tải lại trang rồi sắp xếp lại.",
              );
            }
            for (const [m, module] of modules.entries()) {
              await tx
                .update(courseModules)
                .set({ sortOrder: m })
                .where(eq(courseModules.id, module.id));
              for (const [l, lessonId] of module.lessonIds.entries()) {
                await tx
                  .update(lessons)
                  .set({ moduleId: module.id, sortOrder: l })
                  .where(eq(lessons.id, lessonId));
              }
            }
          });
          return { data: await loadCourse(db, storage, id, user) };
        },
      }),

      addLesson: defineAction({
        access: AUTHORS,
        input: titledInputSchema,
        async handler({ input: { id, title }, user, meta }) {
          const lessonId = await editModule(db, id, user, async (tx) => {
            const inside = and(eq(lessons.moduleId, id), isNull(lessons.removedAt));
            const sortOrder = await tx.$count(lessons, inside);
            if (sortOrder >= MAX_LESSONS) throw tooMany(`Một chương có tối đa ${MAX_LESSONS} bài`);
            const [lesson] = await tx
              .insert(lessons)
              .values({
                moduleId: id,
                title,
                sortOrder,
                lessonType: "theory",
                durationMinutes: 10,
                contentJson: { blocks: [] },
              })
              .returning({ id: lessons.id });
            if (!lesson) throw new Error("Không tạo được bài học");
            return lesson.id;
          });
          meta.$statusCode = 201;
          return { data: await loadLesson(db, storage, lessonId, user) };
        },
      }),

      getLesson: defineAction({
        access: AUTHORS,
        input: idInputSchema,
        handler: async ({ input, user }) => ({
          data: await loadLesson(db, storage, input.id, user),
        }),
      }),

      updateLesson: defineAction({
        access: AUTHORS,
        input: updateLessonInputSchema,
        async handler({ input: { id, title, type, durationMinutes, content }, user }) {
          await editLesson(db, id, user, async (tx, before) => {
            await assertLessonFiles(tx, content.blocks, before.blocks, user.id);
            await tx
              .update(lessons)
              .set({ title, lessonType: type, durationMinutes, contentJson: content })
              .where(eq(lessons.id, id));
          });
          return { data: await loadLesson(db, storage, id, user) };
        },
      }),

      removeLesson: defineAction({
        access: AUTHORS,
        input: idInputSchema,
        async handler({ input: { id }, user }) {
          const { course } = await loadLesson(db, storage, id, user);
          await editLesson(db, id, user, (tx) =>
            tx.update(lessons).set({ removedAt: new Date() }).where(eq(lessons.id, id)),
          );
          return { data: await loadCourse(db, storage, course.id, user) };
        },
      }),
    },
  };
}
