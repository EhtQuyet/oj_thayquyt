import {
  type Contest,
  contestListResponseSchema,
  contestResponseSchema,
  type ContestScoring,
  type ExamAction,
  openContestsResponseSchema,
  type RoleCode,
  type SaveContestBody,
  teacherContestResponseSchema,
  teacherContestsResponseSchema,
  WRONG_MINUTES,
} from "@thayquyt/contracts";
import { useCallback, useEffect, useState } from "react";
import { type Method, request } from "./api.ts";
import { call, find, isTeacher } from "./classes.ts";

/** Chỉ để quyết định có hiện đường vào phần mở contest hay không; API tự kiểm tra quyền. */
export const canHost = (roles: RoleCode[]) => isTeacher(roles) || roles.includes("exam_manager");

/** Contest kèm độ lệch giữa giờ máy chủ và giờ máy này. */
export type LiveContest = Contest & { skew: number };
const live = (contest: Contest): LiveContest => ({
  ...contest,
  skew: Date.parse(contest.serverNow) - Date.now(),
});

export const contests = {
  list: () => call("GET", "/contests", contestListResponseSchema),
  /** Không cần đăng nhập: chỉ các contest mở cho mọi người. */
  open: async () => (await request("/catalog/contests", openContestsResponseSchema)).data,
  get: async (id: string) => {
    const contest = await find(`/contests/${encodeURIComponent(id)}`, contestResponseSchema);
    return contest && live(contest);
  },
  join: async (id: string) =>
    live(await call("POST", `/contests/${id}/join`, contestResponseSchema)),
};

const desk = (method: Method, path: string, body?: unknown) =>
  call(method, `/teacher/contests${path}`, teacherContestResponseSchema, body);
export const contestDesk = {
  list: () => call("GET", "/teacher/contests", teacherContestsResponseSchema),
  create: (title: string) => desk("POST", "", { title }),
  copy: (id: string) => desk("POST", `/${id}/copy`),
  get: (id: string) =>
    find(`/teacher/contests/${encodeURIComponent(id)}`, teacherContestResponseSchema),
  save: (id: string, body: SaveContestBody) => desk("PUT", `/${id}`, body),
  move: (id: string, action: ExamAction) => desk("POST", `/${id}/transition`, { action }),
};

const RATED =
  "Có từ hai bạn nộp bài trở lên thì contest được tính rating. Ghi tên mà không nộp bài nào thì rating giữ nguyên.";
export const SCORINGS: Record<ContestScoring, { name: string; rules: string[] }> = {
  ioi: {
    name: "Tính điểm từng phần",
    rules: [
      "Mỗi bài lấy lần nộp cao điểm nhất. Nộp lại không bị trừ điểm.",
      "Bằng điểm thì ai đạt tới số điểm đó sớm hơn đứng trên.",
      RATED,
    ],
  },
  icpc: {
    name: "Đếm số bài đúng",
    rules: [
      "Một bài chỉ được tính khi đúng hết mọi test.",
      `Bằng số bài thì xét thời gian phạt: số phút tới lúc giải xong từng bài, cộng ${WRONG_MINUTES} phút cho mỗi lần nộp sai trước đó. Bài chưa giải được thì không bị phạt.`,
      "Lỗi biên dịch không tính là nộp sai.",
      RATED,
    ],
  },
};

/** Mốc giờ sau đó bấy nhiêu phút. */
export const later = (time: string, minutes: number) =>
  new Date(Date.parse(time) + minutes * 60_000).toISOString();

/** A, B, C theo thứ tự trong đề. */
export const letter = (index: number) => String.fromCharCode(65 + index);

/**
 * Giữ dữ liệu luôn mới mà không nháy màn hình: đọc lại theo nhịp khi trang đang được nhìn, rớt mạng
 * thì giữ bản cũ và thử lại ở nhịp sau.
 */
export function useFresh<T>(initial: T, load: () => Promise<T | null>, everyMs: number | null) {
  const [value, setValue] = useState(initial);
  const refresh = useCallback(async () => {
    const fresh = await load().catch(() => null);
    if (fresh) setValue(fresh);
  }, [load]);
  useEffect(() => {
    if (everyMs === null) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, everyMs);
    return () => clearInterval(timer);
  }, [everyMs, refresh]);
  return { value, setValue, refresh };
}
