import type { TeacherAttempt } from "@thayquyt/contracts";
import { CodeLines } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link, useParams } from "react-router";
import { Band } from "../../../band.tsx";
import { num } from "../../../lib/class-labels.ts";
import { classDesk } from "../../../lib/classes.ts";
import { FILE_NAMES } from "../../../lib/problems.ts";
import { submittedAt } from "../../../lib/time.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { LoadView } from "../../../load-view.tsx";
import { NotHere } from "../../../not-here.tsx";
import { Judged, Score } from "../../attempt/result.tsx";
import { VerdictLamp } from "../../practice/results.tsx";

/** Một lượt làm bài dưới mắt giáo viên: từng câu, từng lần nộp code. */
export function TeachAttemptPage() {
  const { id = "" } = useParams();
  const load = useCallback(() => classDesk.attempt(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="bài làm">
      {(attempt) =>
        attempt ? (
          <View attempt={attempt} />
        ) : (
          <NotHere title="Không có bài làm này">
            Có thể đây là bài ở lớp khác. <Link to="/soan/lop">Về danh sách lớp</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

function View({ attempt }: { attempt: TeacherAttempt }) {
  const { student, title, kind, parentId, startedAt, submittedAt: at, result } = attempt;
  return (
    <>
      <title>{`${student}: ${title} - ThayQuyt`}</title>
      <Band className="pt-4 pb-8">
        <Link
          to={kind === "exam" ? `/soan/ky-thi/${parentId}` : `/soan/bai-giao/${parentId}`}
          className="inline-flex min-h-11 items-center wrap-anywhere"
        >
          {title}
        </Link>
        <h1 className="text-4xl wrap-anywhere">{student}</h1>
        <p className="mt-2 text-lg">
          Vào làm {submittedAt(startedAt)}, {at ? `nộp ${submittedAt(at)}.` : "chưa nộp."}
        </p>
        {result && <Score result={result} />}
      </Band>
      <Judged attempt={attempt} who="Học sinh" />
      <Codes attempt={attempt} />
    </>
  );
}

function Codes({ attempt: { submissions, problems } }: { attempt: TeacherAttempt }) {
  if (submissions.length === 0) return null;
  const nameOf = (slug: string) => problems.find((p) => p.slug === slug)?.title ?? slug;
  return (
    <section aria-labelledby="code-da-nop" className="max-w-4xl pt-8">
      <h2 id="code-da-nop" className="mb-3 text-2xl">
        Code đã nộp
      </h2>
      <ul className="border-t-3 border-ke">
        {submissions.map((s) => (
          <li key={s.id} className="border-b-3 border-ke py-2">
            <details>
              <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-6">
                <span className="min-w-0 flex-1 basis-60 underline decoration-2 underline-offset-4 wrap-anywhere">
                  {nameOf(s.problemSlug)}
                </span>
                <span className="text-muc-nhat">{submittedAt(s.submittedAt)}</span>
                <VerdictLamp verdict={s.verdict} />
                <span>{s.score === null ? "" : `${num(s.score)} trên ${num(s.total)}`}</span>
              </summary>
              <div className="tq-dem tq-khung my-3 bg-nen">
                <p className="border-b-3 border-ke bg-giay px-4 py-1">
                  {s.languageCode && FILE_NAMES[s.languageCode]}
                </p>
                <CodeLines code={(s.content ?? "").trimEnd()} />
              </div>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}
