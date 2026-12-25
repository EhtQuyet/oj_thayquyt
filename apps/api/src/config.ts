import { z } from "zod";

const SAMPLE_SECRET = "chi-dung-tren-may-phat-trien";

/** Dòng để trống trong .env cũng là chưa cấu hình. */
const optionalText = z
  .string()
  .trim()
  .transform((v) => v || undefined)
  .optional();

const configSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "staging", "production"]).default("development"),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
    API_HOST: z.string().default("127.0.0.1"),
    API_PORT: z.coerce.number().int().min(0).max(65535).default(4000),
    WEB_ORIGIN: z.url(),
    DATABASE_URL: z.string().min(1),
    REDIS_URL: z.string().min(1),
    AUTH_TOKEN_SECRET: z.string().min(32),
    // Mặc định đóng: chỉ mở khi đã chốt chính sách với người dùng chưa thành niên.
    REGISTRATION_ENABLED: z.stringbool().default(false),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
    SMTP_URL: z.string().min(1),
    SMTP_USER: optionalText,
    SMTP_PASSWORD: optionalText,
    MAIL_FROM: z.string().min(1),
    /** Đăng nhập Google: phải có đủ cả hai, thiếu cả hai thì nút Google tự ẩn. */
    GOOGLE_CLIENT_ID: optionalText,
    GOOGLE_CLIENT_SECRET: optionalText,
    /** Token để hệ thống theo dõi đọc số đo. Bỏ trống thì không ai đọc được. */
    METRICS_TOKEN: optionalText.pipe(z.string().min(32).optional()),
    /** Khoá API và model của bot nhập ở trang quản trị, không nằm trong env. */
    OPENROUTER_BASE_URL: z.url().default("https://openrouter.ai/api/v1"),
  })
  .refine(
    (c) =>
      !["staging", "production"].includes(c.NODE_ENV) ||
      !c.AUTH_TOKEN_SECRET.startsWith(SAMPLE_SECRET),
    { path: ["AUTH_TOKEN_SECRET"] },
  )
  .refine((c) => (c.GOOGLE_CLIENT_ID === undefined) === (c.GOOGLE_CLIENT_SECRET === undefined), {
    path: ["GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET"],
  });
export type Config = z.infer<typeof configSchema>;

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const parsed = configSchema.safeParse(env);
  if (parsed.success) return parsed.data;
  // Chỉ nêu tên biến, không in giá trị vì có thể là secret.
  const names = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
  throw new Error(`Cấu hình thiếu hoặc sai: ${names}. Xem .env.example.`);
}
