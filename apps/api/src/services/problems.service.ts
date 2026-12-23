import {
  type CourseStatus,
  createProblemInputSchema,
  idInputSchema,
  problemListQuerySchema,
  saveProblemInputSchema,
  transitionInputSchema,
} from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { and, arrayContains, asc, count, desc, eq, like, type SQL } from "drizzle-orm";
import type { ServiceSchema } from "moleculer";
import { z } from "zod";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import { containing, insertWithSlug } from "../courses/text.ts";
import { allowedActions, AUTHORS, isPublisher, NEXT_STATUS } from "../courses/workflow.ts";
import { AppError } from "../errors.ts";
import {
  assertReady,
  createVersion,
  listTeacherProblems,
  loadProblem,
  lockProblem,
  newProblem,
  publicProblem,
  publicProblems,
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
        async handler({ input: { difficulty, language, q, page } }) {
          const filters: SQL[] = [];
          if (difficulty) filters.push(eq(problemVersions.difficulty, difficulty));
          if (language) filters.push(arrayContains(problemVersions.languages, [language]));
          if (q) filters.push(like(problemVersions.searchText, containing(q)));
          const where = and(...filters);
          const [counted] = await db
            .select({ total: count() })
            .from(problems)
            .innerJoin(problemVersions, eq(problemVersions.id, problems.publishedVersionId))
            .where(where);
          const data = await publicProblems(db)
            .where(where)
            .orderBy(desc(problemVersions.createdAt), asc(problems.id))
            .limit(PAGE_SIZE)
            .offset((page - 1) * PAGE_SIZE);
          return { data, meta: { page, pageSize: PAGE_SIZE, total: counted?.total ?? 0 } };
        },
      }),

      get: defineAction({
        access: "public",
        input: z.object({ slug: z.string().max(100) }),
        handler: async ({ input }) => ({ data: await publicProblem(db, input.slug) }),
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
            const before = problem.status as CourseStatus;
            const allowed = allowedActions(before, {
              publisher: isPublisher(user),
              owner: problem.createdBy === user.id,
            });
            if (!allowed.includes(action)) {
              throw new AppError(
                409,
                "INVALID_TRANSITION",
                "Bài vừa đổi trạng thái hoặc bạn không được làm việc này. Tải lại trang để xem.",
              );
            }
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
            const status = NEXT_STATUS[action];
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
