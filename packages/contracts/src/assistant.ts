import { z } from "zod";
import { text, whole } from "./fields.ts";

/** Hộp hỏi chỉ gửi lên chừng này tin gần nhất, để mỗi câu hỏi không tốn thêm mãi. */
export const MAX_CHAT_MESSAGES = 12;
export const MAX_QUESTION_CHARS = 4000;
/** Câu trả lời cũ được cắt bớt khi gửi kèm. */
export const MAX_REPLY_CHARS = 8000;
export const QUESTIONS_PER_MINUTE = 6;
export const DEFAULT_ASSISTANT_MODEL = "anthropic/claude-haiku-5.5";

export const chatMessageSchema = z.discriminatedUnion("role", [
  z.object({
    role: z.literal("user"),
    content: text(MAX_QUESTION_CHARS).min(1, "Viết câu hỏi trước đã"),
  }),
  z.object({ role: z.literal("assistant"), content: text(MAX_REPLY_CHARS).min(1) }),
]);
export type ChatMessage = z.infer<typeof chatMessageSchema>;

export const askBodySchema = z.object({
  messages: z
    .array(chatMessageSchema)
    .min(1)
    .max(MAX_CHAT_MESSAGES)
    .refine((list) => list.at(-1)?.role === "user", "Tin cuối phải là câu hỏi"),
  /** Đường dẫn của bài tập đang mở, để bot đọc được đề. */
  problem: z.string().max(100).optional(),
});
export type AskBody = z.infer<typeof askBodySchema>;

export const assistantStatusSchema = z.object({
  /** Quản trị viên đã bật và đã có khoá. */
  ready: z.boolean(),
  dailyLimit: z.number().int(),
  /** Số câu người này còn hỏi được hôm nay. */
  remaining: z.number().int(),
});
export type AssistantStatus = z.infer<typeof assistantStatusSchema>;
export const assistantStatusResponseSchema = z.object({ data: assistantStatusSchema });

export const askResponseSchema = z.object({
  data: z.object({ reply: z.string(), remaining: z.number().int() }),
});

// ---- Cấu hình, chỉ quản trị viên ----

/**
 * OpenRouter có bản ":batch" giá rẻ của nhiều model, chỉ chạy theo lô và trả lời sau hàng giờ.
 * Hỏi đáp cần trả lời ngay, nên dùng bản thường của chính model đó.
 */
export const liveModel = (id: string) => id.replace(/:batch$/i, "");

const modelField = z
  .string()
  .trim()
  .max(120)
  .regex(/^~?[\w.-]+\/[\w.:-]+$/, "Mã model có dạng hãng/tên, ví dụ anthropic/claude-haiku-5.5")
  .transform(liveModel);

export const saveAssistantBodySchema = z.object({
  enabled: z.boolean(),
  model: modelField,
  dailyLimit: whole(1, 500, "câu"),
  totalDailyLimit: whole(1, 100_000, "câu"),
  /** Lời dặn thêm cho bot, nối sau lời dặn có sẵn. */
  instructions: text(2000),
  /** Bỏ trống là giữ khoá đang có. */
  apiKey: z
    .string()
    .trim()
    .max(300)
    .regex(/^[\x21-\x7e]{20,}$/, "Khoá này không đúng dạng. Chép lại nguyên khoá từ OpenRouter.")
    .optional(),
});
export type SaveAssistantBody = z.input<typeof saveAssistantBodySchema>;

const usageSchema = z.object({
  people: z.number().int(),
  questions: z.number().int(),
  tokens: z.number().int(),
  /** Tiền OpenRouter báo đã trừ. */
  costUsd: z.number(),
});
export const assistantSettingsSchema = z.object({
  enabled: z.boolean(),
  model: z.string(),
  dailyLimit: z.number().int(),
  totalDailyLimit: z.number().int(),
  instructions: z.string(),
  /** Khoá không bao giờ được trả về, chỉ có bốn ký tự cuối để nhận ra. */
  key: z.object({
    state: z.enum(["missing", "ok", "unreadable"]),
    lastFour: z.string().nullable(),
  }),
  usage: z.object({ today: usageSchema, month: usageSchema }),
});
export type AssistantSettings = z.infer<typeof assistantSettingsSchema>;
export const assistantSettingsResponseSchema = z.object({ data: assistantSettingsSchema });

export const assistantModelSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Đô la cho một triệu token. */
  inputPrice: z.number(),
  outputPrice: z.number(),
});
export type AssistantModel = z.infer<typeof assistantModelSchema>;
export const assistantModelsResponseSchema = z.object({ data: z.array(assistantModelSchema) });

export const assistantTestResponseSchema = z.object({
  data: z.object({ reply: z.string(), seconds: z.number() }),
});
