import { z } from "zod";
import { subjectSchema } from "./subjects.ts";
import {
  languageSchema,
  lessonContentSchema,
  lessonFilesSchema,
  levelRef,
  publicLesson,
} from "./courses.ts";
import { imageLinkSchema } from "./files.ts";

export const progressStatusSchema = z.enum(["not_started", "in_progress", "completed"]);
export type ProgressStatus = z.infer<typeof progressStatusSchema>;

export const courseIdInputSchema = z.object({ courseId: z.uuid() });
export const lessonIdInputSchema = z.object({ lessonId: z.uuid() });
export const saveProgressBodySchema = z.object({
  status: progressStatusSchema.exclude(["not_started"]),
});
export type SaveProgressBody = z.infer<typeof saveProgressBodySchema>;
export const saveProgressInputSchema = saveProgressBodySchema.extend({ lessonId: z.uuid() });

const learningBase = z.object({
  courseId: z.uuid(),
  slug: z.string(),
  title: z.string(),
  subject: subjectSchema,
  language: languageSchema.nullable(),
  cover: imageLinkSchema,
  educationLevel: levelRef,
  /** Bài nên mở tiếp: bài đang học dở gần nhất, không có thì bài đầu tiên chưa xong. */
  nextLessonId: z.uuid().nullable(),
  completedAt: z.string().nullable(),
});

export const enrollmentSchema = learningBase.extend({
  lastActivityAt: z.string(),
  lessons: z.array(z.object({ id: z.uuid(), title: z.string(), status: progressStatusSchema })),
});
export type Enrollment = z.infer<typeof enrollmentSchema>;
export const enrollmentsResponseSchema = z.object({ data: z.array(enrollmentSchema) });

export const learningCourseSchema = learningBase.extend({
  modules: z.array(
    z.object({
      id: z.uuid(),
      title: z.string(),
      lessons: z.array(publicLesson.extend({ status: progressStatusSchema })),
    }),
  ),
});
export type LearningCourse = z.infer<typeof learningCourseSchema>;
export const learningCourseResponseSchema = z.object({ data: learningCourseSchema });

export const learningLessonSchema = publicLesson.extend({
  courseId: z.uuid(),
  content: lessonContentSchema,
  files: lessonFilesSchema,
});
export type LearningLesson = z.output<typeof learningLessonSchema>;
export const learningLessonResponseSchema = z.object({ data: learningLessonSchema });
