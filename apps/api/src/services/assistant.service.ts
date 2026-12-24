import {
  askBodySchema,
  type AssistantModel,
  QUESTIONS_PER_MINUTE,
  saveAssistantBodySchema,
} from "@thayquyt/contracts";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import { AssistantFailure, type FailureKind } from "../assistant/openrouter.ts";
import { systemPrompt } from "../assistant/prompt.ts";
import {
  activeSettings,
  assertNotInTest,
  loadSettings,
  openStatement,
  removeKey,
  reserve,
  saveSettings,
  settle,
  usedToday,
} from "../assistant/store.ts";
import { AppError } from "../errors.ts";
import { enforceLimit } from "../rate-limit.ts";

const ASK_TIMEOUT = 58_000;
const MODELS_FRESH_MS = 3_600_000;

/** Câu cho quản trị viên, nói rõ phải làm gì. Học sinh chỉ thấy là bot đang nghỉ. */
const REASONS: Record<FailureKind, string> = {
  key: "OpenRouter không nhận khoá này. Khoá sai, đã bị xoá hoặc bị tắt.",
  credit: "Tài khoản hoặc khoá OpenRouter đã hết tiền. Nạp thêm rồi thử lại.",
  refused: "OpenRouter từ chối yêu cầu. Kiểm tra quyền của khoá và bộ lọc nội dung ở OpenRouter.",
  busy: "OpenRouter đang giới hạn tần suất. Đợi một phút, hoặc chọn model khác.",
  model: "Model này không dùng được. Chọn model khác trong danh sách.",
  provider:
    "Không có nơi chạy model này mà cam kết không giữ lại nội dung. Chọn model khác trong danh sách.",
  down: "Không nhận được câu trả lời từ OpenRouter. Thử lại, hoặc chọn model khác.",
};

/** Bot hỏi đáp. Nội dung trò chuyện không lưu ở máy chủ, chỉ đếm số câu, token và tiền. */
export function assistantService(deps: Dependencies): ServiceSchema {
  const { config, db, limiter, assistant, onError } = deps;
  const secret = config.AUTH_TOKEN_SECRET;
  const defineAction = actionFactory(deps);
  let known: { at: number; models: AssistantModel[] } | null = null;

  const off = () => new AppError(503, "ASSISTANT_OFF", "Bot hỏi đáp đang nghỉ. Thử lại sau nhé.");
  const explain = (error: unknown) =>
    error instanceof AssistantFailure
      ? new AppError(502, "ASSISTANT_FAILED", REASONS[error.kind])
      : error;

  return {
    name: "assistant",
    actions: {
      status: defineAction({
        access: "user",
        async handler({ user }) {
          const [{ ready, dailyLimit }, used] = await Promise.all([
            activeSettings(db, secret),
            usedToday(db, user.id),
          ]);
          return { data: { ready, dailyLimit, remaining: Math.max(0, dailyLimit - used) } };
        },
      }),

      ask: defineAction({
        access: "user",
        timeout: ASK_TIMEOUT,
        input: askBodySchema,
        async handler({ input: { messages, problem }, user }) {
          const settings = await activeSettings(db, secret);
          const { apiKey, model, instructions } = settings;
          if (!settings.ready || !apiKey) throw off();
          await assertNotInTest(db, user.id);
          await enforceLimit(limiter, `ask:${user.id}`, QUESTIONS_PER_MINUTE, 60);
          const statement = problem ? await openStatement(db, problem) : null;
          const remaining = await reserve(db, user.id, settings);
          try {
            // Không gửi tên, email hay mã tài khoản của người hỏi.
            const system = systemPrompt(instructions, statement);
            const answer = await assistant.ask({ apiKey, model, system, messages });
            await settle(db, user.id, answer);
            return { data: { reply: answer.text, remaining } };
          } catch (error) {
            await settle(db, user.id, null);
            if (!(error instanceof AssistantFailure)) throw error;
            onError("Bot không trả lời được", error);
            // Quản trị viên sửa được nên cần biết lý do thật.
            throw user.roles.includes("admin") ? explain(error) : off();
          }
        },
      }),

      settings: defineAction({
        access: ["admin"],
        handler: async () => ({ data: await loadSettings(db, secret) }),
      }),

      save: defineAction({
        access: ["admin"],
        input: saveAssistantBodySchema,
        async handler({ input, user }) {
          await saveSettings(db, secret, user, input);
          return { data: await loadSettings(db, secret) };
        },
      }),

      removeKey: defineAction({
        access: ["admin"],
        async handler({ user }) {
          await removeKey(db, user);
          return { data: await loadSettings(db, secret) };
        },
      }),

      models: defineAction({
        access: ["admin"],
        timeout: 15_000,
        async handler() {
          if (!known || Date.now() - known.at > MODELS_FRESH_MS) {
            const models = await assistant.models().catch((error: unknown) => {
              throw explain(error);
            });
            known = { at: Date.now(), models };
          }
          return { data: known.models };
        },
      }),

      /** Hỏi một câu bằng cấu hình đã lưu, kể cả khi bot chưa bật cho học sinh. */
      test: defineAction({
        access: ["admin"],
        timeout: ASK_TIMEOUT,
        async handler({ user }) {
          const { apiKey, model, instructions } = await activeSettings(db, secret);
          if (!apiKey) {
            throw new AppError(409, "ASSISTANT_NO_KEY", "Lưu khoá API trước rồi mới hỏi thử được");
          }
          await enforceLimit(limiter, `ask:${user.id}`, QUESTIONS_PER_MINUTE, 60);
          const started = Date.now();
          const { text } = await assistant
            .ask({
              apiKey,
              model,
              system: systemPrompt(instructions, null),
              messages: [
                {
                  role: "user",
                  content: "Vòng lặp for trong C++ dùng để làm gì? Trả lời một câu.",
                },
              ],
            })
            .catch((error: unknown) => {
              throw explain(error);
            });
          return { data: { reply: text, seconds: (Date.now() - started) / 1000 } };
        },
      }),
    },
  };
}
