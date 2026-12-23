import { useSearchParams } from "react-router";

/** Làm bài từ đâu tới: một mục của bài giao, một lượt thi, hay tự luyện (null). */
export type Origin =
  | { kind: "assignment"; assignmentId: string; itemId: string }
  | { kind: "exam"; attemptId: string }
  | null;

/** Nằm trên URL để tải lại trang hay mở tab mới vẫn nộp đúng chỗ. */
export function useOrigin(): Origin {
  const [params] = useSearchParams();
  const attemptId = params.get("thi");
  if (attemptId) return { kind: "exam", attemptId };
  const assignmentId = params.get("giao");
  const itemId = params.get("muc");
  return assignmentId && itemId ? { kind: "assignment", assignmentId, itemId } : null;
}

export const originUrl = (origin: NonNullable<Origin>) =>
  origin.kind === "exam" ? `/lam-bai/${origin.attemptId}` : `/bai-giao/${origin.assignmentId}`;

/** Phần gửi kèm bài nộp để máy chủ ghi đúng bài giao hoặc lượt thi. */
export const originBody = (origin: Origin) => ({
  ...(origin?.kind === "assignment" && { assignmentItemId: origin.itemId }),
  ...(origin?.kind === "exam" && { examAttemptId: origin.attemptId }),
});
