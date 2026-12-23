import type { Submission } from "@thayquyt/contracts";
import { CodeLines } from "@thayquyt/ui";
import { useCallback, useState } from "react";
import { Link, useParams } from "react-router";
import { Band } from "../../band.tsx";
import { judging, useJudgeOnline, usePolledSubmission } from "../../lib/judging.ts";
import { FILE_NAMES, LANGUAGE_CODES } from "../../lib/problems.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { SubmissionResult } from "../practice/results.tsx";
import { submittedAt } from "../../lib/time.ts";

export function SubmissionPage() {
  const { id = "" } = useParams();
  const load = useCallback(() => judging.submission(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="bài nộp">
      {(submission) =>
        submission ? <View key={submission.id} initial={submission} /> : <Missing />
      }
    </LoadView>
  );
}

function Missing() {
  return (
    <Band className="py-10">
      <h1 className="text-4xl">Không có bài nộp này</h1>
      <p className="mt-3">
        Đường dẫn bị gõ sai, hoặc đây là bài của bạn khác.{" "}
        <Link to="/bai-nop">Xem các bài em đã nộp</Link>
      </p>
    </Band>
  );
}

function View({ initial }: { initial: Submission }) {
  const [submission, setSubmission] = useState(initial);
  const online = useJudgeOnline();
  usePolledSubmission(submission, setSubmission);
  const { problem, languageCode, sourceCode, submittedAt: at } = submission;
  return (
    <>
      <title>{`Bài nộp: ${problem.title} - ThayQuyt`}</title>
      <Band className="pt-8 pb-6">
        <Link to="/bai-nop" className="inline-flex min-h-11 items-center">
          Bài đã nộp
        </Link>
        <h1 className="text-3xl wrap-anywhere sm:text-4xl">{problem.title}</h1>
        <p className="mt-2 text-muc-nhat">
          {LANGUAGE_CODES[languageCode]}, nộp lúc {submittedAt(at)}
        </p>
      </Band>
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section aria-label="Kết quả" aria-live="polite" className="min-w-0">
          <SubmissionResult submission={submission} online={online} />
          <p className="mt-6">
            <Link to={`/luyen-tap/${encodeURIComponent(problem.slug)}`}>Làm tiếp bài này</Link>
          </p>
        </section>
        <section aria-label="Code đã nộp" className="tq-dem tq-khung min-w-0 bg-nen">
          <p className="border-b-3 border-ke bg-giay px-4 py-2">{FILE_NAMES[languageCode]}</p>
          <CodeLines code={sourceCode.trimEnd()} />
        </section>
      </div>
    </>
  );
}
