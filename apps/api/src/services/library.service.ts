import {
  answerJourneyInputSchema,
  checkInputSchema,
  fixQuestionInputSchema,
  markQuestionInputSchema,
  answerReviewInputSchema,
  journeyQuerySchema,
  createJourneyInputSchema,
  saveJourneyInputSchema,
  createDocumentInputSchema,
  finishGameInputSchema,
  gamesQuerySchema,
  startGameBodySchema,
  createSubjectInputSchema,
  idInputSchema,
  ofSubjectQuerySchema,
  orderSubjectsInputSchema,
  reviewQuerySchema,
  saveDocumentInputSchema,
  saveSubjectInputSchema,
  shareInputSchema,
  subjectInputSchema,
  adoptPetInputSchema,
  buyPetItemInputSchema,
  feedPetInputSchema,
  petTaskInputSchema,
  placePetItemInputSchema,
  savePetInputSchema,
} from "@thayquyt/contracts";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import type { AuthUser } from "../auth/sessions.ts";
import { CLASS_ROLES } from "../classes/shared.ts";
import { AUTHORS } from "../courses/workflow.ts";
import {
  createDocument,
  listDocuments,
  listTeacherDocuments,
  removeDocument,
  saveDocument,
  shareDocument,
} from "../library/documents.ts";
import { finishGame, listGames, startGame } from "../games/rounds.ts";
import {
  adoptPet,
  buyPetItem,
  claimTask,
  feedPet,
  petHome,
  placePetItem,
  savePet,
} from "../pets/home.ts";
import {
  answerJourney,
  listJourney,
  journeyWallet,
  journeyWorld,
  readJourney,
  startJourney,
} from "../journey/runs.ts";
import {
  createChapter,
  journeyReport,
  listChapters,
  loadChapter,
  removeChapter,
  saveChapter,
  shareChapter,
} from "../journey/studio.ts";
import { fixQuestion, loadCheck, markQuestion } from "../library/checks.ts";
import { enforceLimit } from "../rate-limit.ts";
import { listPractice, startPractice } from "../library/practice.ts";
import { answerReview, loadReview } from "../library/reviews.ts";
import {
  createSubject,
  listSubjects,
  orderSubjects,
  removeSubject,
  saveSubject,
} from "../library/subjects.ts";

const GAMES_PER_HOUR = 60;
const JOURNEY_PER_HOUR = 60;
/** Đủ cho em làm nhanh, chặn máy dò đáp án. */
const ANSWERS_PER_HOUR = 400;

