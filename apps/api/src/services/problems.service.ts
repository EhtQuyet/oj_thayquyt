import {
  createProblemInputSchema,
  idInputSchema,
  nextProblemInputSchema,
  problemListQuerySchema,
  saveProblemInputSchema,
  transitionInputSchema,
} from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { and, arrayContains, count, eq, like, type SQL } from "drizzle-orm";
import type { ServiceSchema } from "moleculer";
import { z } from "zod";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import { containing, insertWithSlug } from "../courses/text.ts";
import { AUTHORS, startTransition } from "../courses/workflow.ts";
import { countTopics, nextProblem } from "../problems/path.ts";
import {
  assertReady,
  createVersion,
  listTeacherProblems,
  loadProblem,
  lockProblem,
  newProblem,
  publicProblem,
  publicProblems,
  readSolution,
  saveProblem,
} from "../problems/store.ts";

const { auditLogs, problems, problemVersions } = schema;
const PAGE_SIZE = 20;

/** Ngân hàng bài tập. Quyền của người soạn được kiểm tra trong problems/store.ts. */
export function problemsService(deps: Dependencies): ServiceSchema {
  const { db } = deps;
  const defineAction = actionFactory(deps);
  return {
    name: "problems",
    actions: {
      list: defineAction({
        access: "public",
        input: problemListQuerySchema,
        async handler({ input: { difficulty, topic, language, q, page } }) {
          const filters: SQL[] = [];
          if (difficulty) filters.push(eq(problemVersions.difficulty, difficulty));
          if (topic) filters.push(arrayContains(problemVersions.topics, [topic]));
          if (language) filters.push(arrayContains(problemVersions.languages, [language]));
          if (q) filters.push(like(problemVersions.searchText, containing(q)));
          const where = and(...filters);
          const [counted] = await db
            .select({ total: count() })
            .from(problems)
            .innerJoin(problemVersions, eq(problemVersions.id, problems.publishedVersionId))
            .where(where);
          const data = await publicProblems(db, where, {
            limit: PAGE_SIZE,
            offset: (page - 1) * PAGE_SIZE,
            // Đang xem một chủ đề thì chỉ còn xếp theo độ khó.
            byPath: topic === undefined,
          });
          return { data, meta: { page, pageSize: PAGE_SIZE, total: counted?.total ?? 0 } };
        },
      }),

      topics: defineAction({
        access: "public",
        handler: async () => ({ data: await countTopics(db) }),
      }),

      next: defineAction({
        access: "user",
        input: nextProblemInputSchema,
        handler: async ({ input, user }) => ({
          data: await nextProblem(db, user.id, input.after),
        }),
      }),

      get: defineAction({
        access: "public",
        input: z.object({ slug: z.string().max(100) }),
        handler: async ({ input }) => ({ data: await publicProblem(db, input.slug) }),
      }),

      solution: defineAction({
        access: "user",
        input: z.object({ slug: z.string().max(100) }),
        handler: async ({ input, user }) => ({ data: await readSolution(db, input.slug, user) }),
      }),

      listMine: defineAction({
        access: AUTHORS,
        handler: async ({ user }) => ({ data: await listTeacherProblems(db, user) }),
      }),

      create: defineAction({
        access: AUTHORS,
        input: createProblemInputSchema,
        async handler({ input, user, meta }) {
          const id = await insertWithSlug(input.title, "bai-tap", (slug) =>
            db
              .insert(problems)
              .values({ ...newProblem(input), slug, createdBy: user.id })
              .onConflictDoNothing({ target: problems.slug })
              .returning({ id: problems.id }),
          );
          meta.$statusCode = 201;
          return { data: await loadProblem(db, id, user) };
        },
      }),

      getMine: defineAction({
        access: AUTHORS,
        input: idInputSchema,
        handler: async ({ input, user }) => ({ data: await loadProblem(db, input.id, user) }),
      }),

      save: defineAction({
        access: AUTHORS,
        input: saveProblemInputSchema,
        async handler({ input: { id, ...content }, user }) {
          await saveProblem(db, id, user, content);
          return { data: await loadProblem(db, id, user) };
        },
      }),

      transition: defineAction({
        access: AUTHORS,
        input: transitionInputSchema,
        async handler({ input: { id, action, note }, user }) {
          await db.transaction(async (tx) => {
            const problem = await lockProblem(tx, id, user);
            const { before, status } = startTransition(problem, action, user);
            let publishedVersionId = problem.publishedVersionId;
            let version: number | undefined;
            if (action === "submit" || action === "publish") {
              const content = assertReady(problem);
              if (action === "publish") {
                const created = await createVersion(tx, id, content, user.id);
                publishedVersionId = created.id;
                version = created.version;
              }
            }
            if (action === "archive") publishedVersionId = null;
            await tx
              .update(problems)
              .set({ status, publishedVersionId, reviewNote: action === "reject" ? note : null })
              .where(eq(problems.id, id));
            await tx.insert(auditLogs).values({
              actorUserId: user.id,
              action: `problem.${action}`,
              resourceType: "problem",
              resourceId: id,
              beforeJson: { status: before },
              afterJson: { status, version },
            });
          });
          return { data: await loadProblem(db, id, user) };
        },
      }),
    },
  };
}
