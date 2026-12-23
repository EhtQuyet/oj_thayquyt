import {
  isAnswered,
  isCorrect,
  MAX_ANSWER_LENGTH,
  type PublicQuestion,
  type Question,
} from "@thayquyt/contracts";
import { CodeLines, TextField } from "@thayquyt/ui";
import type { ReactNode } from "react";
import { Lamp } from "../../lamp.tsx";
import { num, QUESTION_TYPES } from "../../lib/class-labels.ts";

/** Đề của một câu: số thứ tự, cách trả lời, câu hỏi và đoạn code đi kèm. */
export function QuestionHead({
  number,
  question: { type, prompt, code, points },
  extra,
}: {
  number: number;
  question: Pick<PublicQuestion, "type" | "prompt" | "code"> & { points: number | string };
  extra?: ReactNode;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6">
        <h3 className="text-xl">Câu {number}</h3>
        {extra}
      </div>
      <p className="text-sm text-muc-nhat">
        {QUESTION_TYPES[type]}, {points} điểm
      </p>
      <p className="tq-doc mt-2 whitespace-pre-line wrap-anywhere">{prompt}</p>
      {code.trim() !== "" && (
        <div className="tq-dem tq-khung mt-3">
          <CodeLines code={code.trimEnd()} />
        </div>
      )}
    </>
  );
}

/** Các đáp án để chọn, hoặc ô gõ. Cả dòng đáp án đều bấm được. */
export function AnswerInput({
  question,
  value,
  disabled = false,
  onChange,
}: {
  question: PublicQuestion;
  value: string[];
  disabled?: boolean;
  onChange: (value: string[]) => void;
}) {
  const { id, type, options } = question;
  if (type === "short") {
    return (
      <div className="mt-4 max-w-xl">
        <TextField
          name={id}
          label="Câu trả lời"
          hint="Không phân biệt chữ hoa, chữ thường."
          autoComplete="off"
          spellCheck={false}
          maxLength={MAX_ANSWER_LENGTH}
          disabled={disabled}
          value={value[0] ?? ""}
          onChange={(e) => onChange([e.target.value])}
        />
      </div>
    );
  }
  const many = type === "multiple";
  return (
    <fieldset className="mt-4 grid gap-2" disabled={disabled}>
      <legend className="sr-only">Đáp án</legend>
      {options.map((o) => (
        <label key={o.id} className="tq-dap-an">
          <input
            type={many ? "checkbox" : "radio"}
            name={id}
            className="sr-only"
            checked={value.includes(o.id)}
            onChange={(e) =>
              onChange(
                !many
                  ? [o.id]
                  : e.target.checked
                    ? [...value, o.id]
                    : value.filter((v) => v !== o.id),
              )
            }
          />
          <span className="tq-dau" data-nhieu={many || undefined} />
          <span className="tq-doc min-w-0 whitespace-pre-line wrap-anywhere">{o.text}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** Một câu sau khi công bố: em chọn gì, đáp án nào đúng, vì sao. */
export function JudgedQuestion({
  number,
  question,
  answer,
  who = "Em",
}: {
  number: number;
  question: Question;
  answer: string[] | undefined;
  who?: string;
}) {
  const { type, options, accepted, points, explanation } = question;
  const right = isCorrect(question, answer);
  return (
    <li className="border-b-3 border-ke py-6">
      <QuestionHead
        number={number}
        question={question}
        extra={
          <Lamp den={right ? "xanh" : isAnswered(answer) ? "do" : undefined}>
            {right ? `Đúng, ${num(points)} điểm` : isAnswered(answer) ? "Chưa đúng" : "Bỏ trống"}
          </Lamp>
        }
      />
      {type === "short" ? (
        <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
          <dt className="text-muc-nhat">{who} trả lời</dt>
          <dd className="wrap-anywhere">{answer?.[0]?.trim() || "Bỏ trống"}</dd>
          <dt className="text-muc-nhat">Đáp án</dt>
          <dd className="wrap-anywhere">{accepted.join(" hoặc ")}</dd>
        </dl>
      ) : (
        <ul className="mt-3 grid gap-2">
          {options.map((o) => {
            const chosen = answer?.includes(o.id) ?? false;
            const picked = chosen ? `${who} chọn` : "";
            const note = !o.correct
              ? picked
              : `Đáp án đúng${picked && `, ${picked.toLowerCase()}`}`;
            return (
              <li
                key={o.id}
                className="tq-dap-an flex-wrap"
                data-ket={o.correct ? "dung" : undefined}
              >
                <span
                  className="tq-dau"
                  data-nhieu={type === "multiple" || undefined}
                  data-chon={chosen || undefined}
                />
                <span className="tq-doc min-w-0 flex-1 basis-40 whitespace-pre-line wrap-anywhere">
                  {o.text}
                </span>
                {note && <span>{note}</span>}
              </li>
            );
          })}
        </ul>
      )}
      {explanation && (
        <div className="mt-3">
          <p className="text-muc-nhat">Vì sao</p>
          <p className="tq-doc whitespace-pre-line wrap-anywhere">{explanation}</p>
        </div>
      )}
    </li>
  );
}
