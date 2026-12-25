import type { Config } from "./config.ts";
import type { CodeEngine, JudgeEngine } from "./engine.ts";
import { GoJudgeClient } from "./go-judge.ts";
import { Judge0Client } from "./judge0.ts";
import { executeScratch } from "./scratch.ts";

export const withScratch = (engine: CodeEngine): JudgeEngine => ({
  check: async () => [...(await engine.check()), "Scratch 3"],
  execute: ({ languageCode, ...request }) =>
    languageCode === "scratch3"
      ? executeScratch({ ...request, languageCode })
      : engine.execute({ ...request, languageCode }),
});

export const createEngine = ({ engine }: Config): JudgeEngine =>
  withScratch(engine.type === "go-judge" ? new GoJudgeClient(engine) : new Judge0Client(engine));
