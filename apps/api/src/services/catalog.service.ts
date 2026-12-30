import { courseListQuerySchema, gradesOf } from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { and, asc, count, desc, eq, isNull, like, or, type SQL } from "drizzle-orm";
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
  /** Khoá dùng chung cho cả cấp cũng hợp với em đang tìm theo lớp. */
  const forGrade = (grade: number) => {
    const level = ["tieu-hoc", "thcs", "thpt"].find((code) => gradesOf(code).includes(grade));
    return or(
      eq(courseVersions.grade, grade),
      and(isNull(courseVersions.grade), eq(educationLevels.code, level ?? "")),
    );
  };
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
        async handler({ input: { subject, grade, level, language, difficulty, q, page } }) {
          const filters: SQL[] = [];
          if (subject) filters.push(eq(courseVersions.subject, subject));
          const ofGrade = grade && forGrade(grade);
          if (ofGrade) filters.push(ofGrade);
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
