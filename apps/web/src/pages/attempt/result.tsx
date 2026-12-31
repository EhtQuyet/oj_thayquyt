import {
  type Attempt,
  isAnswered,
  isCorrect,
  outOfTen,
  type Question,
  scoredAlone,
} from "@thayquyt/contracts";
import { Button } from "@thayquyt/ui";
import { type ReactNode, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { library } from "../../lib/library.ts";
import { quizPath } from "../../lib/subjects.ts";
import { TaskFailure, useTask } from "../../task.tsx";
import { flushSync } from "react-dom";
import { xpText } from "../../lib/achievements.ts";
import { num } from "../../lib/class-labels.ts";
import { classes, type LiveAttempt } from "../../lib/classes.ts";
import { duration } from "../../lib/course-labels.ts";
import { submittedAt } from "../../lib/time.ts";
import { PageHead } from "../../page-head.tsx";
import { JudgedQuestion, type Mark, MARK_ORDER, markOf, MARKS } from "./question.tsx";

const JUDGING_MS = 5000;

/** Sau khi nộp: điểm và lời giải nếu đã tới lúc công bố, không thì nói rõ bao giờ. */
export function AttemptResult({
  attempt,
  onRefresh,
}: {
  attempt: LiveAttempt;
  onRefresh: (attempt: LiveAttempt) => void;
}) {
  const { id, title, kind, subject, parentId, submittedAt: at, reveal, result } = attempt;
  const judging = result?.judging ?? false;
  useEffect(() => {
    if (!judging) return;
    const timer = setInterval(() => {
      classes.attempt(id).then(
        (next) => next && onRefresh(next),
        () => undefined,
      );
    }, JUDGING_MS);
    return () => clearInterval(timer);
  }, [judging, id, onRefresh]);
  const back = {
    quiz: { to: `/bai-giao/${parentId}`, label: "Về bài giao" },
    exam: { to: `/thi/${parentId}`, label: "Về kỳ thi" },
    practice: { to: quizPath(subject ?? "informatics"), label: "Các bài luyện" },
  }[kind];
  return (
    <>
      <title>{`Bài đã nộp: ${title} - ThayQuyt`}</title>
      <PageHead
        icon={kind === "exam" ? "paper" : "quiz"}
        title={title}
        back={back}
        lead={at && `Đã nhận bài lúc ${submittedAt(at)}.`}
        actions={kind === "practice" && <Again quizId={parentId} />}
      >
        {!result && (
          <p className="mt-2 max-w-prose">
            {reveal === "never"
              ? "Bài này không hiện điểm ở đây. Thầy cô sẽ báo riêng."
              : kind === "exam"
                ? "Điểm và đáp án hiện ở đây sau khi kỳ thi đóng."
                : "Điểm và đáp án hiện ở đây sau hạn nộp."}
          </p>
        )}
        {result && <ComingBack attempt={attempt} result={result} />}
      </PageHead>
      {result && <Judged attempt={attempt} result={result} />}
    </>
  );
}

/** Câu sai tự vào phần ôn; nộp giấy trắng thì không, vì chưa làm chứ không phải làm sai. */
function ComingBack({ attempt: { answers }, result }: { attempt: Attempt; result: Result }) {
  if (!Object.values(answers).some(isAnswered)) return null;
  const wrong = scoredAlone(result.questions).filter((q) => !isCorrect(q, answers[q.id])).length;
  if (wrong === 0) return null;
  return <p className="mt-2">{wrong} câu chưa đúng sẽ quay lại để em ôn từ ngày mai.</p>;
}

/** Tự luyện thì làm lại ngay được, đề của lượt mới là bản đang mở. */
function Again({ quizId }: { quizId: string }) {
  const navigate = useNavigate();
  const { busy, failure, run } = useTask();
  return (
    <div>
      <Button
        disabled={busy}
        onClick={() => void run(async () => navigate(`/lam-bai/${await library.start(quizId)}`))}
      >
        {busy ? "Đang mở" : "Làm lại"}
      </Button>
      <TaskFailure failure={failure} />
    </div>
  );
}

type Result = NonNullable<Attempt["result"]>;

function Score({
  result: { score, total, judging, waiting, xp },
  grade,
}: {
  result: Result;
  grade: number | null;
}) {
  const ten = total === 10 && (grade === null || grade > 5) ? null : outOfTen(score, total, grade);
  const share = total > 0 ? Math.min(1, Math.max(0, score / total)) : 0;
  return (
    <div className="flex items-center gap-4">
      <svg aria-hidden="true" viewBox="0 0 80 80" className="tq-vong" width="80" height="80">
        <circle cx="40" cy="40" r="33" pathLength="100" />
        <circle cx="40" cy="40" r="33" pathLength="100" strokeDasharray={`${share * 100} 100`} />
        <text x="40" y="46">
          {Math.round(share * 100)}%
        </text>
      </svg>
      <p aria-live="polite" className="font-tieu text-2xl font-bold">
        {num(score)} trên {num(total)} điểm
        {/* Còn câu chưa chấm thì điểm thang 10 chưa có nghĩa. */}
        {ten !== null && waiting === 0 && !judging && (
          <span className="block text-base font-semibold">Thang 10: {num(ten)}</span>
        )}
        {waiting > 0 && (
          <span className="block text-base font-normal">
            Chưa tính {waiting} câu tự luận đang chờ chấm.
          </span>
        )}
        {xp > 0 && (
          <span className="block text-base font-semibold text-quyt-toi">+{xpText(xp)}</span>
        )}
        {judging && (
          <span className="block text-base font-normal">
            Máy còn đang chấm code nên điểm có thể tăng.
          </span>
        )}
      </p>
    </div>
  );
}

const minutes = (from: string, to: string) =>
  Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / 60_000));

