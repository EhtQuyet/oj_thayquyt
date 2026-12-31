import {
  ERROR_NOTEBOOK_LIMIT,
  errorNotebookResponseSchema,
  type NotebookError,
  practiceErrors,
} from "@thayquyt/contracts";
import { SelectField, VERDICTS } from "@thayquyt/ui";
import { useState } from "react";
import { call } from "../../lib/classes.ts";
import { LANGUAGE_CODES, TOPICS } from "../../lib/problems.ts";
import { submittedAt } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { ListFrame } from "../../list-frame.tsx";
import { PageHead } from "../../page-head.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { VerdictLamp } from "../practice/results.tsx";

const loadNotebook = () => call("GET", "/me/error-notebook", errorNotebookResponseSchema);

export function ErrorNotebookPage() {
  const { state, retry } = useLoad(loadNotebook);
  return (
    <>
      <title>Sổ tay lỗi sai - ThayQuyt</title>
      <PageHead
        icon="notebook"
        title="Sổ tay lỗi sai"
        back={{ to: "/tin-hoc/bai-nop", label: "Bài nộp" }}
        lead="Các lỗi máy chấm ghi nhận khi em luyện C++ hoặc Python. Mở bài nộp để xem lại lỗi và lấy gợi ý sửa."
      />
      <LoadView state={state} retry={retry} what="sổ tay lỗi sai">
        {(entries) => <Notebook entries={entries} />}
      </LoadView>
    </>
  );
}

function Notebook({ entries }: { entries: NotebookError[] }) {
  const [status, setStatus] = useState("");
  const [verdict, setVerdict] = useState("");
  const visible = entries.filter(
    (entry) =>
      (!verdict || entry.verdict === verdict) &&
      (status === "" || entry.solvedAfter === (status === "solved")),
  );
  if (entries.length === 0) {
    return (
      <div className="tq-khung mt-5 grid gap-3 p-5">
        <p>Chưa có lỗi nào từ các bài luyện tự do.</p>
        <div>
          <ActionLink icon="code" to="/tin-hoc/luyen-tap">
            Mở kho bài luyện
          </ActionLink>
        </div>
      </div>
    );
  }
  return (
    <ListFrame
      title="Lỗi đã gặp"
      count={visible.length}
      tools={
        <>
          <SelectField
            label="Trạng thái ôn tập"
            hideLabel
            name="status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">Trạng thái ôn tập</option>
            <option value="open">Chưa giải đúng sau lỗi</option>
            <option value="solved">Đã giải đúng sau lỗi</option>
          </SelectField>
          <SelectField
            label="Loại lỗi"
            hideLabel
            name="verdict"
            value={verdict}
            onChange={(event) => setVerdict(event.target.value)}
          >
            <option value="">Loại lỗi</option>
            {practiceErrors.map((code) => (
              <option key={code} value={code}>
                {VERDICTS[code].label}
              </option>
            ))}
          </SelectField>
        </>
      }
    >
      {entries.length === ERROR_NOTEBOOK_LIMIT && (
        <p className="text-sm text-muc-nhat">
          Đang hiển thị tối đa {ERROR_NOTEBOOK_LIMIT} nhóm lỗi gần nhất.
        </p>
      )}
      {visible.length === 0 && <p role="status">Không có lỗi phù hợp với bộ lọc.</p>}
      <ul className="tq-ds" hidden={visible.length === 0}>
        {visible.map((entry) => (
          <li
            className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
            key={entry.submissionId}
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <h2 className="text-lg wrap-anywhere">{entry.title}</h2>
                <VerdictLamp verdict={entry.verdict} />
              </div>
              <p className="mt-1 text-sm text-muc-nhat">
                {LANGUAGE_CODES[entry.languageCode]} · {entry.occurrences} lần · Gần nhất{" "}
                {submittedAt(entry.latestAt)}
              </p>
              {entry.topics.length > 0 && (
                <p className="mt-1 text-sm text-muc-nhat">
                  Chủ đề bài: {entry.topics.map((topic) => TOPICS[topic]).join(", ")}
                </p>
              )}
              <p
                className={
                  "mt-2 text-sm font-semibold " + (entry.solvedAfter ? "text-la" : "text-muc")
                }
              >
                {entry.solvedAfter
                  ? "Đã giải đúng sau lần sai này"
                  : "Chưa giải đúng sau lần sai này"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <ActionLink icon="bolt" to={"/tin-hoc/bai-nop/" + entry.submissionId}>
                Xem bài nộp
              </ActionLink>
              {entry.problemOpen && (
                <ActionLink icon="code" to={"/tin-hoc/luyen-tap/" + encodeURIComponent(entry.slug)}>
                  Luyện lại
                </ActionLink>
              )}
            </div>
          </li>
        ))}
      </ul>
    </ListFrame>
  );
}