/** Khu của từng môn: bộ tự luyện và tài liệu. */
export function libraryService(deps: Dependencies): ServiceSchema {
  const { db, storage, limiter } = deps;
  const defineAction = actionFactory(deps);
  const desk = async (user: AuthUser) => ({ data: await listTeacherDocuments(db, storage, user) });
  const shelf = async () => ({ data: await listSubjects(db, storage) });
  return {
    name: "library",
    actions: {
      subjects: defineAction({
        access: "public",
        handler: shelf,
      }),

      createSubject: defineAction({
        access: ["admin"],
        input: createSubjectInputSchema,
        async handler({ input, user, meta }) {
          await createSubject(db, input, user);
          meta.$statusCode = 201;
          return shelf();
        },
      }),

      saveSubject: defineAction({
        access: ["admin"],
        input: saveSubjectInputSchema,
        async handler({ input: { subject, ...values }, user }) {
          await saveSubject(db, subject, values, user);
          return shelf();
        },
      }),

      orderSubjects: defineAction({
        access: ["admin"],
        input: orderSubjectsInputSchema,
        async handler({ input }) {
          await orderSubjects(db, input.subjects);
          return shelf();
        },
      }),

      removeSubject: defineAction({
        access: ["admin"],
        input: subjectInputSchema,
        async handler({ input, user }) {
          await removeSubject(db, input.subject, user);
          return shelf();
        },
      }),

      practice: defineAction({
        access: "anyone",
        input: ofSubjectQuerySchema,
        handler: async ({ input, user }) => ({
          data: await listPractice(db, input.subject, user?.id ?? null),
        }),
      }),

      startPractice: defineAction({
        access: "user",
        input: idInputSchema,
        async handler({ input, user, meta }) {
          const id = await startPractice(db, input.id, user.id);
          meta.$statusCode = 201;
          return { data: { id } };
        },
      }),

      reviews: defineAction({
        access: "user",
        input: reviewQuerySchema,
        handler: async ({ input, user }) => ({
          data: await loadReview(db, storage, user.id, input.subject),
        }),
      }),

      answerReview: defineAction({
        access: "user",
        input: answerReviewInputSchema,
        handler: async ({ input, user }) => ({
          data: await answerReview(db, user.id, input.id, input.answer),
        }),
      }),

      /** Trò chơi tiểu học và vườn quýt của em. */
      games: defineAction({
        access: "user",
        input: gamesQuerySchema,
        handler: async ({ input, user }) => ({ data: await listGames(db, user.id, input.subject) }),
      }),

      startGame: defineAction({
        access: "user",
        input: startGameBodySchema,
        async handler({ input, user, meta }) {
          await enforceLimit(limiter, `game:${user.id}`, GAMES_PER_HOUR, 3600);
          const data = await startGame(db, user.id, input);
          meta.$statusCode = 201;
          return { data };
        },
      }),

      finishGame: defineAction({
        access: "user",
        input: finishGameInputSchema,
        handler: async ({ input, user }) => ({
          data: await finishGame(db, user.id, input.id, input.answers),
        }),
      }),

      /** Hành trình của môn: các chặng, sao và chỗ đang dở của em. */
      journey: defineAction({
        access: "user",
        input: journeyQuerySchema,
        handler: async ({ input, user }) => ({ data: await listJourney(db, user, input.subject) }),
      }),

      startJourney: defineAction({
        access: "user",
        input: idInputSchema,
        async handler({ input, user }) {
          await enforceLimit(limiter, `journey:${user.id}`, JOURNEY_PER_HOUR, 3600);
          return { data: await startJourney(db, storage, user, input.id) };
        },
      }),

      journeyRun: defineAction({
        access: "user",
        input: idInputSchema,
        handler: async ({ input, user }) => ({
          data: await readJourney(db, storage, user, input.id),
        }),
      }),

      answerJourney: defineAction({
        access: "user",
        input: answerJourneyInputSchema,
        async handler({ input: { id, ...body }, user }) {
          await enforceLimit(limiter, `journey-answer:${user.id}`, ANSWERS_PER_HOUR, 3600);
          return { data: await answerJourney(db, storage, user, id, body) };
        },
      }),

      /** Bản đồ thế giới và bộ tinh thể: tóm tắt mọi chặng ở mọi môn. */
      journeyWorld: defineAction({
        access: "user",
        handler: async ({ user }) => ({ data: await journeyWorld(db, user) }),
      }),

      journeyWallet: defineAction({
        access: "user",
        handler: async ({ user }) => ({ data: await journeyWallet(db, user) }),
      }),

      /** Nhà thú cưng. Mọi việc ở đây đều trả lại cả nhà sau khi đổi. */
      petHome: defineAction({
        access: "user",
        handler: async ({ user }) => ({ data: await petHome(db, user.id) }),
      }),
      adoptPet: defineAction({
        access: "user",
        input: adoptPetInputSchema,
        async handler({ input: { species, name }, user }) {
          await adoptPet(db, user.id, species, name);
          return { data: await petHome(db, user.id) };
        },
      }),
      savePet: defineAction({
        access: "user",
        input: savePetInputSchema,
        async handler({ input, user }) {
          await savePet(db, user.id, input);
          return { data: await petHome(db, user.id) };
        },
      }),
      feedPet: defineAction({
        access: "user",
        input: feedPetInputSchema,
        async handler({ input, user }) {
          await feedPet(db, user.id, input.food);
          return { data: await petHome(db, user.id) };
        },
      }),
      buyPetItem: defineAction({
        access: "user",
        input: buyPetItemInputSchema,
        async handler({ input, user }) {
          await buyPetItem(db, user.id, input.item);
          return { data: await petHome(db, user.id) };
        },
      }),
      placePetItem: defineAction({
        access: "user",
        input: placePetItemInputSchema,
        async handler({ input, user }) {
          await placePetItem(db, user.id, input.item, input.placed);
          return { data: await petHome(db, user.id) };
        },
      }),
      claimPetTask: defineAction({
        access: "user",
        input: petTaskInputSchema,
        async handler({ input, user }) {
          await claimTask(db, user.id, input.task);
          return { data: await petHome(db, user.id) };
        },
      }),

      questionCheck: defineAction({
        access: AUTHORS,
        input: checkInputSchema,
        handler: async ({ input, user }) => ({ data: await loadCheck(db, storage, input, user) }),
      }),
      markQuestion: defineAction({
        access: AUTHORS,
        input: markQuestionInputSchema,
        handler: async ({ input, user }) => ({ data: await markQuestion(db, input, user) }),
      }),
      fixQuestion: defineAction({
        access: AUTHORS,
        input: fixQuestionInputSchema,
        handler: async ({ input, user }) => ({ data: await fixQuestion(db, input, user) }),
      }),

      journeyDesk: defineAction({
        access: AUTHORS,
        handler: async ({ user }) => ({ data: await listChapters(db, user) }),
      }),

      createJourney: defineAction({
        access: AUTHORS,
        input: createJourneyInputSchema,
        async handler({ input, user, meta }) {
          const id = await createChapter(db, input, user);
          meta.$statusCode = 201;
          return { data: await loadChapter(db, id, user) };
        },
      }),

      journeyChapter: defineAction({
        access: AUTHORS,
        input: idInputSchema,
        handler: async ({ input, user }) => ({ data: await loadChapter(db, input.id, user) }),
      }),

      saveJourney: defineAction({
        access: AUTHORS,
        input: saveJourneyInputSchema,
        async handler({ input: { id, ...content }, user }) {
          await saveChapter(db, id, content, user);
          return { data: await loadChapter(db, id, user) };
        },
      }),

      shareJourney: defineAction({
        access: AUTHORS,
        input: shareInputSchema,
        handler: async ({ input, user }) => ({
          data: { share: await shareChapter(db, input.id, input.action, user) },
        }),
      }),

      removeJourney: defineAction({
        access: AUTHORS,
        input: idInputSchema,
        async handler({ input, user }) {
          await removeChapter(db, input.id, user);
          return { data: await listChapters(db, user) };
        },
      }),

      journeyReport: defineAction({
        access: CLASS_ROLES,
        input: idInputSchema,
        handler: async ({ input, user }) => ({ data: await journeyReport(db, input.id, user) }),
      }),

      documents: defineAction({
        access: "public",
        input: ofSubjectQuerySchema,
        handler: async ({ input }) => ({ data: await listDocuments(db, storage, input.subject) }),
      }),

      teacherDocuments: defineAction({
        access: AUTHORS,
        handler: ({ user }) => desk(user),
      }),

      createDocument: defineAction({
        access: AUTHORS,
        input: createDocumentInputSchema,
        async handler({ input, user, meta }) {
          await createDocument(db, input, user);
          meta.$statusCode = 201;
          return desk(user);
        },
      }),

      saveDocument: defineAction({
        access: AUTHORS,
        input: saveDocumentInputSchema,
        async handler({ input: { id, ...content }, user }) {
          await saveDocument(db, id, content, user);
          return desk(user);
        },
      }),

      shareDocument: defineAction({
        access: AUTHORS,
        input: shareInputSchema,
        async handler({ input, user }) {
          await shareDocument(db, input.id, input.action, user);
          return desk(user);
        },
      }),

      removeDocument: defineAction({
        access: AUTHORS,
        input: idInputSchema,
        async handler({ input, user }) {
          await removeDocument(db, input.id, user);
          return desk(user);
        },
      }),
    },
  };
}
