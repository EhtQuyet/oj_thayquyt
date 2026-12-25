import { courseListQuerySchema } from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { and, asc, count, desc, eq, like, type SQL } from "drizzle-orm";
import type { ServiceSchema } from "moleculer";
import { z } from "zod";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import { publicCourse, publicCourses, withCover } from "../courses/store.ts";
import { containing } from "../courses/text.ts";

const PAGE_SIZE = 12;

export function catalogService(deps: Dependencies): ServiceSchema {
  const { db, storage } = deps;
  const defineAction = actionFactory(deps);
  const { courses, courseVersions, educationLevels } = schema;
  return {
    name: "catalog",
    actions: {
      educationLevels: defineAction({
        access: "public",
        async handler() {
          const data = await db
            .select({
              id: educationLevels.id,
              code: educationLevels.code,
              name: educationLevels.name,
            })
            .from(educationLevels)
            .orderBy(asc(educationLevels.sortOrder));
          return { data };
        },
      }),

      courses: defineAction({
        access: "public",
        input: courseListQuerySchema,
        async handler({ input: { level, language, difficulty, q, page } }) {
          const filters: SQL[] = [];
          if (level) filters.push(eq(educationLevels.code, level));
          if (language) filters.push(eq(courseVersions.language, language));
          if (difficulty) filters.push(eq(courseVersions.difficulty, difficulty));
          if (q) filters.push(like(courseVersions.searchText, containing(q)));
          const where = and(...filters);
          const [counted] = await db
            .select({ total: count() })
            .from(courses)
            .innerJoin(courseVersions, eq(courseVersions.id, courses.publishedVersionId))
            .innerJoin(educationLevels, eq(educationLevels.id, courseVersions.educationLevelId))
            .where(where);
          const rows = await publicCourses(db)
            .where(where)
            .orderBy(
              asc(educationLevels.sortOrder),
              desc(courseVersions.createdAt),
              asc(courses.id),
            )
            .limit(PAGE_SIZE)
            .offset((page - 1) * PAGE_SIZE);
          const data = await Promise.all(rows.map((row) => withCover(storage, row)));
          return { data, meta: { page, pageSize: PAGE_SIZE, total: counted?.total ?? 0 } };
        },
      }),

      course: defineAction({
        access: "public",
        input: z.object({ slug: z.string().max(100) }),
        handler: async ({ input }) => ({ data: await publicCourse(db, storage, input.slug) }),
      }),
    },
  };
}
