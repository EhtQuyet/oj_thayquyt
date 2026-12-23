import type { LanguageCode } from "@thayquyt/contracts";
import { z } from "zod";

const baseUrl = z.url().transform((url) => url.replace(/\/+$/, ""));
const languageId = z.coerce.number().int().positive();

const common = z.object({
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  REDIS_URL: z.string().min(1),
  DATABASE_URL: z.string().min(1),
  JUDGE_CONCURRENCY: z.coerce.number().int().min(1).max(50).default(2),
});
const judge0 = common.extend({
  JUDGE_ENGINE: z.literal("judge0"),
  JUDGE0_BASE_URL: baseUrl,
  JUDGE0_AUTH_TOKEN: z.string().min(1),
  JUDGE0_LANG_CPP17: languageId,
  JUDGE0_LANG_PYTHON3: languageId,
  JUDGE0_MEMORY_LIMIT_RATIO: z.coerce.number().gt(0).max(1).default(0.9),
});
const goJudge = common.extend({
  JUDGE_ENGINE: z.literal("go-judge"),
  GOJUDGE_BASE_URL: baseUrl,
  GOJUDGE_AUTH_TOKEN: z.string().min(1),
});
const schema = z.discriminatedUnion("JUDGE_ENGINE", [judge0, goJudge]);

export type Config = ReturnType<typeof loadConfig>;

export function loadConfig(env: NodeJS.ProcessEnv) {
  const parsed = schema.safeParse({ ...env, JUDGE_ENGINE: env.JUDGE_ENGINE || "judge0" });
  if (!parsed.success) {
    const names = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(
      `Cấu hình thiếu hoặc sai: ${names}. Thử trên máy cá nhân: infra/go-judge/README.md. Máy chấm riêng: infra/judge0/README.md.`,
    );
  }
  const c = parsed.data;
  return {
    logLevel: c.LOG_LEVEL,
    redisUrl: c.REDIS_URL,
    databaseUrl: c.DATABASE_URL,
    concurrency: c.JUDGE_CONCURRENCY,
    engine:
      c.JUDGE_ENGINE === "go-judge"
        ? {
            type: c.JUDGE_ENGINE,
            baseUrl: c.GOJUDGE_BASE_URL,
            authToken: c.GOJUDGE_AUTH_TOKEN,
          }
        : {
            type: c.JUDGE_ENGINE,
            baseUrl: c.JUDGE0_BASE_URL,
            authToken: c.JUDGE0_AUTH_TOKEN,
            languages: {
              cpp17: c.JUDGE0_LANG_CPP17,
              python3: c.JUDGE0_LANG_PYTHON3,
            } satisfies Record<LanguageCode, number>,
            memoryLimitRatio: c.JUDGE0_MEMORY_LIMIT_RATIO,
          },
  };
}
