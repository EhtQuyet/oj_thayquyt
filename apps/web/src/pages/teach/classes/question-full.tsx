import type { ReactNode } from "react";
import { FormulaText } from "../../../formula-text.tsx";
import { QUESTION_TYPES } from "../../../lib/class-labels.ts";
import type { DraftQuestion } from "./questions.tsx";

/** Một câu cho người soạn đọc lướt: đủ đề, đáp án và chỗ nào đúng. */
export function QuestionFull({
  question: q,
  lead,
  more,
  image,
}: {
  question: DraftQuestion;
  /** Đứng trước câu hỏi, ví dụ "Câu 3." */
  lead?: string;
  /** Nối sau kiểu câu. */
  more?: ReactNode;
  /** Link ảnh của câu. */
  image?: string;
}) {
  const statements = q.type === "statements";
  return (
    <>
      <p className="whitespace-pre-line wrap-anywhere">
        {lead && <strong>{lead} </strong>}
        <FormulaText>{q.prompt || "Chưa có câu hỏi"}</FormulaText>
      </p>
      {image && (
        <img
          src={image}
          alt={q.image?.alt ?? ""}
          loading="lazy"
          className="max-h-48 max-w-full justify-self-start rounded-md border border-ke"
        />
      )}
      {q.code && (
        <pre className="font-ma overflow-x-auto rounded-md border border-ke px-3 py-2 text-sm">
          {q.code}
        </pre>
      )}
      {q.options.length > 0 && (
        <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
          {q.options.map((o, i) => (
            <li
              key={o.id}
              className={`flex gap-2 wrap-anywhere ${o.correct ? "font-semibold text-la" : ""}`}
            >
              <span className="shrink-0">
                {statements ? `${"abcd"[i] ?? ""})` : `${"ABCDEFGH"[i] ?? ""}.`}
              </span>
              <span className="min-w-0">
                <FormulaText>{o.text || "Chưa có đáp án"}</FormulaText>
                {statements ? (o.correct ? " (Đúng)" : " (Sai)") : null}
                {!statements && o.correct && <span className="sr-only"> (đáp án đúng)</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {q.accepted.length > 0 && (
        <p className="font-semibold text-la">Đáp án: {q.accepted.join(" hoặc ")}</p>
      )}
      <p className="text-sm text-muc-nhat">
        {QUESTION_TYPES[q.type]}
        {more}
      </p>
    </>
  );
}
