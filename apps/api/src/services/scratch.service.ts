import {
  activityListQuerySchema,
  createActivityInputSchema,
  gradingListQuerySchema,
  idInputSchema,
  projectListQuerySchema,
  reviewInputSchema,
  saveActivityInputSchema,
  SCRATCH_SUBMISSIONS_PER_MINUTE,
  submitProjectInputSchema,
  transitionInputSchema,
} from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { and, asc, count, desc, eq, isNull, like, type SQL } from "drizzle-orm";
import type { ServiceSchema } from "moleculer";
import { z } from "zod";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import { containing, insertWithSlug } from "../courses/text.ts";
import { AUTHORS, startTransition } from "../courses/workflow.ts";
import { enforceLimit } from "../rate-limit.ts";
import {
  assertReady,
  createVersion,
  listTeacherActivities,
  loadActivity,
  lockActivity,
  newActivity,
  publicActivities,
  publicActivity,
  saveActivity,
} from "../scratch/store.ts";
import {
  gradable,
  listGrading,
  listProjects,
  loadGrading,
  reviewProject,
  submitProject,
} from "../scratch/submissions.ts";

const { auditLogs, scratchActivities, scratchActivityVersions, scratchSubmissions } = schema;
const PAGE_SIZE = 20;

/** Hoạt động Scratch. Dự án do giáo viên chấm, không bao giờ đi qua máy chấm code. */
export function scratchService(deps: Dependencies): ServiceSchema {
  const { db, limiter, storage } = deps;
  const defineAction = actionFactory(deps);
  const live = eq(scratchActivityVersions.id, scratchActivities.publishedVersionId);
  return {
    name: "scratch",
    actions: {
      list: defineAction({
        access: "public",
        input: activityListQuerySchema,
        async handler({ input: { difficulty, q, page } }) {
          const filters: SQL[] = [];
          if (difficulty) filters.push(eq(scratchActivityVersions.difficulty, difficulty));
          if (q) filters.push(like(scratchActivityVersions.searchText, containing(q)));
          const where = and(...filters);
          const [counted] = await db
            .select({ total: count() })
            .from(scratchActivities)
            .innerJoin(scratchActivityVersions, live)
            .where(where);
          const data = await publicActivities(db)
            .where(where)
            .orderBy(desc(scratchActivityVersions.createdAt), asc(scratchActivities.id))
            .limit(PAGE_SIZE)
            .offset((page - 1) * PAGE_SIZE);
          return { data, meta: { page, pageSize: PAGE_SIZE, total: counted?.total ?? 0 } };
        },
      }),

      get: defineAction({
        access: "public",
        input: z.object({ slug: z.string().max(100) }),
        handler: async ({ input }) => ({ data: await publicActivity(db, input.slug) }),
      }),

      submit: defineAction({
        access: "user",
        input: submitProjectInputSchema,
        async handler({ input: { activityId, ...project }, user, meta }) {
          await enforceLimit(limiter, `scratch:${user.id}`, SCRATCH_SUBMISSIONS_PER_MINUTE, 60);
          const data = await submitProject(db, storage, activityId, user.id, project);
          meta.$statusCode = 201;
          return { data };
        },
      }),

      history: defineAction({
        access: "user",
        input: projectListQuerySchema,
        async handler({ input: { activity, item, page }, user }) {
          const filters: SQL[] = [eq(scratchSubmissions.userId, user.id)];
          if (activity !== undefined) {
            const [found] = await db
              .select({ id: scratchActivities.id })
              .from(scratchActivities)
              .where(eq(scratchActivities.slug, activity));
            if (!found) return { data: [], meta: { page, pageSize: PAGE_SIZE, total: 0 } };
            filters.push(
              eq(scratchSubmissions.activityId, found.id),
              item
                ? eq(scratchSubmissions.assignmentItemId, item)
                : isNull(scratchSubmissions.assignmentItemId),
            );
          }
          const where = and(...filters) as SQL;
          return {
            data: await listProjects(db, storage, where, PAGE_SIZE, (page - 1) * PAGE_SIZE),
            meta: { page, pageSize: PAGE_SIZE, total: await db.$count(scratchSubmissions, where) },
          };
        },
      }),

      listMine: defineAction({
        access: AUTHORS,
        handler: async ({ user }) => ({ data: await listTeacherActivities(db, user) }),
      }),

      create: defineAction({
        access: AUTHORS,
        input: createActivityInputSchema,
        async handler({ input, user, meta }) {
          const id = await insertWithSlug(input.title, "scratch", (slug) =>
            db
              .insert(scratchActivities)
              .values({ ...newActivity(input), slug, createdBy: user.id })
              .onConflictDoNothing({ target: scratchActivities.slug })
              .returning({ id: scratchActivities.id }),
          );
          meta.$statusCode = 201;
          return { data: await loadActivity(db, id, user) };
        },
      }),

      getMine: defineAction({
        access: AUTHORS,
        input: idInputSchema,
        handler: async ({ input, user }) => ({ data: await loadActivity(db, input.id, user) }),
      }),

      save: defineAction({
        access: AUTHORS,
        input: saveActivityInputSchema,
        async handler({ input: { id, ...content }, user }) {
          await saveActivity(db, id, user, content);
          return { data: await loadActivity(db, id, user) };
        },
      }),

      transition: defineAction({
        access: AUTHORS,
        input: transitionInputSchema,
        async handler({ input: { id, action, note }, user }) {
          await db.transaction(async (tx) => {
            const activity = await lockActivity(tx, id, user);
            const { before, status } = startTransition(activity, action, user);
            let publishedVersionId = activity.publishedVersionId;
            let version: number | undefined;
            if (action === "submit" || action === "publish") {
              const content = assertReady(activity);
              if (action === "publish") {
                const created = await createVersion(tx, id, content, user.id);
                publishedVersionId = created.id;
                version = created.version;
              }
            }
            if (action === "archive") publishedVersionId = null;
            await tx
              .update(scratchActivities)
              .set({ status, publishedVersionId, reviewNote: action === "reject" ? note : null })
              .where(eq(scratchActivities.id, id));
            await tx.insert(auditLogs).values({
              actorUserId: user.id,
              action: `scratch_activity.${action}`,
              resourceType: "scratch_activity",
              resourceId: id,
              beforeJson: { status: before },
              afterJson: { status, version },
            });
          });
          return { data: await loadActivity(db, id, user) };
        },
      }),

      grading: defineAction({
        access: AUTHORS,
        input: gradingListQuerySchema,
        async handler({ input: { status, activity, page }, user }) {
          const where = and(
            gradable(user),
            eq(scratchSubmissions.status, status),
            activity ? eq(scratchSubmissions.activityId, activity) : undefined,
          );
          const [counted] = await db
            .select({ total: count() })
            .from(scratchSubmissions)
            .innerJoin(scratchActivities, eq(scratchActivities.id, scratchSubmissions.activityId))
            .where(where);
          const waiting = status === "SUBMITTED";
          return {
            data: await listGrading(db, where, waiting, PAGE_SIZE, (page - 1) * PAGE_SIZE),
            meta: { page, pageSize: PAGE_SIZE, total: counted?.total ?? 0 },
          };
        },
      }),

      gradingDetail: defineAction({
        access: AUTHORS,
        input: idInputSchema,
        handler: async ({ input, user }) => ({
          data: await loadGrading(db, storage, input.id, user),
        }),
      }),

      review: defineAction({
        access: AUTHORS,
        input: reviewInputSchema,
        async handler({ input, user }) {
          await reviewProject(db, user, input);
          return { data: await loadGrading(db, storage, input.id, user) };
        },
      }),
    },
  };
}
