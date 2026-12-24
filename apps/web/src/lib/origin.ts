import { useSearchParams } from "react-router";

/** Làm bài từ đâu tới: một mục của bài giao, một lượt thi, một contest, hay tự luyện (null). */
export type Origin =
  | { kind: "assignment"; assignmentId: string; itemId: string }
  | { kind: "exam"; attemptId: string }
  | { kind: "contest"; contestId: string }
  | null;

/** Nằm trên URL để tải lại trang hay mở tab mới vẫn nộp đúng chỗ. */
export function useOrigin(): Origin {
  const [params] = useSearchParams();
  const attemptId = params.get("thi");
  if (attemptId) return { kind: "exam", attemptId };
  const contestId = params.get("contest");
  if (contestId) return { kind: "contest", contestId };
  const assignmentId = params.get("giao");
  const itemId = params.get("muc");
  return assignmentId && itemId ? { kind: "assignment", assignmentId, itemId } : null;
}

export function originUrl(origin: NonNullable<Origin>) {
  if (origin.kind === "exam") return `/lam-bai/${origin.attemptId}`;
  if (origin.kind === "contest") return `/contest/${origin.contestId}`;
  return `/bai-giao/${origin.assignmentId}`;
}
export const ORIGIN_BACK: Record<NonNullable<Origin>["kind"], string> = {
  assignment: "Về bài giao",
  exam: "Về bài thi",
  contest: "Về contest",
};
/** Đang thi: không gợi ý độ khó, không mở lời giải. */
export const isTesting = (origin: Origin) => origin?.kind === "exam" || origin?.kind === "contest";

/** Phần gửi kèm bài nộp để máy chủ ghi đúng nơi nộp. */
export const originBody = (origin: Origin) => ({
  ...(origin?.kind === "assignment" && { assignmentItemId: origin.itemId }),
  ...(origin?.kind === "exam" && { examAttemptId: origin.attemptId }),
  ...(origin?.kind === "contest" && { contestId: origin.contestId }),
});
