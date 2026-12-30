import {
  createPaperInputSchema,
  idInputSchema,
  paperTransitionInputSchema,
  savePaperInputSchema,
} from "@thayquyt/contracts";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import { PAPER_ROLES } from "../papers/entry.ts";
import {
  createPaper,
  currentTrial,
  finishTrial,
  listAllPapers,
  listPapers,
  loadPaper,
  loadPaperDraft,
  loadTrial,
  movePaper,
  savePaper,
  startTrial,
} from "../papers/papers.ts";
import { enforceLimit } from "../rate-limit.ts";

const TRIALS_PER_HOUR = 20;

/** Đề thi các năm và các lượt thi thử. Bài nộp đi qua service chấm bài, ở đây chỉ đọc ra để tính điểm. */
export function paperService(deps: Dependencies): ServiceSchema {
  const { db, limiter } = deps;
  const defineAction = actionFactory(deps);
  const showDraft = async (id: string) => ({ data: await loadPaperDraft(db, id) });
  return {
    name: "paper",
    actions: {
      list: defineAction({
        access: "anyone",
        async handler({ user }) {
          const [items, running] = await Promise.all([
            listPapers(db, user?.id ?? null),
            user && currentTrial(db, user.id),
          ]);
          return { data: { items, running, serverNow: new Date().toISOString() } };
        },
      }),

      get: defineAction({
        access: "anyone",
        input: idInputSchema,
        handler: async ({ input, user }) => ({
          data: await loadPaper(db, input.id, user?.id ?? null),
        }),
      }),

      start: defineAction({
        access: "user",
        input: idInputSchema,
        async handler({ input, user, meta }) {
          await enforceLimit(limiter, `trial:${user.id}`, TRIALS_PER_HOUR, 3600);
          const id = await startTrial(db, input.id, user.id);
          meta.$statusCode = 201;
          return { data: await loadTrial(db, id, user.id) };
        },
      }),

      trial: defineAction({
        access: "user",
        input: idInputSchema,
        handler: async ({ input, user }) => ({ data: await loadTrial(db, input.id, user.id) }),
      }),

      finish: defineAction({
        access: "user",
        input: idInputSchema,
        async handler({ input, user }) {
          await finishTrial(db, input.id, user.id);
          return { data: await loadTrial(db, input.id, user.id) };
        },
      }),

      listAll: defineAction({
        access: PAPER_ROLES,
        handler: async () => ({ data: await listAllPapers(db) }),
      }),

      create: defineAction({
        access: PAPER_ROLES,
        input: createPaperInputSchema,
        async handler({ input, user, meta }) {
          const id = await createPaper(db, user, input);
          meta.$statusCode = 201;
          return showDraft(id);
        },
      }),

      draft: defineAction({
        access: PAPER_ROLES,
        input: idInputSchema,
        handler: ({ input }) => showDraft(input.id),
      }),

      save: defineAction({
        access: PAPER_ROLES,
        input: savePaperInputSchema,
        async handler({ input: { id, ...content }, user }) {
          await savePaper(db, id, user, content);
          return showDraft(id);
        },
      }),

      move: defineAction({
        access: PAPER_ROLES,
        input: paperTransitionInputSchema,
        async handler({ input: { id, action }, user }) {
          await movePaper(db, id, user, action);
          return showDraft(id);
        },
      }),
    },
  };
}
