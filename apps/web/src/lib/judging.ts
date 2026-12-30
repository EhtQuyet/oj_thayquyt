import {
  judgeStatusResponseSchema,
  type LanguageCode,
  reviewDetailResponseSchema,
  type Run,
  type RunBody,
  runResponseSchema,
  type Submission,
  type SubmissionSource,
  submissionListResponseSchema,
  nextProblemResponseSchema,
  submissionResponseSchema,
  type SubmitBody,
  triedProblemsResponseSchema,
} from "@thayquyt/contracts";
import { useEffect, useRef, useState } from "react";
import { ApiRequestError, orNull, request } from "./api.ts";
import { authorized } from "./session.ts";

const STATUS_MS = 20_000;
const POLL = { first: 500, normal: 2000, slow: 10_000, patienceMs: 60_000 };

export const judging = {
  list: (query: URLSearchParams) =>
    authorized(`/submissions?${query}`, submissionListResponseSchema, { method: "GET" }),
  /** Bài nào em đã thử, bài nào đã giải được. */
  tried: async () =>
    (await authorized("/me/problems", triedProblemsResponseSchema, { method: "GET" })).data,
  /** Bài nên làm tiếp: sau bài `after`, hoặc sau bài em nộp gần nhất. null là đã giải hết. */
  next: async (after?: string) =>
    (
      await authorized(
        `/me/problems/next${after ? `?after=${encodeURIComponent(after)}` : ""}`,
        nextProblemResponseSchema,
        { method: "GET" },
      )
    ).data,
  /** null khi không có hoặc là bài của người khác. */
  submission: async (id: string) => {
    const path = `/submissions/${encodeURIComponent(id)}`;
    const reply = authorized(path, submissionResponseSchema, { method: "GET" });
    return (await orNull(reply))?.data ?? null;
  },
};

/** Nơi nộp. */
export const SOURCES: Record<SubmissionSource, string> = {
  practice: "Luyện tập",
  assignment: "Bài giao",
  exam: "Kỳ thi",
  contest: "Contest",
  trial: "Thi thử",
};

/** Giáo viên và quản trị xem bài của học sinh. */
export const reviewing = {
  /** null khi không có hoặc không được xem. */
  get: async (id: string) => {
    const path = `/teacher/submissions/${encodeURIComponent(id)}`;
    const reply = authorized(path, reviewDetailResponseSchema, { method: "GET" });
    return (await orNull(reply))?.data ?? null;
  },
};

/** Theo dõi một bài nộp tới khi chấm xong. */
export const usePolledSubmission = (value: Submission, onChange: (value: Submission) => void) =>
  usePolled(value, () => readSubmission(value.id), onChange);

const readSubmission = async (id: string) =>
  (await authorized(`/submissions/${id}`, submissionResponseSchema, { method: "GET" })).data;
const readRun = async (id: string) =>
  (await authorized(`/runs/${id}`, runResponseSchema, { method: "GET" })).data;

/** null khi chưa biết. Hỏi lại đều đặn vì máy chấm có thể nghỉ hay mở lại trong lúc em viết code. */
export function useJudgeOnline(): boolean | null {
  const [online, setOnline] = useState<boolean | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const ask = () =>
      request("/judge/status", judgeStatusResponseSchema, { signal: controller.signal }).then(
        ({ data }) => setOnline(data.online),
        () => undefined,
      );
    void ask();
    const timer = setInterval(() => void ask(), STATUS_MS);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, []);
  return online;
}

