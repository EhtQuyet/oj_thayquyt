import type { TeacherAttempt } from "@thayquyt/contracts";
import { CodeLines } from "@thayquyt/ui";
import { useCallback, useState } from "react";
import { Link, useParams } from "react-router";
import { DeskHead } from "../../../page-head.tsx";
import { num } from "../../../lib/class-labels.ts";
import { classDesk } from "../../../lib/classes.ts";
import { FILE_NAMES, readable } from "../../../lib/problems.ts";
import { submittedAt } from "../../../lib/time.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { LoadView } from "../../../load-view.tsx";
import { NotHere } from "../../../not-here.tsx";
import { ActionLink } from "../../../primary-link.tsx";
import { GradeEssay } from "./grade-essay.tsx";
import { Judged } from "../../attempt/result.tsx";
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
          <View key={attempt.id} initial={attempt} />
        ) : (
          <NotHere title="Không có bài làm này">
            Có thể đây là bài ở lớp khác. <Link to="/soan/lop">Về danh sách lớp</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

function View({ initial }: { initial: TeacherAttempt }) {
  const [attempt, setAttempt] = useState(initial);
  const { student, title, kind, parentId, startedAt, submittedAt: at, result, nextId } = attempt;
  return (
    <>
      <title>{`${student}: ${title} - ThayQuyt`}</title>
      <DeskHead
        title={student}
        back={{
          to: kind === "exam" ? `/soan/ky-thi/${parentId}` : `/soan/bai-giao/${parentId}`,
          label: title,
        }}
        lead={
          <>
            Vào làm {submittedAt(startedAt)}, {at ? `nộp ${submittedAt(at)}.` : "chưa nộp."}
          </>
        }
      />
      {nextId && (
        <p className="tq-khung mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
          {result && result.waiting > 0
            ? `Em này còn ${result.waiting} câu tự luận chưa chấm.`
            : "Còn bài của em khác chưa chấm tự luận."}
          <ActionLink icon="next" to={`/soan/luot/${nextId}`}>
            Bài kế tiếp chưa chấm
          </ActionLink>
        </p>
      )}
      {result && (
        <Judged
          attempt={attempt}
          result={result}
          who="Học sinh"
          marking={(question) => (
            <GradeEssay
              key={question.id}
              attempt={attempt}
              question={question}
              onGraded={setAttempt}
            />
          )}
        />
      )}
      <Codes attempt={attempt} />
    </>
  );
}

function Codes({ attempt: { submissions, problems } }: { attempt: TeacherAttempt }) {
  if (submissions.length === 0) return null;
  const nameOf = (slug: string) => problems.find((p) => p.slug === slug)?.title ?? slug;
  return (
    <section aria-labelledby="code-da-nop" className="pt-8">
      <h2 id="code-da-nop" className="mb-3 text-xl">
        Code đã nộp
      </h2>
      <ul className="tq-ds">
        {submissions.map((s) => (
          <li key={s.id}>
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
                <p className="border-b border-ke bg-giay px-4 py-1">
                  {s.languageCode && FILE_NAMES[s.languageCode]}
                </p>
                <CodeLines code={readable(s.languageCode, s.content ?? "")} />
              </div>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}
