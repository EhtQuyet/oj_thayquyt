import type { LanguageCode, Run, Submission, Verdict } from "@thayquyt/contracts";
import { ActionIcon, VerdictPanel, VERDICTS } from "@thayquyt/ui";
import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router";
import { clockAt } from "../../lib/time.ts";
import { TestGrid } from "./test-grid.tsx";

const HINTS: Record<Verdict, string> = {
  ACCEPTED: "Quýt chín rồi. Thử tìm cách viết khác gọn hơn xem.",
  WRONG_ANSWER: "Còn trường hợp chưa đúng. Thử số nhỏ nhất, lớn nhất và số âm xem.",
  TIME_LIMIT: "Xem lại vòng lặp: nó có dừng không, có chạy thừa lượt nào không.",
  MEMORY_LIMIT: "Xem lại mảng: có khai báo to quá, hay có hàm gọi chính nó mãi không.",
  RUNTIME_ERROR: "Hay gặp nhất: chia cho 0, đọc ra ngoài mảng, đọc thiếu dữ liệu vào.",
  COMPILATION_ERROR: "Đọc dòng lỗi đầu tiên trước, các dòng sau thường do nó mà ra.",
  SYSTEM_ERROR: "Không phải lỗi của em. Bài vẫn được giữ, nộp lại sau ít phút nhé.",
};

/** Người làm Scratch gặp lỗi khác với người viết code. */
const SCRATCH_HINTS: Partial<Record<Verdict, string>> = {
  WRONG_ANSWER:
    "Chưa khớp. Xem em có nói thêm chữ nào ngoài kết quả không, rồi thử số lớn và số âm.",
  TIME_LIMIT: "Có vòng lặp chạy mãi. Tìm khối liên tục, hoặc điều kiện dừng không bao giờ đúng.",
  MEMORY_LIMIT: "Danh sách hoặc chuỗi dài ra mãi, hay có khối tự tạo gọi chính nó không dừng.",
  RUNTIME_ERROR: "Hay gặp nhất: hỏi nhiều lần hơn số dữ liệu đề cho.",
  COMPILATION_ERROR: "Dự án có khối mà máy chấm chưa hiểu.",
};
const hintOf = (verdict: Verdict, language: LanguageCode) =>
  (language === "scratch3" && SCRATCH_HINTS[verdict]) || HINTS[verdict];
const compilerSays = (language: LanguageCode) =>
  language === "scratch3" ? "Máy chấm báo" : "Trình dịch báo";

/** Con số của phiếu kết quả. */
export const numbers = (timeMs: number | null, memoryKb: number | null) =>
  [
    timeMs === null ? null : `${timeMs} ms`,
    memoryKb === null ? null : `${(memoryKb / 1024).toFixed(1)} MB`,
  ].filter((v) => v !== null);

