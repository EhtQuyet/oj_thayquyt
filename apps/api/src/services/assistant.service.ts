import {
  askBodySchema,
  type AssistantModel,
  DRAFT_TIMEOUT_MS,
  draftBodySchema,
  type CodeLanguage,
  QUESTIONS_PER_MINUTE,
  saveAssistantBodySchema,
  type SubmissionHint,
  submissionHintInputSchema,
  suggestTagsBodySchema,
} from "@thayquyt/contracts";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import { subjectName } from "../library/subjects.ts";
import { draftPrompt, subjectOf } from "../assistant/draft-prompt.ts";
import {
  DraftUnreadable,
  readDraft,
  readJson,
  readParts,
  readProblem,
  type RunOnce,
} from "../assistant/drafts.ts";
import { readTags, tagPrompt } from "../assistant/tags.ts";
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
import type { AuthUser } from "../auth/sessions.ts";
import { questionsToTag } from "../classes/bank.ts";
import { invalid } from "../classes/shared.ts";
import { AUTHORS } from "../courses/workflow.ts";
import { AppError } from "../errors.ts";
import {
  guideHint,
  hintEntry,
  hintMessage,
  isWordsOnly,
  savedHints,
  saveHint,
} from "../judge/error-notebook.ts";
import { enforceLimit } from "../rate-limit.ts";

