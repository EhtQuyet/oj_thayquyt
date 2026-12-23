import {
  type Enrollment,
  enrollmentsResponseSchema,
  type LearningCourse,
  learningCourseResponseSchema,
  learningLessonResponseSchema,
  type SaveProgressBody,
} from "@thayquyt/contracts";
import type { LessonStatus } from "@thayquyt/ui";
import { ApiRequestError } from "./api.ts";
import { authorized } from "./session.ts";

/** Đổi lỗi "chưa vào học" và "không có" thành null để trang chỉ đường, không coi là hỏng mạng. */
async function orNull<T>(work: Promise<T>): Promise<T | null> {
  try {
    return await work;
  } catch (error) {
    const known = ["NOT_FOUND", "NOT_ENROLLED", "VALIDATION_ERROR"];
    if (error instanceof ApiRequestError && known.includes(error.code)) return null;
    throw error;
  }
}

const course = async (method: "GET" | "POST" | "PUT", path: string, body?: unknown) =>
  (await authorized(path, learningCourseResponseSchema, { method, body })).data;

export const learning = {
  enrollments: async () =>
    (await authorized("/me/enrollments", enrollmentsResponseSchema, { method: "GET" })).data,
  enroll: (courseId: string) => course("POST", `/courses/${courseId}/enroll`),
  course: (courseId: string) => orNull(course("GET", `/courses/${courseId}/content`)),
  lesson: (lessonId: string) =>
    orNull(
      authorized(`/lessons/${lessonId}`, learningLessonResponseSchema, { method: "GET" }).then(
        (reply) => reply.data,
      ),
    ),
  saveProgress: (lessonId: string, status: SaveProgressBody["status"]) =>
    course("PUT", `/lessons/${lessonId}/progress`, { status }),
};

export type LearningLessonRow = LearningCourse["modules"][number]["lessons"][number];
export const doneCount = (e: Enrollment) =>
  e.lessons.filter((l) => l.status === "completed").length;
export const lessonUrl = (courseId: string, lessonId: string) => `/hoc/${courseId}/${lessonId}`;

/** Các ô bản đồ của một khoá: con trỏ đứng ở bài nên học tiếp. */
export function toPath(
  courseId: string,
  nextLessonId: string | null,
  lessons: Pick<LearningLessonRow, "id" | "title" | "status">[],
) {
  return lessons.map(({ id, title, status }) => {
    const mark: LessonStatus =
      status === "completed" ? "done" : id === nextLessonId ? "current" : "todo";
    return [{ title, status: mark, href: lessonUrl(courseId, id) }];
  });
}
