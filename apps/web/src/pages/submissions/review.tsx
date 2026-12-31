import type { ReviewDetail } from "@thayquyt/contracts";
import { Button, CodeLines } from "@thayquyt/ui";
import { type ReactNode, useState } from "react";
import { SOURCES } from "../../lib/judging.ts";
import { FILE_NAMES, LANGUAGE_CODES, readable } from "../../lib/problems.ts";
import { submittedAt } from "../../lib/time.ts";
import { PageHead } from "../../page-head.tsx";
import { numbers, Output, VerdictLamp } from "../practice/results.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { type Spot, TestGrid } from "../practice/test-grid.tsx";

/** Mở sẵn test trượt đầu tiên, vì đó là thứ người xem cần tìm. */
function firstFailed({ tests }: ReviewDetail): Spot | null {
  for (const [group, list] of tests.entries()) {
    const test = list.findIndex((t) => t.verdict !== null && t.verdict !== "ACCEPTED");
    if (test !== -1) return { group, test };
  }
  return null;
}

/** Bài của học sinh, dành cho người được chấm. Có thêm dữ liệu test và đường tới các bài khác của em. */
export function ReviewView({
  submission,
  onReload,
}: {
  submission: ReviewDetail;
  onReload: () => void;
}) {
  const [picked, setPicked] = useState(() => firstFailed(submission));
  const [copied, setCopied] = useState(false);
  const { student, problem, source, classroom, languageCode, sourceCode, compileOutput } =
    submission;
  const { status, verdict, score, groups, tests, executionTimeMs, memoryKb } = submission;
  const others = (query: Record<string, string>) =>
    `/tin-hoc/bai-nop?${new URLSearchParams(query)}`;
  const code = readable(languageCode, sourceCode);
  const ran = verdict !== null && verdict !== "COMPILATION_ERROR" && verdict !== "SYSTEM_ERROR";
  return (
    <>
      <title>{`${student.displayName}: ${problem.title} - ThayQuyt`}</title>
      <PageHead
        icon="bolt"
        title={problem.title}
        back={{ to: "/tin-hoc/bai-nop", label: "Bài nộp" }}
        lead={`${student.displayName}, nộp lúc ${submittedAt(submission.submittedAt)}`}
      />
      <dl className="tq-khung tq-o-nho mt-5">
        <Figure name="Kết quả">
          <VerdictLamp verdict={verdict} score={score} pending="Đang chờ" />
        </Figure>
        <Figure name="Nộp ở">
          {SOURCES[source]}
          {classroom && `, ${classroom}`}
        </Figure>
        <Figure name="Ngôn ngữ">{LANGUAGE_CODES[languageCode]}</Figure>
        <Figure name="Test chạy lâu nhất">
          {numbers(executionTimeMs, memoryKb).join(", ") || "Chưa có"}
        </Figure>
      </dl>
      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <section aria-labelledby="tung-test" className="tq-khung grid min-w-0 gap-4 self-start p-5">
          <h2 id="tung-test" className="text-2xl">
            Từng test
          </h2>
          {status !== "FINAL" && (
            <div className="flex flex-wrap items-center gap-4">
              <p>{status === "RUNNING" ? "Máy đang chấm." : "Bài đang chờ tới lượt chấm."}</p>
              <Button icon={copied ? "check" : "copy"} variant="secondary" onClick={onReload}>
                Xem lại kết quả
              </Button>
            </div>
          )}
          {verdict === "COMPILATION_ERROR" && <p>Bài không dịch được nên chưa chạy test nào.</p>}
          {verdict === "SYSTEM_ERROR" && (
            <p>Máy chấm trục trặc, không phải lỗi của học sinh. Quản trị viên cho chấm lại được.</p>
          )}
          {compileOutput && <Output title="Trình dịch báo" text={compileOutput} />}
          {ran && (
            <>
              <TestGrid
                groups={groups}
                tests={tests}
                picked={picked}
                onPick={submission.cases ? setPicked : undefined}
              />
              {submission.cases ? (
                picked && <Case submission={submission} spot={picked} />
              ) : (
                <p className="text-sm text-muc-nhat">
                  Đề này do người khác ra nên bạn không đọc được dữ liệu test.
                </p>
              )}
            </>
          )}
        </section>
        <section aria-label="Code đã nộp" className="tq-dem tq-khung min-w-0 bg-nen">
          <div className="flex items-center justify-between gap-4 border-b border-ke bg-giay py-1 pl-4 pr-2">
            <span>{FILE_NAMES[languageCode]}</span>
            <button
              type="button"
              className="tq-nut tq-nut-nho"
              data-kieu="secondary"
              onClick={() =>
                void navigator.clipboard.writeText(code).then(
                  () => setCopied(true),
                  () => setCopied(false),
                )
              }
            >
              {copied ? "Đã chép" : "Chép code"}
            </button>
          </div>
          <CodeLines code={code} />
        </section>
      </div>
      <p className="mt-5 flex flex-wrap gap-3">
        <ActionLink icon="bolt" to={others({ student: student.id, problem: problem.slug })}>
          Các lần nộp khác của em này ở bài này
        </ActionLink>
        <ActionLink icon="person" to={others({ student: student.id })}>
          Mọi bài em này nộp
        </ActionLink>
        <ActionLink icon="people" to={others({ problem: problem.slug })}>
          Mọi người nộp bài này
        </ActionLink>
      </p>
    </>
  );
}

function Figure({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Case({ submission, spot }: { submission: ReviewDetail; spot: Spot }) {
  const data = submission.cases?.[spot.group]?.[spot.test];
  const outcome = submission.tests[spot.group]?.[spot.test];
  if (!data || !outcome) return null;
  const { input, output } = data;
  return (
    <section aria-live="polite" className="grid gap-3 border-t border-ke pt-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h3 className="font-chinh text-lg">
          Test {spot.test + 1}, {submission.groups[spot.group]?.name}
        </h3>
        <VerdictLamp verdict={outcome.verdict} pending="Chưa chạy" />
        <span className="text-sm text-muc-nhat">
          {numbers(outcome.executionTimeMs, outcome.memoryKb).join(", ")}
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Output title={input.cut ? "Vào (đã cắt bớt)" : "Vào"} text={input.text} empty="Trống." />
        <Output title={output.cut ? "Đáp án (đã cắt bớt)" : "Đáp án"} text={output.text} />
      </div>
    </section>
  );
}
