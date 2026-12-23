import type { Attempt } from "@thayquyt/contracts";
import { useEffect } from "react";
import { Link } from "react-router";
import { Band } from "../../band.tsx";
import { num } from "../../lib/class-labels.ts";
import { classes, type LiveAttempt } from "../../lib/classes.ts";
import { submittedAt } from "../../lib/time.ts";
import { JudgedQuestion } from "./question.tsx";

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
      <Band className="pt-4 pb-8">
        <Link to={back.to} className="inline-flex min-h-11 items-center">
          {back.label}
        </Link>
        <h1 className="text-4xl wrap-anywhere sm:text-5xl">{title}</h1>
        {at && <p className="mt-3 text-lg">Đã nhận bài lúc {submittedAt(at)}.</p>}
        {result ? (
          <Score result={result} />
        ) : (
          <p className="mt-2 max-w-prose">
            {reveal === "never"
              ? "Bài này không hiện điểm ở đây. Thầy cô sẽ báo riêng."
              : kind === "exam"
                ? "Điểm và đáp án hiện ở đây sau khi kỳ thi đóng."
                : "Điểm và đáp án hiện ở đây sau hạn nộp."}
          </p>
        )}
      </Band>
      {result && <Judged attempt={attempt} />}
    </>
  );
}

export function Score({ result }: { result: NonNullable<Attempt["result"]> }) {
  return (
    <p aria-live="polite" className="mt-4 text-2xl">
      {num(result.score)} trên {num(result.total)} điểm
      {result.judging && (
        <span className="block text-lg text-muc-nhat">
          Máy còn đang chấm code nên điểm có thể tăng.
        </span>
      )}
    </p>
  );
}

/** Từng bài code và từng câu đã chấm. Học sinh và giáo viên xem cùng một bản. */
export function Judged({ attempt, who }: { attempt: Attempt; who?: string }) {
  const { problems, answers, result } = attempt;
  return (
    <div className="max-w-4xl">
      {problems.length > 0 && (
        <section aria-labelledby="bai-code" className="pt-8">
          <h2 id="bai-code" className="text-2xl">
            Bài code
          </h2>
          <ul className="mt-3 border-t-3 border-ke">
            {problems.map((p) => (
              <li
                key={p.slug}
                className="flex flex-wrap justify-between gap-x-6 border-b-3 border-ke py-2"
              >
                <span className="min-w-0 wrap-anywhere">{p.title}</span>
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
      <ol className="pt-4">
        {result?.questions.map((q, i) => (
          <JudgedQuestion key={q.id} number={i + 1} question={q} answer={answers[q.id]} who={who} />
        ))}
      </ol>
    </div>
  );
}