const ASK_TIMEOUT = 58_000;
const MODELS_FRESH_MS = 3_600_000;
/** Cả bộ test của bản nháp phải chạy xong trong khoảng này; phần chưa xong để trống đáp án. */
const RUNS_MS = 40_000;
const RUN_POLL_MS = 250;
const DRAFT_ATTEMPTS = 2;
/** Còn ít hơn chừng này thì không kịp hỏi lại. */
const RETRY_NEEDS_MS = 20_000;
const RUN_LIMITS = { timeLimitMs: 2000, memoryLimitMb: 256 };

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
  const { config, db, limiter, assistant, judge, onError } = deps;
  const secret = config.AUTH_TOKEN_SECRET;
  const defineAction = actionFactory(deps);
  let known: { at: number; models: AssistantModel[] } | null = null;

  const off = () => new AppError(503, "ASSISTANT_OFF", "Bot hỏi đáp đang nghỉ. Thử lại sau nhé.");
  const explain = (error: unknown) =>
    error instanceof AssistantFailure
      ? new AppError(502, "ASSISTANT_FAILED", REASONS[error.kind])
      : error;

  /** Chạy lời giải mẫu trên máy chấm. null khi máy chấm đang nghỉ. */
  async function sampleRunner(languageCode: CodeLanguage): Promise<RunOnce | null> {
    if (!(await judge.online().catch(() => false))) return null;
    const until = Date.now() + RUNS_MS;
    return async (sourceCode, stdin) => {
      if (Date.now() > until) return null;
      try {
        const run = await judge.startRun(
          {
            runId: randomUUID(),
            // Mỗi lượt một mã riêng: không chiếm lượt chạy thử của người soạn, và không ai đọc được.
            userId: randomUUID(),
            languageCode,
            sourceCode,
            stdin,
            ...RUN_LIMITS,
            status: "QUEUED",
            result: null,
          },
          randomUUID(),
        );
        while (run && Date.now() < until) {
          await wait(RUN_POLL_MS);
          const now = await judge.getRun(run.runId);
          if (!now || now.status === "FINAL") return now?.result ?? null;
        }
        return null;
      } catch (error) {
        onError("Không chạy được lời giải mẫu", error);
        return null;
      }
    };
  }

  /** Nhờ AI soạn cho giáo viên: tính lượt, hỏi, đọc; đọc không ra thì hỏi lại một lần nếu còn kịp. */
  async function compose<T>(
    user: AuthUser,
    system: string,
    content: string,
    read: (text: string) => T | Promise<T>,
  ): Promise<{ result: T; remaining: number }> {
    const settings = await activeSettings(db, secret);
    const { apiKey, model } = settings;
    const resting = () =>
      new AppError(503, "ASSISTANT_OFF", "AI đang nghỉ. Nhờ quản trị viên xem trang Bot hỏi đáp.");
    if (!settings.ready || !apiKey) throw resting();
    await enforceLimit(limiter, `ask:${user.id}`, QUESTIONS_PER_MINUTE, 60);
    const remaining = await reserve(db, user.id, settings);
    const until = Date.now() + DRAFT_TIMEOUT_MS - RUNS_MS - 5000;
    for (let attempt = 1; ; attempt++) {
      const answer = await assistant
        .ask({
          apiKey,
          model,
          system,
          messages: [{ role: "user", content }],
          draft: true,
          withinMs: until - Date.now(),
        })
        .catch(async (error: unknown) => {
          await settle(db, user.id, null);
          if (!(error instanceof AssistantFailure)) throw error;
          onError("AI không soạn được", error);
          throw user.roles.includes("admin") ? explain(error) : resting();
        });
      await settle(db, user.id, answer);
      try {
        return { result: await read(answer.text), remaining };
      } catch (error) {
        if (!(error instanceof DraftUnreadable)) throw error;
        onError("Bản nháp của AI không đọc được", error);
        // Cùng một câu hỏi, lần sau AI thường viết đúng. Người soạn không phải bấm lại.
        if (attempt < DRAFT_ATTEMPTS && until - Date.now() > RETRY_NEEDS_MS) continue;
        // Không nhận được gì thì không mất lượt.
        await settle(db, user.id, null);
        throw new AppError(
          502,
          "DRAFT_UNREADABLE",
          "AI trả lời chưa đúng dạng nên không dùng được, lượt này không bị tính. Bấm soạn lại, hoặc xin ít nội dung hơn.",
        );
      }
    }
  }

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

      submissionHint: defineAction({
        access: "user",
        timeout: ASK_TIMEOUT,
        input: submissionHintInputSchema,
        async handler({ input: { id, step }, user }) {
          await assertNotInTest(db, user.id);
          const entry = await hintEntry(db, user.id, id);
          const before = await savedHints(db, id);
          const opened = before[step - 1];
          if (opened) return { data: { ...opened, remaining: null } };
          if (step > before.length + 1) throw invalid("step", "Mở gợi ý bước trước đã.");
          await enforceLimit(limiter, `ask:${user.id}`, QUESTIONS_PER_MINUTE, 60);
          const give = async (hint: SubmissionHint, remaining: number | null) => ({
            data: { ...(await saveHint(db, id, step, hint)), remaining },
          });
          const fallback = (remaining: number | null = null) =>
            give({ text: guideHint(entry.verdict, step), source: "guide" }, remaining);
          const settings = await activeSettings(db, secret);
          if (!settings.ready || !settings.apiKey) return fallback();
          let remaining: number;
          try {
            remaining = await reserve(db, user.id, settings);
          } catch (error) {
            if (error instanceof AppError && error.type === "ASSISTANT_LIMIT") return fallback(0);
            throw error;
          }
          const answer = await assistant
            .ask({
              apiKey: settings.apiKey,
              model: settings.model,
              system: systemPrompt(settings.instructions, entry),
              messages: [{ role: "user", content: hintMessage(entry, step, before) }],
              withinMs: 25_000,
            })
            .catch(async (error: unknown) => {
              await settle(db, user.id, null);
              if (!(error instanceof AssistantFailure)) throw error;
              onError("Không lấy được gợi ý sửa lỗi", error);
              return null;
            });
          if (!answer) return fallback(remaining + 1);
          await settle(db, user.id, answer);
          const text = answer.text.trim();
          return isWordsOnly(text) ? give({ text, source: "ai" }, remaining) : fallback(remaining);
        },
      }),

      /** Soạn nháp cho kho nội dung. Chỉ trả về màn soạn, không lưu gì. */
      draft: defineAction({
        access: AUTHORS,
        timeout: DRAFT_TIMEOUT_MS,
        input: draftBodySchema,
        async handler({ input, user }) {
          const { system, content } = draftPrompt(input, await subjectName(db, subjectOf(input)));
          const { result, remaining } = await compose(user, system, content, async (text) =>
            input.kind === "problem"
              ? readProblem(readParts(text), input.language, await sampleRunner(input.language))
              : readDraft(input.kind, readJson(text, subjectOf(input) !== "informatics")),
          );
          return { data: { draft: result, remaining } };
        },
      }),

      /** Gợi ý chủ đề và mức độ cho câu trong ngân hàng. Người soạn xem lại rồi mới lưu. */
      suggestTags: defineAction({
        access: AUTHORS,
        timeout: DRAFT_TIMEOUT_MS,
        input: suggestTagsBodySchema,
        async handler({ input: { subject, questionIds }, user }) {
          const { items, topics } = await questionsToTag(db, user, subject, questionIds);
          const { system, content } = tagPrompt(items, topics, await subjectName(db, subject));
          const { result } = await compose(user, system, content, (text) =>
            readTags(readJson(text, true), items, topics),
          );
          return { data: result };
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
