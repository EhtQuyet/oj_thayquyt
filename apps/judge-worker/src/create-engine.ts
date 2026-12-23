import type { Config } from "./config.ts";
import type { JudgeEngine } from "./engine.ts";
import { GoJudgeClient } from "./go-judge.ts";
import { Judge0Client } from "./judge0.ts";

export const createEngine = ({ engine }: Config): JudgeEngine =>
  engine.type === "go-judge" ? new GoJudgeClient(engine) : new Judge0Client(engine);
