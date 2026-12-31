import {
  bankQuerySchema,
  copyToClassInputSchema,
  createExamInputSchema,
  createQuizInputSchema,
  drawBodySchema,
  examTransitionInputSchema,
  gradeEssayInputSchema,
  masteryQuerySchema,
  idInputSchema,
  quizFromBankBodySchema,
  reviewQuizInputSchema,
  saveAnswersInputSchema,
  saveExamInputSchema,
  saveQuizInputSchema,
  shareInputSchema,
  tagBodySchema,
} from "@thayquyt/contracts";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import type { AuthUser } from "../auth/sessions.ts";
import { gradeEssay, loadAttempt, loadTeacherAttempt, saveAnswers } from "../classes/attempts.ts";
import { drawQuestions, listBank, quizFromBank, roomFor, tagQuestions } from "../classes/bank.ts";
import {
  copyExam,
  createExam,
  loadLobby,
  loadTeacherExam,
  moveExam,
  saveExam,
  startExam,
} from "../classes/exams.ts";
import {
  copyQuiz,
  createQuiz,
  listQuizzes,
  loadQuiz,
  removeQuiz,
  saveQuiz,
  shareQuiz,
} from "../classes/quizzes.ts";
import { questionReport, reviewQuiz } from "../classes/question-report.ts";
import { classMastery, myMastery } from "../classes/mastery.ts";
import { AUTHORS } from "../courses/workflow.ts";
import { CLASS_ROLES } from "../classes/shared.ts";
import { COMPARES_PER_MINUTE, examSimilarity } from "../classes/similarity.ts";
import { enforceLimit } from "../rate-limit.ts";

const SAVES_PER_MINUTE = 120;

