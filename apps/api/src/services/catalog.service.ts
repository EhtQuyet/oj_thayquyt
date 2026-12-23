import { schema } from "@thayquyt/db";
import { asc } from "drizzle-orm";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";

export function catalogService(deps: Dependencies): ServiceSchema {
  const { db } = deps;
  const defineAction = actionFactory(deps);
  const { educationLevels } = schema;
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
    },
  };
}
