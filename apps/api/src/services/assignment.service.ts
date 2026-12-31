import {
  answerInputSchema,
  ANSWERS_PER_MINUTE,
  assignmentTransitionInputSchema,
  copyToClassInputSchema,
  createAssignmentInputSchema,
  gradeInputSchema,
  idInputSchema,
  libraryQuerySchema,
  reviewQuizInputSchema,
  saveAssignmentInputSchema,
  workInputSchema,
} from "@thayquyt/contracts";
import type { ServiceSchema } from "moleculer";
import { CONTEST_ROLES } from "../contests/entry.ts";
import { PAPER_ROLES } from "../papers/entry.ts";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import type { AuthUser } from "../auth/sessions.ts";
import {
  copyAssignment,
  createAssignment,
  gradeWork,
  library,
  listForStudent,
  loadForStudent,
  loadStudentWork,
  loadTeacherAssignment,
  moveAssignment,
  saveAssignment,
  startQuiz,
  submitAnswer,
} from "../classes/assignments.ts";
import { questionReport, reviewQuiz } from "../classes/question-report.ts";
import { loadQuiz } from "../classes/quizzes.ts";
import { CLASS_ROLES } from "../classes/shared.ts";
import { assignmentSimilarity, COMPARES_PER_MINUTE } from "../classes/similarity.ts";
import { enforceLimit } from "../rate-limit.ts";

/** Bài giao cho lớp: học sinh nộp, giáo viên theo dõi và chấm. */
export function assignmentService(deps: Dependencies): ServiceSchema {
  const { db, limiter, storage } = deps;
  const defineAction = actionFactory(deps);
  const show = async (id: string, user: AuthUser) => ({
    data: await loadTeacherAssignment(db, id, user),
  });
  return {
    name: "assignment",
    actions: {
      list: defineAction({
        access: "user",
        handler: async ({ user }) => ({ data: await listForStudent(db, user.id) }),
      }),

      get: defineAction({
        access: "user",
        input: idInputSchema,
        handler: async ({ input, user }) => ({
          data: await loadForStudent(db, storage, input.id, user.id),
        }),
      }),

      submit: defineAction({
        access: "user",
        input: answerInputSchema,
        async handler({ input: { id, ...answer }, user, meta }) {
          await enforceLimit(limiter, `answer:${user.id}`, ANSWERS_PER_MINUTE, 60);
          const assignmentId = await submitAnswer(db, id, user.id, answer);
          meta.$statusCode = 201;
          return { data: await loadForStudent(db, storage, assignmentId, user.id) };
        },
      }),

      startQuiz: defineAction({
        access: "user",
        input: idInputSchema,
        async handler({ input, user, meta }) {
          await enforceLimit(limiter, `attempt:${user.id}`, ANSWERS_PER_MINUTE, 60);
          const id = await startQuiz(db, input.id, user.id);
          meta.$statusCode = 201;
          return { data: { id } };
        },
      }),

      library: defineAction({
        access: [...CONTEST_ROLES, ...PAPER_ROLES],
        input: libraryQuerySchema,
        handler: async ({ input: { type, q }, user }) => ({
          data: await library(db, type, user, q),
        }),
      }),

      create: defineAction({
        access: CLASS_ROLES,
        input: createAssignmentInputSchema,
        async handler({ input, user, meta }) {
          const id = await createAssignment(db, input.id, user, input.title);
          meta.$statusCode = 201;
          return show(id, user);
        },
      }),

      copy: defineAction({
        access: CLASS_ROLES,
        input: copyToClassInputSchema,
        async handler({ input, user, meta }) {
          const id = await copyAssignment(db, input.id, input.classroomId, user);
          meta.$statusCode = 201;
          return show(id, user);
        },
      }),

      getMine: defineAction({
        access: CLASS_ROLES,
        input: idInputSchema,
        handler: ({ input, user }) => show(input.id, user),
      }),

      /** Cả lớp làm từng câu thế nào, và gom câu hay sai thành bộ ôn. */
      questions: defineAction({
        access: CLASS_ROLES,
        input: idInputSchema,
        handler: async ({ input, user }) => ({
          data: await questionReport(db, storage, "assignment", input.id, user),
        }),
      }),

      review: defineAction({
        access: CLASS_ROLES,
        input: reviewQuizInputSchema,
        async handler({ input: { id, ...body }, user, meta }) {
          const made = await reviewQuiz(db, "assignment", id, user, body);
          meta.$statusCode = 201;
          return { data: await loadQuiz(db, storage, made, user) };
        },
      }),

      similarity: defineAction({
        access: CLASS_ROLES,
        input: idInputSchema,
        async handler({ input, user }) {
          await enforceLimit(limiter, `similar:${user.id}`, COMPARES_PER_MINUTE, 60);
          return { data: await assignmentSimilarity(db, input.id, user) };
        },
      }),

      save: defineAction({
        access: CLASS_ROLES,
        input: saveAssignmentInputSchema,
        async handler({ input: { id, ...content }, user }) {
          await saveAssignment(db, id, user, content);
          return show(id, user);
        },
      }),

      transition: defineAction({
        access: CLASS_ROLES,
        input: assignmentTransitionInputSchema,
        async handler({ input: { id, action }, user }) {
          await moveAssignment(db, id, user, action);
          return show(id, user);
        },
      }),

      work: defineAction({
        access: CLASS_ROLES,
        input: workInputSchema,
        handler: async ({ input: { itemId, userId }, user }) => ({
          data: await loadStudentWork(db, storage, itemId, userId, user),
        }),
      }),

      grade: defineAction({
        access: CLASS_ROLES,
        input: gradeInputSchema,
        async handler({ input: { itemId, userId, ...grade }, user }) {
          await gradeWork(db, itemId, userId, user, grade);
          return { data: await loadStudentWork(db, storage, itemId, userId, user) };
        },
      }),
    },
  };
}
