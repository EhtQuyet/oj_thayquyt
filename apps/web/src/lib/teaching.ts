import {
  type CourseAction,
  type CreateCourseInput,
  type OutlineBody,
  type RoleCode,
  teacherCourseResponseSchema,
  teacherCoursesResponseSchema,
  teacherLessonResponseSchema,
  type UpdateCourseBody,
  type UpdateLessonBody,
} from "@thayquyt/contracts";
import type { Method } from "./api.ts";
import { authorized } from "./session.ts";

const AUTHORS: RoleCode[] = ["teacher", "content_editor", "admin"];
/** Chỉ để quyết định có hiện đường vào khu soạn hay không; API tự kiểm tra quyền. */
export const isAuthor = (roles: RoleCode[]) => roles.some((r) => AUTHORS.includes(r));
/** Mở được code của học sinh, trong phần mình phụ trách. */
export const isReviewer = (roles: RoleCode[]) => isAuthor(roles) || roles.includes("exam_manager");

const course = async (method: Method, path: string, body?: unknown) =>
  (await authorized(`/teacher${path}`, teacherCourseResponseSchema, { method, body })).data;
const lesson = async (method: Method, path: string, body?: unknown) =>
  (await authorized(`/teacher${path}`, teacherLessonResponseSchema, { method, body })).data;

export const teaching = {
  courses: async () =>
    (await authorized("/teacher/courses", teacherCoursesResponseSchema, { method: "GET" })).data,
  createCourse: (body: CreateCourseInput) => course("POST", "/courses", body),
  course: (id: string) => course("GET", `/courses/${id}`),
  updateCourse: (id: string, body: UpdateCourseBody) => course("PATCH", `/courses/${id}`, body),
  transition: (id: string, action: CourseAction, note?: string) =>
    course("POST", `/courses/${id}/transition`, { action, note }),
  saveOutline: (id: string, body: OutlineBody) => course("PUT", `/courses/${id}/outline`, body),
  addModule: (id: string, title: string) => course("POST", `/courses/${id}/modules`, { title }),
  renameModule: (id: string, title: string) => course("PATCH", `/modules/${id}`, { title }),
  removeModule: (id: string) => course("DELETE", `/modules/${id}`),
  addLesson: (moduleId: string, title: string) =>
    lesson("POST", `/modules/${moduleId}/lessons`, { title }),
  lesson: (id: string) => lesson("GET", `/lessons/${id}`),
  updateLesson: (id: string, body: UpdateLessonBody) => lesson("PUT", `/lessons/${id}`, body),
  removeLesson: (id: string) => course("DELETE", `/lessons/${id}`),
};
