import { useCallback } from "react";
import { useNavigate } from "react-router";
import { classes } from "./lib/classes.ts";
import { contests, type LiveContest, useFresh } from "./lib/contests.ts";
import { type Origin, originUrl } from "./lib/origin.ts";
import { papers } from "./lib/papers.ts";
import { useLoad } from "./lib/use-load.ts";
import { Clock } from "./pages/attempt/clock.tsx";
import { dueText } from "./pages/classes/parts.tsx";

const REFRESH_MS = 60_000;

type Of<K> = Extract<Origin, { kind: K }>;

/** Dòng nhắc đang làm bài này cho việc gì. `round` đổi thì đọc lại số lần đã nộp. */
export function OriginNote({ origin, round }: { origin: NonNullable<Origin>; round: string }) {
  if (origin.kind === "exam") return <ExamNote origin={origin} />;
  if (origin.kind === "contest") return <ContestNote origin={origin} />;
  if (origin.kind === "trial") return <TrialNote origin={origin} />;
  return <AssignmentNote origin={origin} round={round} />;
}

function ExamNote({ origin }: { origin: Of<"exam"> }) {
  const { attemptId } = origin;
  const navigate = useNavigate();
  const load = useCallback(() => classes.attempt(attemptId), [attemptId]);
  const { state } = useLoad(load);
  if (state.status === "error") {
    return <p className="text-but-do">Chưa tải được giờ thi. Kiểm tra mạng rồi tải lại trang.</p>;
  }
  const attempt = state.status === "ready" ? state.data : null;
  if (!attempt) return null;
  if (attempt.status === "SUBMITTED" || !attempt.deadlineAt) {
    return <p>Bài thi đã nộp nên không nhận thêm code.</p>;
  }
  return (
    <Clock
      deadlineAt={attempt.deadlineAt}
      skew={attempt.skew}
      // Hết giờ thì về phòng thi để bài được chốt.
      onEnd={() => void navigate(originUrl(origin))}
    />
  );
}

function TrialNote({ origin }: { origin: Of<"trial"> }) {
  const { trialId } = origin;
  const load = useCallback(() => papers.trial(trialId), [trialId]);
  const { state } = useLoad(load);
  if (state.status === "error") {
    return <p className="text-but-do">Chưa tải được giờ thi. Kiểm tra mạng rồi tải lại trang.</p>;
  }
  const trial = state.status === "ready" ? state.data : null;
  if (!trial) return null;
  if (trial.endedAt) return <p>Lượt thi thử đã kết thúc nên không nhận thêm bài.</p>;
  return <Clock deadlineAt={trial.deadlineAt} skew={trial.skew} />;
}

function ContestNote({ origin }: { origin: Of<"contest"> }) {
  const { contestId } = origin;
  const load = useCallback(() => contests.get(contestId), [contestId]);
  const { state } = useLoad(load);
  if (state.status === "error") {
    return (
      <p className="text-but-do">Chưa tải được giờ contest. Kiểm tra mạng rồi tải lại trang.</p>
    );
  }
  const contest = state.status === "ready" ? state.data : null;
  return contest && <ContestClock initial={contest} load={load} />;
}

/** Đọc lại đều đặn, vì người mở có thể đổi giờ lúc các em đang làm bài. */
function ContestClock({
  initial,
  load,
}: {
  initial: LiveContest;
  load: () => Promise<LiveContest | null>;
}) {
  const { value: contest, refresh } = useFresh(initial, load, REFRESH_MS);
  const now = Date.parse(contest.serverNow);
  if (Date.parse(contest.endsAt) <= now) return <p>Contest đã hết giờ nên không nhận thêm bài.</p>;
  if (Date.parse(contest.startsAt) > now) return <p>Contest chưa bắt đầu nên chưa nộp được.</p>;
  if (!contest.joined) return <p>Em chưa ghi tên. Về trang contest để ghi tên rồi mới nộp được.</p>;
  return <Clock deadlineAt={contest.endsAt} skew={contest.skew} onEnd={() => void refresh()} />;
}

function AssignmentNote({ origin, round }: { origin: Of<"assignment">; round: string }) {
  const { assignmentId, itemId } = origin;
  const load = useCallback(() => {
    void round;
    return classes.assignment(assignmentId);
  }, [assignmentId, round]);
  const { state } = useLoad(load);
  const assignment = state.status === "ready" ? state.data : null;
  const item = assignment?.items.find((i) => i.id === itemId);
  if (!assignment || !item) return null;
  const { title, dueAt, open, maxAttempts } = assignment;
  return (
    <p className="min-w-0 wrap-anywhere lg:truncate" title={title}>
      {open ? `${dueText(dueAt)}.` : "Đã hết hạn nộp."}
      {maxAttempts !== null && ` Đã nộp ${item.work.attempts} trên ${maxAttempts} lần.`} {title}
    </p>
  );
}
