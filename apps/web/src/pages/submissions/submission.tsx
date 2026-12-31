import type { Submission } from "@thayquyt/contracts";
import { ActionIcon, CodeLines } from "@thayquyt/ui";
import { useCallback, useState } from "react";
import { Link, useParams } from "react-router";
import { judging, reviewing, useJudgeOnline, usePolledSubmission } from "../../lib/judging.ts";
import { FILE_NAMES, LANGUAGE_CODES, readable } from "../../lib/problems.ts";
import { useSession } from "../../lib/session.ts";
import { isReviewer } from "../../lib/teaching.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { NotHere } from "../../not-here.tsx";
import { PageHead } from "../../page-head.tsx";
import { SubmissionResult } from "../practice/results.tsx";
import { ErrorCoach } from "./error-coach.tsx";
import { ReviewView } from "./review.tsx";
import { submittedAt } from "../../lib/time.ts";

/** Người được chấm thì xem bản có dữ liệu test; còn lại chỉ mở được bài của chính mình. */
export function SubmissionPage() {
  const { id = "" } = useParams();
  const session = useSession();
  const staff = session.status === "user" && isReviewer(session.user.roles);
  const load = useCallback(async () => {
    const review = staff ? await reviewing.get(id) : null;
    return review ? { review } : { own: await judging.submission(id) };
  }, [id, staff]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="bài nộp">
      {({ review, own }) =>
        review ? (
          <ReviewView key={review.id} submission={review} onReload={retry} />
        ) : own ? (
          <View key={own.id} initial={own} />
        ) : (
          <Missing />
        )
      }
    </LoadView>
  );
}

function Missing() {
  return (
    <NotHere title="Không mở được bài nộp này">
      Đường dẫn bị gõ sai, hoặc đây là bài của người khác. Code chỉ người nộp và thầy cô phụ trách
      xem được. <Link to="/tin-hoc/bai-nop">Về danh sách bài nộp</Link>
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
        icon="bolt"
        title={problem.title}
        back={{ to: "/tin-hoc/bai-nop", label: "Bài nộp" }}
        lead={`${LANGUAGE_CODES[languageCode]}, nộp lúc ${submittedAt(at)}`}
      />
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section
          aria-label="Kết quả"
          aria-live="polite"
          className="tq-khung min-w-0 self-start p-5"
        >
          <SubmissionResult submission={submission} online={online} />
          <ErrorCoach submission={submission} />
          <p className="mt-5">
            <Link
              to={`/tin-hoc/luyen-tap/${encodeURIComponent(problem.slug)}`}
              className="tq-nut gap-2"
              data-kieu="secondary"
            >
              <ActionIcon name="code" />
              Làm tiếp bài này
            </Link>
          </p>
        </section>
        <section
          aria-label="Code đã nộp"
          className="tq-dem tq-khung min-w-0 self-start bg-nen lg:sticky lg:top-[calc(var(--dau)+1rem)] lg:max-h-[calc(100dvh-var(--dau)-2rem)] lg:overflow-auto"
        >
          <p className="border-b border-ke bg-giay px-4 py-2">{FILE_NAMES[languageCode]}</p>
          <CodeLines code={readable(languageCode, sourceCode)} />
        </section>
      </div>
    </>
  );
}
