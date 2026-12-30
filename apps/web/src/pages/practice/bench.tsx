import type { ProblemDetail } from "@thayquyt/contracts";
import { Button, IconButton, TextAreaField } from "@thayquyt/ui";
import type { ReactNode } from "react";
import type { Outcome } from "../../lib/judging.ts";
import { ActionLink } from "../../primary-link.tsx";
import { ErrorCoach } from "../submissions/error-coach.tsx";
import { NextUp } from "./next-up.tsx";
import { RunResult, SubmissionResult } from "./results.tsx";

interface Props {
  problem: ProblemDetail;
  outcome: Outcome | null;
  pending: Outcome["kind"] | null;
  online: boolean | null;
  /** Ô dữ liệu vào của chạy thử có đang mở không. */
  trying: boolean;
  /** Không phải đang thi: được xem lại các lần đã nộp. */
  practising: boolean;
  /** Đang luyện tự do: giải xong thì chỉ bài kế tiếp. */
  onward: boolean;
  /** Hiện khi bài chưa đúng: đường tới video ôn lại. */
  review?: ReactNode;
  stdin: string;
  onStdin: (value: string) => void;
  onRun: () => void;
  onClose: () => void;
}

/** Phần kết quả: nằm dưới ô code ở màn rộng, là tab riêng ở màn hẹp. */
export function Bench(props: Props) {
  const { problem, outcome, pending, online, trying, practising, onward, review } = props;
  const { stdin, onStdin, onRun, onClose } = props;
  const submission = outcome?.kind === "submission" ? outcome : null;
  const run = outcome?.kind === "run" ? outcome : null;
  return (
    <section aria-label="Kết quả" className="tq-khung tq-khu-ket-qua">
      <div className="flex items-center justify-between border-b border-ke pl-4">
        <h2 className="text-lg">{trying ? "Chạy thử" : "Kết quả chấm"}</h2>
        <span className="max-lg:hidden">
          <IconButton icon="close" label="Đóng phần kết quả" onClick={onClose} />
        </span>
      </div>
      <div className="min-h-0 overflow-y-auto p-4">
        {trying ? (
          <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
            <form
              className="grid content-start gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                onRun();
              }}
            >
              <TextAreaField
                name="stdin"
                label="Dữ liệu vào"
                rows={3}
                wrap="off"
                spellCheck={false}
                className="tq-tu-gian font-ma max-h-48 text-[0.9375rem]"
                value={stdin}
                onChange={(e) => onStdin(e.target.value)}
              />
              <Button
                type="submit"
                variant="secondary"
                className="justify-self-start"
                disabled={pending !== null || online === false}
              >
                {pending === "run" ? "Đang chạy" : "Chạy"}
              </Button>
              <p className="text-sm text-muc-nhat">Chạy thử không tính điểm.</p>
            </form>
            <div aria-live="polite" className="min-w-0">
              {run?.failure && <p className="text-but-do">{run.failure}</p>}
              {run?.value && <RunResult run={run.value} language={run.language} />}
            </div>
          </div>
        ) : (
          <div aria-live="polite">
            {submission?.failure && <p className="text-but-do">{submission.failure}</p>}
            {submission?.value ? (
              <SubmissionResult submission={submission.value} online={online}>
                {onward && submission.value.verdict === "ACCEPTED" && (
                  <NextUp key={submission.value.id} after={problem.slug} />
                )}
                {submission.value.verdict !== "ACCEPTED" &&
                  submission.value.verdict !== "SYSTEM_ERROR" &&
                  review}
              </SubmissionResult>
            ) : (
              !submission?.failure && (
                <p>
                  {pending === "submission"
                    ? "Đang gửi bài"
                    : "Em chưa nộp lần nào từ lúc mở trang này."}
                </p>
              )
            )}
            {onward && submission?.value && <ErrorCoach submission={submission.value} />}
            {practising && (
              <p className="mt-4">
                <ActionLink icon="bolt" to={`/tin-hoc/bai-nop?problem=${problem.slug}`}>
                  Các lần đã nộp bài này
                </ActionLink>
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
