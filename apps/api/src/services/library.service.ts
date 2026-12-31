import {
  answerReviewInputSchema,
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
} from "@thayquyt/contracts";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import type { AuthUser } from "../auth/sessions.ts";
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
