import { type AssistantModel, type ChatMessage, liveModel } from "@thayquyt/contracts";
import { z } from "zod";

/** Mô hình không kịp trả lời trong khoảng này thì thôi, ngắn hơn hạn của action và của nginx. */
const ANSWER_MS = 50_000;
/** Bản nháp dài hơn câu trả lời nhiều. */
const DRAFT_MS = 105_000;
const DRAFT_TOKENS = 16_000;
const MODELS_MS = 10_000;
/** Gồm cả phần mô hình tự suy nghĩ. */
const MAX_TOKENS = 3000;

export type FailureKind = "key" | "credit" | "refused" | "busy" | "model" | "provider" | "down";
export class AssistantFailure extends Error {
  readonly kind: FailureKind;
  constructor(kind: FailureKind) {
    // Không chép câu của bên kia vào đây: nó có thể nhắc lại nội dung học sinh hỏi.
    super(`OpenRouter: ${kind}`);
    this.name = "AssistantFailure";
    this.kind = kind;
  }
}

export interface Answer {
  text: string;
  tokens: number;
  /** Phần triệu đô la, để cộng dồn không lệch. */
  costMicros: number;
}
export interface AssistantClient {
  ask(input: {
    apiKey: string;
    model: string;
    system: string;
    messages: ChatMessage[];
    /** Soạn nháp: câu trả lời dài và là JSON. */
    draft?: boolean;
  }): Promise<Answer>;
  models(): Promise<AssistantModel[]>;
}

const failure = z.object({ code: z.coerce.number().catch(0) });
const answerSchema = z.object({
  error: failure.optional(),
  choices: z
    .array(
      z.object({
        error: failure.nullish(),
        message: z.object({ content: z.string().nullish() }).optional(),
      }),
    )
    .optional(),
  usage: z
    .object({ total_tokens: z.number().catch(0), cost: z.number().nullish().catch(0) })
    .nullish(),
});
const modelsSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      pricing: z.object({ prompt: z.coerce.number(), completion: z.coerce.number() }),
      architecture: z.object({ output_modalities: z.array(z.string()) }).optional(),
    }),
  ),
});

/** Mã lỗi theo tài liệu OpenRouter, mục Errors and Debugging. */
function kindOf(status: number): FailureKind {
  if (status === 401) return "key";
  if (status === 402) return "credit";
  if (status === 403) return "refused";
  if (status === 429) return "busy";
  if (status === 400 || status === 404) return "model";
  if (status === 503) return "provider";
  return "down";
}

export function openRouter(baseUrl: string): AssistantClient {
  async function call(path: string, ms: number, init: RequestInit = {}): Promise<unknown> {
    try {
      const res = await fetch(`${baseUrl}${path}`, { ...init, signal: AbortSignal.timeout(ms) });
      if (!res.ok) throw new AssistantFailure(kindOf(res.status));
      return await res.json();
    } catch (error) {
      throw error instanceof AssistantFailure ? error : new AssistantFailure("down");
    }
  }

  return {
    async ask({ apiKey, model, system, messages, draft = false }) {
      const reply = answerSchema.safeParse(
        await call("/chat/completions", draft ? DRAFT_MS : ANSWER_MS, {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model,
            messages: [{ role: "system", content: system }, ...messages],
            max_tokens: draft ? DRAFT_TOKENS : MAX_TOKENS,
            // Model không hỗ trợ thì OpenRouter bỏ qua; dạng JSON đã dặn sẵn trong lời nhắc.
            ...(draft && { response_format: { type: "json_object" } }),
            reasoning: { effort: "low", exclude: true },
            // Người hỏi là trẻ em: chỉ dùng nơi cam kết không giữ lại nội dung để dùng vào việc khác.
            provider: { data_collection: "deny" },
          }),
        }),
      );
      if (!reply.success) throw new AssistantFailure("down");
      const { error, choices, usage } = reply.data;
      const first = choices?.[0];
      // Lỗi giữa chừng vẫn về với mã 200.
      const broken = error ?? first?.error;
      if (broken) throw new AssistantFailure(kindOf(broken.code));
      // Có model dùng dấu cách hẹp, phông chữ của trang làm các chữ dính vào nhau.
      const text = first?.message?.content?.replace(/[\u00a0\u202f\u2009]/g, " ").trim();
      if (!text) throw new AssistantFailure("down");
      return {
        text,
        tokens: Math.round(usage?.total_tokens ?? 0),
        costMicros: Math.round((usage?.cost ?? 0) * 1e6),
      };
    },

    async models() {
      const list = modelsSchema.safeParse(await call("/models?output_modalities=text", MODELS_MS));
      if (!list.success) throw new AssistantFailure("down");
      return (
        list.data.data
          // Giá âm là model tự chọn, không có giá cố định. Bản chạy theo lô thì không trả lời ngay được.
          .filter((m) => m.id === liveModel(m.id))
          .filter((m) => m.pricing.prompt >= 0 && m.pricing.completion >= 0)
          .map((m) => ({
            id: m.id,
            name: m.name,
            inputPrice: m.pricing.prompt * 1e6,
            outputPrice: m.pricing.completion * 1e6,
          }))
      );
    },
  };
}
