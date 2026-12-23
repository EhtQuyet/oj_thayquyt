import { schema } from "@thayquyt/db";
import { asc } from "drizzle-orm";
import type { ServiceSchema } from "moleculer";
import type { Dependencies } from "../app.ts";

export function catalogService({ db }: Dependencies): ServiceSchema {
  const { educationLevels } = schema;
  return {
    name: "catalog",
    actions: {
      async educationLevels() {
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
    },
  };
}
