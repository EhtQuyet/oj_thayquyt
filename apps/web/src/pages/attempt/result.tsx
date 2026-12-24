import type { Attempt } from "@thayquyt/contracts";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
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
  const { id, title, kind, parentId, submittedAt: at, reveal, result } = attempt;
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
  const back =
    kind === "quiz"
      ? { to: `/bai-giao/${parentId}`, label: "Về bài giao" }
      : { to: `/thi/${parentId}`, label: "Về kỳ thi" };
  return (
    <>
      <title>{`Bài đã nộp: ${title} - ThayQuyt`}</title>
      <PageHead
        title={title}
        back={back}
        art="slip"
        lead={at && `Đã nhận bài lúc ${submittedAt(at)}.`}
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
      </PageHead>
      {result && <Judged attempt={attempt} result={result} />}
    </>
  );
}

type Result = NonNullable<Attempt["result"]>;

function Score({ result: { score, total, judging } }: { result: Result }) {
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
}: {
  attempt: Attempt;
  result: Result;
  who?: string;
}) {
  const { problems, answers, startedAt, submittedAt: at } = attempt;
  const [only, setOnly] = useState<Mark | null>(null);
  const questions = result.questions.map((question, i) => ({
    question,
    number: i + 1,
    mark: markOf(question, answers[question.id]),
  }));
  const count = (mark: Mark) => questions.filter((q) => q.mark === mark).length;
  const marks = MARK_ORDER.filter((m) => count(m) > 0);
  return (
    <div className="mt-5 grid items-start gap-5 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <aside
        aria-label="Kết quả"
        className="tq-khung grid gap-5 p-5 lg:sticky lg:top-[calc(var(--dau)+1rem)] lg:max-h-[calc(100dvh-var(--dau)-2rem)] lg:overflow-y-auto"
      >
        <Score result={result} />
        <dl className="tq-doi-dong">
          {questions.length > 0 &&
            MARK_ORDER.filter((mark) => mark !== "part" || count(mark) > 0).map((mark) => (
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
                        : `${num(p.earned)} trên ${p.points} điểm`}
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
        <ol className="grid gap-5 empty:hidden">
          {questions
            .filter((q) => only === null || q.mark === only)
            .map(({ question, number }) => (
              <JudgedQuestion
                key={question.id}
                number={number}
                question={question}
                answer={answers[question.id]}
                who={who}
              />
            ))}
        </ol>
      </div>
    </div>
  );
}