/** Hỏi lại tới khi xong: bắt đầu dày rồi thưa dần. Rớt mạng thì hỏi tiếp, vì bài vẫn nằm ở máy chủ. */
export function usePolled<T extends { status: string }>(
  initial: T | null,
  read: () => Promise<T>,
  onChange: (value: T) => void,
  /** Gọi khi máy chủ không còn giữ thứ đang chờ. */
  onLost: (message: string) => void = () => undefined,
) {
  const latest = useRef({ read, onChange, onLost });
  useEffect(() => {
    latest.current = { read, onChange, onLost };
  });
  const waiting = initial !== null && initial.status !== "FINAL";
  useEffect(() => {
    if (!waiting) return;
    const started = Date.now();
    let stopped = false;
    let delay = POLL.first;
    let timer = setTimeout(ask, delay);
    async function ask() {
      try {
        const value = await latest.current.read();
        if (stopped) return;
        latest.current.onChange(value);
        if (value.status === "FINAL") return;
      } catch (error) {
        if (stopped) return;
        if (error instanceof ApiRequestError && /NOT_FOUND|UNAUTH/.test(error.code)) {
          return latest.current.onLost(error.message);
        }
      }
      delay =
        Date.now() - started > POLL.patienceMs ? POLL.slow : Math.min(delay * 1.5, POLL.normal);
      timer = setTimeout(ask, delay);
    }
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [waiting]);
}

export type Program = Pick<RunBody, "languageCode" | "sourceCode">;
export type Outcome =
  | { kind: "submission"; value: Submission | null; failure: string | null }
  | { kind: "run"; language: LanguageCode; value: Run | null; failure: string | null };

const messageOf = (error: unknown) =>
  error instanceof ApiRequestError
    ? (error.issues[0]?.message ?? error.message)
    : "Chưa gửi được. Kiểm tra mạng rồi bấm lại.";

type SubmitContext = Pick<
  SubmitBody,
  "assignmentItemId" | "examAttemptId" | "contestId" | "trialId"
>;

/** Lần nộp hoặc chạy thử gần nhất trên trang này. */
export function useBench(problemId: string, context: SubmitContext = {}) {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [sending, setSending] = useState(false);
  /** Mã của lần gửi chưa biết kết quả, để bấm lại không tạo bài thứ hai. */
  const unsure = useRef<{ body: string; id: string } | null>(null);

  const id = outcome?.kind === "submission" ? outcome.value?.id : outcome?.value?.runId;
  usePolled<Submission | Run>(
    outcome?.value ?? null,
    () => (outcome?.kind === "run" ? readRun(id ?? "") : readSubmission(id ?? "")),
    (value) => setOutcome((now) => (now ? ({ ...now, value, failure: null } as Outcome) : now)),
    (failure) => setOutcome((now) => (now ? { ...now, value: null, failure } : now)),
  );

  async function send(kind: Outcome["kind"], body: Omit<RunBody, "clientRequestId">) {
    if (sending) return;
    const key = JSON.stringify([kind, body]);
    if (unsure.current?.body !== key) unsure.current = { body: key, id: crypto.randomUUID() };
    const clientRequestId = unsure.current.id;
    setSending(true);
    const blank = (failure: string | null): Outcome => ({
      kind,
      language: body.languageCode,
      value: null,
      failure,
    });
    setOutcome(blank(null));
    try {
      const path = `/problems/${problemId}`;
      if (kind === "run") {
        const options = { method: "POST", body: { ...body, clientRequestId } } as const;
        const { data } = await authorized(`${path}/runs`, runResponseSchema, options);
        setOutcome({ kind, language: body.languageCode, value: data, failure: null });
      } else {
        const { languageCode, sourceCode } = body;
        const submission: SubmitBody = {
          ...context,
          languageCode,
          sourceCode,
          clientRequestId,
        };
        const options = { method: "POST", body: submission } as const;
        const { data } = await authorized(`${path}/submissions`, submissionResponseSchema, options);
        setOutcome({ kind, value: data, failure: null });
      }
      unsure.current = null;
    } catch (error) {
      if (error instanceof ApiRequestError) unsure.current = null;
      setOutcome(blank(messageOf(error)));
    } finally {
      setSending(false);
    }
  }
  const waiting = sending || (outcome?.value != null && outcome.value.status !== "FINAL");
  /** Việc đang chờ kết quả, nếu có. */
  const pending = outcome && waiting ? outcome.kind : null;
  return { outcome, sending, pending, send };
}
