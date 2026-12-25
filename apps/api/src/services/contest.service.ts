import {
  contestTransitionInputSchema,
  createContestInputSchema,
  idInputSchema,
  saveContestInputSchema,
} from "@thayquyt/contracts";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import type { AuthUser } from "../auth/sessions.ts";
import { COMPARES_PER_MINUTE } from "../classes/similarity.ts";
import {
  contestSimilarity,
  copyContest,
  createContest,
  joinContest,
  listContests,
  listOwnContests,
  loadContest,
  loadOwnContest,
  moveContest,
  openContests,
  saveContest,
} from "../contests/contests.ts";
import { CONTEST_ROLES } from "../contests/entry.ts";
import { enforceLimit } from "../rate-limit.ts";

/** Contest có bảng điểm. Bài nộp đi qua service chấm bài, ở đây chỉ đọc ra để xếp hạng. */
export function contestService(deps: Dependencies): ServiceSchema {
  const { db, limiter } = deps;
  const defineAction = actionFactory(deps);
  const showOwn = async (id: string, user: AuthUser) => ({
    data: await loadOwnContest(db, id, user),
  });
  return {
    name: "contest",
    actions: {
      list: defineAction({
        access: "user",
        handler: async ({ user }) => ({
          data: {
            items: await listContests(db, user.id),
            serverNow: new Date().toISOString(),
          },
        }),
      }),

      open: defineAction({
        access: "public",
        handler: async () => ({
          data: { items: await openContests(db), serverNow: new Date().toISOString() },
        }),
      }),

      get: defineAction({
        access: "user",
        input: idInputSchema,
        handler: async ({ input, user }) => ({ data: await loadContest(db, input.id, user.id) }),
      }),

      join: defineAction({
        access: "user",
        input: idInputSchema,
        async handler({ input, user }) {
          await joinContest(db, input.id, user.id);
          return { data: await loadContest(db, input.id, user.id) };
        },
      }),

      listMine: defineAction({
        access: CONTEST_ROLES,
        handler: async ({ user }) => ({ data: await listOwnContests(db, user) }),
      }),

      create: defineAction({
        access: CONTEST_ROLES,
        input: createContestInputSchema,
        async handler({ input, user, meta }) {
          const id = await createContest(db, user, input.title);
          meta.$statusCode = 201;
          return showOwn(id, user);
        },
      }),

      copy: defineAction({
        access: CONTEST_ROLES,
        input: idInputSchema,
        async handler({ input, user, meta }) {
          const id = await copyContest(db, input.id, user);
          meta.$statusCode = 201;
          return showOwn(id, user);
        },
      }),

      getMine: defineAction({
        access: CONTEST_ROLES,
        input: idInputSchema,
        handler: ({ input, user }) => showOwn(input.id, user),
      }),

      save: defineAction({
        access: CONTEST_ROLES,
        input: saveContestInputSchema,
        async handler({ input: { id, ...content }, user }) {
          await saveContest(db, id, user, content);
          return showOwn(id, user);
        },
      }),

      move: defineAction({
        access: CONTEST_ROLES,
        input: contestTransitionInputSchema,
        async handler({ input: { id, action }, user }) {
          await moveContest(db, id, user, action);
          return showOwn(id, user);
        },
      }),

      similarity: defineAction({
        access: CONTEST_ROLES,
        input: idInputSchema,
        async handler({ input, user }) {
          await enforceLimit(limiter, `similar:${user.id}`, COMPARES_PER_MINUTE, 60);
          return { data: await contestSimilarity(db, input.id, user) };
        },
      }),
    },
  };
}
