import {
  errorNotebookPath,
  hintSteps,
  type Submission,
  type SubmissionHint,
} from "@thayquyt/contracts";
import { Button, MenuIcon } from "@thayquyt/ui";
import { useId, useState } from "react";
import { Link } from "react-router";
import { requestSubmissionHint } from "../../lib/assistant.ts";
import { TaskFailure, useTask } from "../../task.tsx";

const labels = ["Tìm chỗ đáng kiểm tra", "Thử một trường hợp nhỏ", "Kiểm tra sau khi sửa"];

export function ErrorCoach({ submission }: { submission: Submission }) {
  if (!submission.canGetHints || submission.hidden) return null;
  return <Coach key={submission.id} id={submission.id} opened={submission.hints ?? []} />;
}

function Coach({ id, opened }: { id: string; opened: SubmissionHint[] }) {
  const heading = useId();
  const [hints, setHints] = useState(opened);
  const { busy, failure, run } = useTask();
  const next = hintSteps[hints.length];
  return (
    <section
      aria-labelledby={heading}
      className="mt-4 min-w-0 scroll-mt-20 rounded-lg border border-ke bg-nen p-4"
    >
      <h3 id={heading} className="flex items-center gap-2 text-lg">
        <MenuIcon name="code" />
        Gợi ý sửa lỗi
      </h3>
      <p className="mt-2 text-sm text-muc-nhat">
        Mở từng bước rồi thử sửa. Bot AI đọc code em đã nộp và đề bài, không đọc tên em. Gợi ý đã mở
        được giữ lại ở đây.
      </p>
      <ol aria-live="polite" className={hints.length ? "mt-3 grid gap-2" : undefined}>
        {hints.map((hint, index) => (
          <li key={index} className="rounded-md border border-ke bg-giay p-3">
            <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 font-semibold">
              <span>
                {index + 1}. {labels[index]}
              </span>
              <span className="text-xs font-medium text-muc-nhat">
                {hint.source === "ai" ? "AI gợi ý" : "Hướng dẫn có sẵn"}
              </span>
            </p>
            <p className="mt-1 whitespace-pre-wrap wrap-anywhere">{hint.text}</p>
          </li>
        ))}
      </ol>
      <TaskFailure failure={failure} />
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        {next && (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const hint = await requestSubmissionHint(id, next);
                setHints((previous) => [...previous, hint]);
              })
            }
          >
            {busy ? "Đang lấy gợi ý" : "Mở gợi ý bước " + next}
          </Button>
        )}
        {!next && <p className="text-sm text-muc-nhat">Thử sửa và nộp lại để xem kết quả mới.</p>}
        <Link to={errorNotebookPath} className="inline-flex min-h-11 items-center">
          Sổ tay lỗi sai
        </Link>
      </div>
    </section>
  );
}
