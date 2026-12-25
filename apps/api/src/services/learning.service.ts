import {
  courseIdInputSchema,
  lessonIdInputSchema,
  saveProgressInputSchema,
} from "@thayquyt/contracts";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import {
  enroll,
  listEnrollments,
  loadLearningCourse,
  loadLearningLesson,
  saveProgress,
} from "../courses/learning.ts";

/** Học bài. Mọi dữ liệu đều gắn với người đang đăng nhập, không nhận userId từ client. */
export function learningService(deps: Dependencies): ServiceSchema {
  const { db, storage } = deps;
  const defineAction = actionFactory(deps);
  return {
    name: "learning",
    actions: {
      enrollments: defineAction({
        access: "user",
        handler: async ({ user }) => ({ data: await listEnrollments(db, storage, user.id) }),
      }),

      enroll: defineAction({
        access: "user",
        input: courseIdInputSchema,
        async handler({ input: { courseId }, user, meta }) {
          if (await enroll(db, user.id, courseId)) meta.$statusCode = 201;
          return { data: await loadLearningCourse(db, storage, user.id, courseId) };
        },
      }),

      content: defineAction({
        access: "user",
        input: courseIdInputSchema,
        handler: async ({ input, user }) => ({
          data: await loadLearningCourse(db, storage, user.id, input.courseId),
        }),
      }),

      lesson: defineAction({
        access: "user",
        input: lessonIdInputSchema,
        handler: async ({ input, user }) => ({
          data: await loadLearningLesson(db, storage, user.id, input.lessonId),
        }),
      }),

      saveProgress: defineAction({
        access: "user",
        input: saveProgressInputSchema,
        handler: async ({ input, user }) => ({
          data: await saveProgress(db, storage, user.id, input.lessonId, input.status),
        }),
      }),
    },
  };
}
