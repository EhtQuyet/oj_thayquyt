import type { GroupResult, Run, Submission, Verdict } from "@thayquyt/contracts";
import { VerdictPanel, VERDICTS } from "@thayquyt/ui";
import { clockAt } from "../../lib/time.ts";

const HINTS: Record<Verdict, string> = {
  ACCEPTED: "Bắt được bọ rồi. Thử tìm cách viết khác gọn hơn xem.",
  WRONG_ANSWER: "Có con bọ đang trốn. Thử số nhỏ nhất, lớn nhất và số âm xem.",
  TIME_LIMIT: "Xem lại vòng lặp: nó có dừng không, có chạy thừa lượt nào không.",
  MEMORY_LIMIT: "Xem lại mảng: có khai báo to quá, hay có hàm gọi chính nó mãi không.",
  RUNTIME_ERROR: "Hay gặp nhất: chia cho 0, đọc ra ngoài mảng, đọc thiếu dữ liệu vào.",
  COMPILATION_ERROR: "Đọc dòng lỗi đầu tiên trước, các dòng sau thường do nó mà ra.",
  SYSTEM_ERROR: "Không phải lỗi của em. Bài vẫn được giữ, nộp lại sau ít phút nhé.",
};

/** Con số của phiếu kết quả, viết không dấu vì dùng font pixel. */
const numbers = (timeMs: number | null, memoryKb: number | null) =>
  [
    timeMs === null ? null : `${timeMs} ms`,
    memoryKb === null ? null : `${(memoryKb / 1024).toFixed(1)} MB`,
  ].filter((v) => v !== null);

export function SubmissionResult({
  submission,
  online,
}: {
  submission: Submission;
  online: boolean | null;
}) {
  const { status, verdict, score, groups, compileOutput, executionTimeMs, memoryKb } = submission;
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
      <VerdictPanel state="PENDING" label={status === "RUNNING" ? "Đang chấm" : undefined}>
        <p className="mt-1">
          {online === false
            ? "Máy chấm đang nghỉ. Bài đã được nhận và sẽ được chấm khi máy mở lại."
            : "Bài đã được nhận. Em cứ ở lại hoặc đi làm việc khác đều được."}
        </p>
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
        <VerdictPanel
          state={verdict}
          meta={
            judged
              ? [`${score}/${total}`, ...numbers(executionTimeMs, memoryKb)].join(" · ")
              : undefined
          }
        >
          <p className="mt-1">{HINTS[verdict]}</p>
        </VerdictPanel>
        {compileOutput && <Output title="Trình dịch báo" text={compileOutput} />}
        {withGroups && <Groups groups={groups} />}
      </div>
    </div>
  );
}

function Groups({ groups }: { groups: GroupResult[] }) {
  return (
    <ul aria-label="Điểm từng phần" className="border-t-3 border-ke">
      {groups.map(({ name, points, earned, verdict }, i) => (
        <li key={i} className="flex items-center gap-3 border-b-3 border-ke py-1.5">
          <VerdictLamp verdict={verdict} />
          <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>
          <span className="shrink-0">
            {earned} trên {points} điểm
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Đèn và tên ngắn của kết quả, dùng trong danh sách thay cho con bọ. */
export function VerdictLamp({
  verdict,
  pending = "Chưa chấm",
}: {
  verdict: Verdict | null;
  pending?: string;
}) {
  if (verdict === null) {
    return (
      <span className="inline-flex items-center gap-2 text-muc-nhat">
        <span className="tq-led" />
        {pending}
      </span>
    );
  }
  const { label, short } = VERDICTS[verdict];
  const lamp = verdict === "ACCEPTED" ? "xanh" : verdict === "SYSTEM_ERROR" ? undefined : "do";
  return (
    <span className="inline-flex shrink-0 items-center gap-2" title={label}>
      <span className="tq-led" data-den={lamp} />
      {short ? (
        <>
          <span aria-hidden="true" className="font-pixel w-9 text-xs">
            {short}
          </span>
          <span className="sr-only">{label}</span>
        </>
      ) : (
        label
      )}
    </span>
  );
}

/** Chạy thử chỉ cho xem chương trình in ra gì, không phải một kết quả chấm nên không có con bọ. */
export function RunResult({ run }: { run: Run }) {
  const { result } = run;
  if (!result) return <p>{run.status === "RUNNING" ? "Đang chạy" : "Đang chờ tới lượt"}</p>;
  const { outcome, stdout, stderr, compileOutput, stdoutTruncated, executionTimeMs, memoryKb } =
    result;
  return (
    <div className="grid gap-3">
      <p>
        {outcome === "COMPLETED" ? "Chạy xong." : `${VERDICTS[outcome].label}. ${HINTS[outcome]}`}{" "}
        <span className="text-muc-nhat">{numbers(executionTimeMs, memoryKb).join(", ")}</span>
      </p>
      {compileOutput && outcome === "COMPILATION_ERROR" ? (
        <Output title="Trình dịch báo" text={compileOutput} />
      ) : (
        outcome !== "SYSTEM_ERROR" && (
          <Output
            title={stdoutTruncated ? "In ra (dài quá nên đã cắt bớt)" : "In ra"}
            text={stdout}
            empty="Chương trình không in ra gì."
          />
        )
      )}
      {stderr && <Output title="Báo lỗi" text={stderr} />}
    </div>
  );
}

function Output({ title, text, empty }: { title: string; text: string; empty?: string }) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-sm text-muc-nhat">{title}</p>
      {text === "" && empty ? (
        <p>{empty}</p>
      ) : (
        <pre
          tabIndex={0}
          aria-label={title}
          className="font-ma max-h-64 overflow-auto border-3 border-ke px-3 py-2 text-[0.9375rem] leading-relaxed"
        >
          {text}
        </pre>
      )}
    </div>
  );
}
