import { updateMeInputSchema } from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { eq } from "drizzle-orm";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import { educationLevelId, loadMe } from "../auth/me.ts";

const { studentProfiles, users } = schema;

export function meService(deps: Dependencies): ServiceSchema {
  const { db } = deps;
  const defineAction = actionFactory(deps);
  return {
    name: "me",
    actions: {
      get: defineAction({
        access: "user",
        handler: async ({ user }) => ({ data: await loadMe(db, user.id) }),
      }),

      update: defineAction({
        access: "user",
        input: updateMeInputSchema,
        async handler({ input, user }) {
          const { displayName, educationLevel, publicNickname, learningGoal, grade } = input;
          const profile = {
            publicNickname,
            learningGoal,
            grade,
            educationLevelId: educationLevel && (await educationLevelId(db, educationLevel)),
          };
          await db.transaction(async (tx) => {
            if (displayName !== undefined) {
              await tx.update(users).set({ displayName }).where(eq(users.id, user.id));
            }
            if (Object.values(profile).some((v) => v !== undefined)) {
              await tx
                .update(studentProfiles)
                .set(profile)
                .where(eq(studentProfiles.userId, user.id));
            }
          });
          return { data: await loadMe(db, user.id) };
        },
      }),
    },
  };
}
