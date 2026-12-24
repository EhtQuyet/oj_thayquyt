import {
  type AskBody,
  askResponseSchema,
  assistantModelsResponseSchema,
  type AssistantSettings,
  assistantSettingsResponseSchema,
  assistantStatusResponseSchema,
  type AssistantStatus,
  assistantTestResponseSchema,
  type SaveAssistantBody,
} from "@thayquyt/contracts";
import { useEffect, useSyncExternalStore } from "react";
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
  return useSyncExternalStore(subscribe, () => status);
}

export async function askAssistant(body: AskBody): Promise<string> {
  const options = { method: "POST" as const, body, timeoutMs: ANSWER_MS };
  const { data } = await authorized("/assistant/messages", askResponseSchema, options);
  if (status) setStatus({ ...status, remaining: data.remaining });
  return data.reply;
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
