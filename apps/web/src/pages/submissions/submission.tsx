import type { Submission } from "@thayquyt/contracts";
import { CodeLines } from "@thayquyt/ui";
import { useCallback, useState } from "react";
import { Link, useParams } from "react-router";
import { judging, useJudgeOnline, usePolledSubmission } from "../../lib/judging.ts";
import { FILE_NAMES, LANGUAGE_CODES } from "../../lib/problems.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { NotHere } from "../../not-here.tsx";
import { PageHead } from "../../page-head.tsx";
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
    <NotHere title="Không có bài nộp này">
      Đường dẫn bị gõ sai, hoặc đây là bài của bạn khác.{" "}
      <Link to="/bai-nop">Xem các bài em đã nộp</Link>
    </NotHere>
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
      <PageHead
        title={problem.title}
        back={{ to: "/bai-nop", label: "Bài đã nộp" }}
        art="slip"
        lead={`${LANGUAGE_CODES[languageCode]}, nộp lúc ${submittedAt(at)}`}
      />
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section aria-label="Kết quả" aria-live="polite" className="tq-khung min-w-0 p-5">
          <SubmissionResult submission={submission} online={online} />
          <p className="mt-5">
            <Link
              to={`/luyen-tap/${encodeURIComponent(problem.slug)}`}
              className="tq-nut"
              data-kieu="secondary"
            >
              Làm tiếp bài này
            </Link>
          </p>
        </section>
        <section aria-label="Code đã nộp" className="tq-dem tq-khung min-w-0 bg-nen">
          <p className="border-b border-ke bg-giay px-4 py-2">{FILE_NAMES[languageCode]}</p>
          <CodeLines code={sourceCode.trimEnd()} />
        </section>
      </div>
    </>
  );
}
