import { cppPathResponseSchema, cppPlacementResponseSchema } from "@thayquyt/contracts";
import { call } from "./classes.ts";

export const cppProgress = {
  mine: () => call("GET", "/me/cpp-path", cppPathResponseSchema),
  save: (answers: number[]) =>
    call("PUT", "/me/cpp-path/placement", cppPlacementResponseSchema, { answers }),
};
