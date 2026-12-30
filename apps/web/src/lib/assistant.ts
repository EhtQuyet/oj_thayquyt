import {
  type AskBody,
  askResponseSchema,
  assistantModelsResponseSchema,
  type AssistantSettings,
  assistantSettingsResponseSchema,
  assistantStatusResponseSchema,
  type AssistantStatus,
  assistantTestResponseSchema,
  DRAFT_TIMEOUT_MS,
  type DraftKind,
  type DraftRequest,
  draftResponseSchemas,
  type Drafts,
  type SaveAssistantBody,
  type HintStep,
  submissionHintResponseSchema,
} from "@thayquyt/contracts";
import { useEffect, useSyncExternalStore } from "react";
import type { z } from "zod";
import type { Method } from "./api.ts";
import { authorized } from "./session.ts";

/** Mô hình có thể nghĩ gần một phút; máy chủ tự dừng trước hạn này. */
const ANSWER_MS = 65_000;

let status: AssistantStatus | null = null;
const listeners = new Set<() => void>();
function setStatus(next: AssistantStatus | null) {
  status = next;
  for (const notify of listeners) notify();
}
function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => void listeners.delete(notify);
}
const refresh = async () =>
  setStatus(
    (await authorized("/assistant", assistantStatusResponseSchema, { method: "GET" })).data,
  );

/** null khi chưa biết. Chỉ hỏi máy chủ một lần cho mỗi lần đăng nhập. */
export function useAssistant(userId: string | null): AssistantStatus | null {
  useEffect(() => {
    if (!userId) return;
    refresh().catch(() => undefined);
    return () => setStatus(null);
  }, [userId]);
  return useAssistantStatus();
}
/** Chỉ đọc, không tự hỏi máy chủ: quả quýt nổi đã hỏi rồi. */
export const useAssistantStatus = () => useSyncExternalStore(subscribe, () => status);

/** AI soạn nháp. Kết quả chưa lưu ở đâu. */
export async function requestDraft<K extends DraftKind>(
  kind: K,
  body: DraftRequest,
): Promise<Drafts[K]> {
  const schema = draftResponseSchemas[kind] as unknown as z.ZodType<{
    data: { draft: Drafts[K]; remaining: number };
  }>;
  const { data } = await authorized("/teacher/drafts", schema, {
    method: "POST",
    body,
    // Máy chủ dừng trước, để người soạn thấy đúng lý do.
    timeoutMs: DRAFT_TIMEOUT_MS + 5000,
  });
  if (status) setStatus({ ...status, remaining: data.remaining });
  return data.draft;
}

export async function askAssistant(body: AskBody): Promise<string> {
  const options = { method: "POST" as const, body, timeoutMs: ANSWER_MS };
  const { data } = await authorized("/assistant/messages", askResponseSchema, options);
  if (status) setStatus({ ...status, remaining: data.remaining });
  return data.reply;
}

export async function requestSubmissionHint(id: string, step: HintStep) {
  const { data } = await authorized(
    `/assistant/submissions/${id}/hint`,
    submissionHintResponseSchema,
    {
      method: "POST",
      body: { step },
      timeoutMs: ANSWER_MS,
    },
  );
  if (status && data.remaining !== null) setStatus({ ...status, remaining: data.remaining });
  return data;
}

const settings = async (path: string, method: Method, body?: unknown) =>
  (await authorized(`/admin/assistant${path}`, assistantSettingsResponseSchema, { method, body }))
    .data;
/** Đổi cấu hình xong thì nút trên đầu trang hiện hoặc ẩn theo ngay. */
async function change(work: Promise<AssistantSettings>) {
  const next = await work;
  await refresh().catch(() => undefined);
  return next;
}
export const assistantDesk = {
  read: () => settings("", "GET"),
  save: (body: SaveAssistantBody) => change(settings("", "PUT", body)),
  removeKey: () => change(settings("/key", "DELETE")),
  models: async () =>
    (await authorized("/admin/assistant/models", assistantModelsResponseSchema, { method: "GET" }))
      .data,
  test: async () =>
    (
      await authorized("/admin/assistant/test", assistantTestResponseSchema, {
        method: "POST",
        timeoutMs: ANSWER_MS,
      })
    ).data,
};
