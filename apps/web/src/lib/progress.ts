import { progressResponseSchema } from "@thayquyt/contracts";
import { call } from "./classes.ts";

export const progress = {
  mine: () => call("GET", "/me/progress", progressResponseSchema),
  saveGoal: (goal: number) => call("PUT", "/me/daily-goal", progressResponseSchema, { goal }),
};
