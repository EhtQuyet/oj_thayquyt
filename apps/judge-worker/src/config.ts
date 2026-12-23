import type { LanguageCode } from "@thayquyt/contracts";
import { z } from "zod";

const schema = z.object({
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  REDIS_URL: z.string().min(1),
  DATABASE_URL: z.string().min(1),
  JUDGE0_BASE_URL: z.url(),
  JUDGE0_AUTH_TOKEN: z.string().min(1),
  JUDGE0_LANG_CPP17: z.coerce.number().int().positive(),
  JUDGE0_LANG_PYTHON3: z.coerce.number().int().positive(),
  JUDGE0_MEMORY_LIMIT_RATIO: z.coerce.number().gt(0).max(1).default(0.9),
  JUDGE_CONCURRENCY: z.coerce.number().int().min(1).max(50).default(2),
});

export type Config = ReturnType<typeof loadConfig>;

export function loadConfig(env: NodeJS.ProcessEnv) {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const names = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(
      `Cấu hình thiếu hoặc sai: ${names}. Xem .env.example và infra/judge0/README.md.`,
    );
  }
  const c = parsed.data;
  return {
    logLevel: c.LOG_LEVEL,
    redisUrl: c.REDIS_URL,
    databaseUrl: c.DATABASE_URL,
    concurrency: c.JUDGE_CONCURRENCY,
    judge0: {
      baseUrl: c.JUDGE0_BASE_URL.replace(/\/+$/, ""),
      authToken: c.JUDGE0_AUTH_TOKEN,
      languages: { cpp17: c.JUDGE0_LANG_CPP17, python3: c.JUDGE0_LANG_PYTHON3 } satisfies Record<
        LanguageCode,
        number
      >,
      memoryLimitRatio: c.JUDGE0_MEMORY_LIMIT_RATIO,
    },
  };
}