export function SubmissionResult({
  submission,
  online,
  children,
}: {
  submission: Submission;
  online: boolean | null;
  /** Đứng ngay dưới phiếu kết quả, trên điểm từng phần. */
  children?: ReactNode;
}) {
  const { status, verdict, score, groups, tests, compileOutput, executionTimeMs, memoryKb } =
    submission;
  // Bài thi chưa tới lúc công bố: chỉ báo đã nhận, không nói gì về đúng sai.
  if (submission.hidden) {
    return (
      <p>
        Đã nhận bài lúc {clockAt(submission.submittedAt)}. Kết quả hiện sau khi điểm được công bố.
        Em nộp lại được, máy lấy lần cao điểm nhất.
      </p>
    );
  }
  if (status !== "FINAL" || verdict === null) {
    return (
      <VerdictPanel
        state="PENDING"
        label={
          online === false
            ? "Đã nhận · Chờ máy chấm"
            : status === "RUNNING"
              ? "Đang chấm"
              : undefined
        }
      >
        <p className="mt-1">
          {online === false
            ? "Máy chấm đang nghỉ. Bài sẽ tự chấm khi máy mở lại. Em không cần nộp lại."
            : "Bài đã được nhận. Em cứ ở lại hoặc đi làm việc khác đều được."}
        </p>
        {online === false && <Link to="/tin-hoc/bai-nop">Theo dõi trong Bài nộp</Link>}
      </VerdictPanel>
    );
  }
  const total = groups.reduce((sum, g) => sum + g.points, 0);
  const judged = verdict !== "SYSTEM_ERROR";
  const withGroups = judged && verdict !== "COMPILATION_ERROR";
  return (
    <div className="@container">
      {/* Đủ rộng thì điểm từng phần đứng cạnh phiếu, để ngăn kết quả thấp vẫn thấy hết. */}
      <div
        className={`grid items-start gap-x-6 gap-y-4 ${withGroups ? "@4xl:grid-cols-[3fr_2fr]" : ""}`}
      >
        <div className="grid gap-4">
          <VerdictPanel
            state={verdict}
            meta={
              judged
                ? [`${score}/${total}`, ...numbers(executionTimeMs, memoryKb)].join(" · ")
                : undefined
            }
          >
            <p className="mt-1">{hintOf(verdict, submission.languageCode)}</p>
          </VerdictPanel>
          {children}
        </div>
        {compileOutput && (
          <Output title={compilerSays(submission.languageCode)} text={compileOutput} />
        )}
        {withGroups && <TestGrid groups={groups} tests={tests} />}
      </div>
    </div>
  );
}

/** Kết quả chấm trong danh sách: mã viết tắt, tên và điểm, màu riêng cho từng kiểu lỗi. */
export function VerdictLamp({
  verdict,
  score = null,
  pending = "Chưa chấm",
}: {
  verdict: Verdict | null;
  score?: number | null;
  pending?: string;
}) {
  if (verdict === null) {
    return (
      <span className="tq-nhan">
        <ActionIcon name="clock" size={16} />
        {pending}
      </span>
    );
  }
  const { label, short, color } = VERDICTS[verdict];
  return (
    <span className="tq-nhan tq-ket" style={{ "--mau": color } as CSSProperties} title={label}>
      {short ? (
        <>
          <b aria-hidden="true">{short}</b>
          <span className="sr-only">{label}</span>
        </>
      ) : (
        label
      )}
      {score !== null && <span className="font-ma">{score} điểm</span>}
    </span>
  );
}

/** Chạy thử chỉ cho xem chương trình in ra gì, không phải một kết quả chấm nên không có quả quýt. */
export function RunResult({ run, language }: { run: Run; language: LanguageCode }) {
  const { result } = run;
  if (!result) return <p>{run.status === "RUNNING" ? "Đang chạy" : "Đang chờ tới lượt"}</p>;
  const { outcome, stdout, stderr, compileOutput, stdoutTruncated, executionTimeMs, memoryKb } =
    result;
  return (
    <div className="grid gap-3">
      <p>
        {outcome === "COMPLETED"
          ? "Chạy xong."
          : `${VERDICTS[outcome].label}. ${hintOf(outcome, language)}`}{" "}
        <span className="text-muc-nhat">{numbers(executionTimeMs, memoryKb).join(", ")}</span>
      </p>
      {compileOutput && outcome === "COMPILATION_ERROR" ? (
        <Output title={compilerSays(language)} text={compileOutput} />
      ) : (
        outcome !== "SYSTEM_ERROR" && (
          <Output
            title={stdoutTruncated ? "In ra (dài quá nên đã cắt bớt)" : "In ra"}
            text={stdout}
            empty={language === "scratch3" ? "Dự án không nói gì." : "Chương trình không in ra gì."}
          />
        )
      )}
      {stderr && <Output title="Báo lỗi" text={stderr} />}
    </div>
  );
}

export function Output({ title, text, empty }: { title: string; text: string; empty?: string }) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-sm text-muc-nhat">{title}</p>
      {text === "" && empty ? (
        <p>{empty}</p>
      ) : (
        <pre
          tabIndex={0}
          aria-label={title}
          className="font-ma max-h-64 overflow-auto border border-ke px-3 py-2 text-[0.9375rem] leading-relaxed"
        >
          {text}
        </pre>
      )}
    </div>
  );
}
