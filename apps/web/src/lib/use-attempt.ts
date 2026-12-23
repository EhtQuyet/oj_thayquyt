import { type Answers, answersSchema } from "@thayquyt/contracts";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiRequestError } from "./api.ts";
import { classes, type LiveAttempt } from "./classes.ts";

const SAVE_AFTER_MS = 700;
const RETRY_MS = 4000;

export type SaveState =
  | { status: "clean" }
  | { status: "saving" }
  | { status: "saved"; at: string }
  /** Chưa tới được máy chủ. `kept` cho biết máy này có giữ hộ được không. */
  | { status: "waiting"; kept: boolean };

const nameOf = (id: string) => `bai-lam:${id}`;
/** Những câu máy chủ chưa nhận. Giữ trên máy để tải lại trang lúc mất mạng vẫn còn. */
function readKept(id: string): Answers {
  try {
    return answersSchema.catch({}).parse(JSON.parse(localStorage.getItem(nameOf(id)) ?? "{}"));
  } catch {
    return {};
  }
}
function keep(id: string, answers: Answers): boolean {
  try {
    if (Object.keys(answers).length === 0) localStorage.removeItem(nameOf(id));
    else localStorage.setItem(nameOf(id), JSON.stringify(answers));
    return true;
  } catch {
    return false;
  }
}

/** Đang làm bài: sửa câu nào thì lưu câu đó, rớt mạng thì giữ trên máy và gửi lại. */
export function useAttempt(initial: LiveAttempt, onDone: (attempt: LiveAttempt) => void) {
  const { id } = initial;
  const [kept] = useState(() => readKept(id));
  const [answers, setAnswers] = useState<Answers>(() => ({ ...initial.answers, ...kept }));
  const [saved, setSaved] = useState<SaveState>(
    initial.savedAt ? { status: "saved", at: initial.savedAt } : { status: "clean" },
  );
  const [failure, setFailure] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const waiting = useRef<Answers>(kept);
  const sending = useRef(false);
  const closed = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Lần gửi kế tiếp, để hàm gửi tự hẹn lại được. */
  const again = useRef(() => {});
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  /** Máy chủ nói bài đã đóng: lấy lại bản cuối cùng thay vì tiếp tục cho gõ. */
  const finish = useCallback(async () => {
    const attempt = await classes.attempt(id);
    if (attempt?.status !== "SUBMITTED") return false;
    closed.current = true;
    keep(id, {});
    done.current(attempt);
    return true;
  }, [id]);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const batch = { ...waiting.current };
    if (sending.current || closed.current || Object.keys(batch).length === 0) return;
    sending.current = true;
    setSaved({ status: "saving" });
    let delay: number | null = null;
    try {
      const { savedAt } = await classes.saveAnswers(id, batch);
      // Câu nào vừa sửa tiếp trong lúc chờ thì vẫn là chưa lưu.
      waiting.current = Object.fromEntries(
        Object.entries(waiting.current).filter(([key, value]) => batch[key] !== value),
      );
      keep(id, waiting.current);
      setSaved({ status: "saved", at: savedAt });
      if (Object.keys(waiting.current).length > 0) delay = SAVE_AFTER_MS;
    } catch (error) {
      const known = error instanceof ApiRequestError ? error.code : "";
      if (/TIME_UP|ATTEMPT_CLOSED/.test(known) && (await finish().catch(() => false))) return;
      setSaved({ status: "waiting", kept: keep(id, waiting.current) });
      delay = RETRY_MS;
    } finally {
      sending.current = false;
    }
    if (delay !== null) timer.current = setTimeout(() => again.current(), delay);
  }, [id, finish]);

  useEffect(() => {
    closed.current = false;
    again.current = () => void flush();
    // Còn câu chưa gửi từ lần trước.
    timer.current = setTimeout(() => void flush(), 0);
    const now = () => void flush();
    window.addEventListener("online", now);
    return () => {
      window.removeEventListener("online", now);
      // Sang trang khác thì gửi nốt câu vừa sửa.
      void flush();
      closed.current = true;
    };
  }, [flush]);

  function answer(questionId: string, value: string[]) {
    setAnswers((now) => ({ ...now, [questionId]: value }));
    waiting.current = { ...waiting.current, [questionId]: value };
    keep(id, waiting.current);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), SAVE_AFTER_MS);
  }

  async function submit() {
    if (submitting || closed.current) return;
    setSubmitting(true);
    setFailure(null);
    clearTimeout(timer.current);
    try {
      const attempt = await classes.submitAttempt(id, waiting.current);
      closed.current = true;
      keep(id, {});
      done.current(attempt);
    } catch (error) {
      if (error instanceof ApiRequestError && (await finish().catch(() => false))) return;
      setFailure(
        error instanceof ApiRequestError
          ? error.message
          : "Chưa nộp được vì mất mạng. Bài vẫn giữ trên máy này, thử lại khi có mạng.",
      );
      setSubmitting(false);
    }
  }
  return { answers, answer, saved, submit, submitting, failure };
}