/** Trắc nghiệm, kỳ thi và lượt làm bài. Mọi mốc giờ đều là giờ máy chủ. */
export function assessmentService(deps: Dependencies): ServiceSchema {
  const { db, storage, limiter } = deps;
  const defineAction = actionFactory(deps);
  const showExam = async (id: string, user: AuthUser) => ({
    data: await loadTeacherExam(db, storage, id, user),
  });
  return {
    name: "assessment",
    actions: {
      attempt: defineAction({
        access: "user",
        input: idInputSchema,
        handler: async ({ input, user }) => ({
          data: await loadAttempt(db, storage, input.id, user.id),
        }),
      }),

      saveAnswers: defineAction({
        access: "user",
        input: saveAnswersInputSchema,
        async handler({ input: { id, answers }, user }) {
          await enforceLimit(limiter, `autosave:${user.id}`, SAVES_PER_MINUTE, 60);
          const savedAt = await saveAnswers(db, id, user.id, answers, false);
          return { data: { savedAt: savedAt.toISOString() } };
        },
      }),

      submitAttempt: defineAction({
        access: "user",
        input: saveAnswersInputSchema,
        async handler({ input: { id, answers }, user }) {
          await saveAnswers(db, id, user.id, answers, true);
          return { data: await loadAttempt(db, storage, id, user.id) };
        },
      }),

      /** Ngân hàng câu hỏi: tìm, bốc, gom thành bộ mới, gắn chủ đề và mức độ. */
      bank: defineAction({
        access: AUTHORS,
        input: bankQuerySchema,
        handler: ({ input, user }) => listBank(db, storage, user, input),
      }),

      draw: defineAction({
        access: AUTHORS,
        input: drawBodySchema,
        async handler({ input, user }) {
          roomFor(input.rows, input.taken);
          return { data: await drawQuestions(db, storage, user, input) };
        },
      }),

      quizFromBank: defineAction({
        access: AUTHORS,
        input: quizFromBankBodySchema,
        async handler({ input, user }) {
          const id = await quizFromBank(db, user, input);
          return { data: await loadQuiz(db, storage, id, user) };
        },
      }),

      tag: defineAction({
        access: AUTHORS,
        input: tagBodySchema,
        async handler({ input: { tags }, user }) {
          await tagQuestions(db, user, tags);
          return { data: tags };
        },
      }),

      teacherAttempt: defineAction({
        access: CLASS_ROLES,
        input: idInputSchema,
        handler: async ({ input, user }) => ({
          data: await loadTeacherAttempt(db, storage, input.id, user),
        }),
      }),

      /** Chấm một câu tự luận theo từng ý. */
      gradeEssay: defineAction({
        access: CLASS_ROLES,
        input: gradeEssayInputSchema,
        async handler({ input: { id, ...body }, user }) {
          await gradeEssay(db, id, user, body);
          return { data: await loadTeacherAttempt(db, storage, id, user) };
        },
      }),

      /** Bản đồ kiến thức: của chính em, và của cả lớp cho giáo viên. */
      mastery: defineAction({
        access: "user",
        input: masteryQuerySchema,
        handler: async ({ input, user }) => ({
          data: await myMastery(db, user.id, input.subject, input.grade),
        }),
      }),

      classMastery: defineAction({
        access: CLASS_ROLES,
        input: idInputSchema,
        handler: async ({ input, user }) => ({ data: await classMastery(db, input.id, user) }),
      }),

      listQuizzes: defineAction({
        access: AUTHORS,
        handler: async ({ user }) => ({ data: await listQuizzes(db, user) }),
      }),

      createQuiz: defineAction({
        access: AUTHORS,
        input: createQuizInputSchema,
        async handler({ input, user, meta }) {
          const id = await createQuiz(db, input, user);
          meta.$statusCode = 201;
          return { data: await loadQuiz(db, storage, id, user) };
        },
      }),

      copyQuiz: defineAction({
        access: AUTHORS,
        input: idInputSchema,
        async handler({ input, user, meta }) {
          const id = await copyQuiz(db, input.id, user);
          meta.$statusCode = 201;
          return { data: await loadQuiz(db, storage, id, user) };
        },
      }),

      getQuiz: defineAction({
        access: AUTHORS,
        input: idInputSchema,
        handler: async ({ input, user }) => ({ data: await loadQuiz(db, storage, input.id, user) }),
      }),

      saveQuiz: defineAction({
        access: AUTHORS,
        input: saveQuizInputSchema,
        async handler({ input: { id, ...content }, user }) {
          await saveQuiz(db, id, user, content);
          return { data: await loadQuiz(db, storage, id, user) };
        },
      }),

      removeQuiz: defineAction({
        access: AUTHORS,
        input: idInputSchema,
        async handler({ input, user }) {
          await removeQuiz(db, input.id, user);
          return { data: await listQuizzes(db, user) };
        },
      }),

      shareQuiz: defineAction({
        access: AUTHORS,
        input: shareInputSchema,
        async handler({ input, user }) {
          return { data: { share: await shareQuiz(db, input.id, input.action, user) } };
        },
      }),

      lobby: defineAction({
        access: "user",
        input: idInputSchema,
        handler: async ({ input, user }) => ({ data: await loadLobby(db, input.id, user.id) }),
      }),

      startExam: defineAction({
        access: "user",
        input: idInputSchema,
        async handler({ input, user, meta }) {
          const id = await startExam(db, input.id, user.id);
          meta.$statusCode = 201;
          return { data: { id } };
        },
      }),

      createExam: defineAction({
        access: CLASS_ROLES,
        input: createExamInputSchema,
        async handler({ input, user, meta }) {
          const id = await createExam(db, input.id, user, input.title);
          meta.$statusCode = 201;
          return showExam(id, user);
        },
      }),

      copyExam: defineAction({
        access: CLASS_ROLES,
        input: copyToClassInputSchema,
        async handler({ input, user, meta }) {
          const id = await copyExam(db, input.id, input.classroomId, user);
          meta.$statusCode = 201;
          return showExam(id, user);
        },
      }),

      getExam: defineAction({
        access: CLASS_ROLES,
        input: idInputSchema,
        handler: ({ input, user }) => showExam(input.id, user),
      }),

      /** Cả lớp làm từng câu thế nào, và gom câu hay sai thành bộ ôn. */
      examQuestions: defineAction({
        access: CLASS_ROLES,
        input: idInputSchema,
        handler: async ({ input, user }) => ({
          data: await questionReport(db, storage, "exam", input.id, user),
        }),
      }),

      examReview: defineAction({
        access: CLASS_ROLES,
        input: reviewQuizInputSchema,
        async handler({ input: { id, ...body }, user, meta }) {
          const made = await reviewQuiz(db, "exam", id, user, body);
          meta.$statusCode = 201;
          return { data: await loadQuiz(db, storage, made, user) };
        },
      }),

      examSimilarity: defineAction({
        access: CLASS_ROLES,
        input: idInputSchema,
        async handler({ input, user }) {
          await enforceLimit(limiter, `similar:${user.id}`, COMPARES_PER_MINUTE, 60);
          return { data: await examSimilarity(db, input.id, user) };
        },
      }),

      saveExam: defineAction({
        access: CLASS_ROLES,
        input: saveExamInputSchema,
        async handler({ input: { id, ...content }, user }) {
          await saveExam(db, id, user, content);
          return showExam(id, user);
        },
      }),

      moveExam: defineAction({
        access: CLASS_ROLES,
        input: examTransitionInputSchema,
        async handler({ input: { id, action }, user }) {
          await moveExam(db, id, user, action);
          return showExam(id, user);
        },
      }),
    },
  };
}