/** Điểm, lưới câu và từng câu đã chấm. Học sinh và giáo viên xem cùng một bản. */
export function Judged({
  attempt,
  result,
  who,
  marking,
}: {
  attempt: Attempt;
  result: Result;
  who?: string;
  /** Ô chấm của giáo viên cho một câu tự luận. */
  marking?: (question: Question) => ReactNode;
}) {
  const { problems, answers, numbers, startedAt, submittedAt: at, files } = attempt;
  const alone = attempt.kind === "practice";
  const [only, setOnly] = useState<Mark | null>(null);
  const questions = result.questions.map((question, i) => ({
    question,
    number: i + 1,
    mark: markOf(question, answers[question.id], result.grades[question.id]),
  }));
  const count = (mark: Mark) => questions.filter((q) => q.mark === mark).length;
  const marks = MARK_ORDER.filter((m) => count(m) > 0);
  return (
    <div className="mt-5 grid items-start gap-5 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <aside
        aria-label="Kết quả"
        className="tq-khung grid gap-5 p-5 lg:sticky lg:top-[calc(var(--dau)+1rem)] lg:max-h-[calc(100dvh-var(--dau)-2rem)] lg:overflow-y-auto"
      >
        <Score result={result} grade={attempt.grade} />
        <dl className="tq-doi-dong">
          {questions.length > 0 &&
            MARK_ORDER.filter(
              (mark) => (mark !== "part" && mark !== "waiting") || count(mark) > 0,
            ).map((mark) => (
              <div key={mark}>
                <dt>
                  <span className="tq-led" data-den={MARKS[mark].den} />
                  {MARKS[mark].text}
                </dt>
                <dd>{count(mark)} câu</dd>
              </div>
            ))}
          {at && (
            <div>
              <dt>Thời gian làm</dt>
              <dd>{duration(minutes(startedAt, at))}</dd>
            </div>
          )}
        </dl>
        {questions.length > 0 && (
          <nav aria-label="Danh sách câu">
            <ol className="tq-luoi-cau">
              {questions.map(({ question, number, mark }) => (
                <li key={question.id}>
                  <a
                    href={`#cau-${number}`}
                    className="tq-so-cau"
                    data-ket={mark}
                    aria-label={`Câu ${number}, ${MARKS[mark].text.toLowerCase()}`}
                    // Câu đang bị lọc đi thì phải hiện lại trước khi trình duyệt cuộn tới.
                    onClick={() => flushSync(() => setOnly(only === mark ? only : null))}
                  >
                    {number}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}
      </aside>
      <div className="grid min-w-0 gap-5">
        {problems.length > 0 && (
          <section aria-labelledby="bai-code">
            <h2 id="bai-code" className="text-2xl">
              Bài code
            </h2>
            <ul className="mt-3 tq-ds">
              {problems.map((p) => (
                <li key={p.slug} className="flex flex-wrap justify-between gap-x-6">
                  <span className="min-w-0 font-medium wrap-anywhere">{p.title}</span>
                  <span>
                    {p.submissionCount === 0
                      ? "Không nộp"
                      : p.earned === null
                        ? "Đang chấm"
                        : `${num(p.earned)} trên ${num(p.points)} điểm`}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {marks.length > 1 && (
          <div role="group" aria-label="Lọc câu" className="flex flex-wrap gap-2">
            {[null, ...marks].map((mark) => (
              <button
                key={mark ?? "all"}
                type="button"
                className="tq-chip"
                aria-current={only === mark || undefined}
                onClick={() => setOnly(mark)}
              >
                {mark ? `${MARKS[mark].text} (${count(mark)})` : `Tất cả (${questions.length})`}
              </button>
            ))}
          </div>
        )}
        <ol className="grid grid-cols-[minmax(0,1fr)] gap-5 empty:hidden">
          {questions
            .filter((q) => only === null || q.mark === only)
            .map(({ question, number }) => (
              <JudgedQuestion
                key={question.id}
                number={number}
                question={question}
                images={attempt.images}
                answer={answers[question.id]}
                who={who}
                grade={result.grades[question.id]}
                files={files}
                alone={alone}
                note={numbers ? `câu ${numbers[question.id]} trên đề của em này` : undefined}
              >
                {question.type === "essay" && marking?.(question)}
              </JudgedQuestion>
            ))}
        </ol>
      </div>
    </div>
  );
}
