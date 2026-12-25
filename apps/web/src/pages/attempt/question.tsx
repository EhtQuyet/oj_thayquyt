import {
  isAnswered,
  isCorrect,
  MAX_ANSWER_LENGTH,
  type PublicQuestion,
  type Question,
  rightStatements,
  saidOf,
  say,
  shareOf,
} from "@thayquyt/contracts";
import { CodeLines, TextField } from "@thayquyt/ui";
import type { ReactNode } from "react";
import { Lamp } from "../../lamp.tsx";
import { num, QUESTION_TYPES } from "../../lib/class-labels.ts";

/** Đáp án ngắn thì xếp hai cột, đỡ phải cuộn. */
const SHORT_CHARS = 42;
const optionGrid = (options: { text: string }[]) =>
  `mt-4 grid gap-2.5 ${options.every((o) => o.text.length <= SHORT_CHARS && !o.text.includes("\n")) ? "sm:grid-cols-2" : ""}`;
const letter = (index: number) => String.fromCharCode(65 + index);
/** Ý của câu đúng/sai đánh a, b, c, d như đề thi. */
const smallLetter = (index: number) => String.fromCharCode(97 + index);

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
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 sm:gap-x-6">
        <div className="flex min-w-0 flex-1 basis-40 flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="tq-so-de">Câu {number}</h3>
          <p className="text-sm text-muc-nhat">
            {QUESTION_TYPES[type]}, {points} điểm
          </p>
        </div>
        {extra}
      </div>
      <p className="tq-doc mt-4 font-medium whitespace-pre-line wrap-anywhere">{prompt}</p>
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
  if (type === "statements") {
    return (
      <div className="tq-khung mt-4">
        <div aria-hidden="true" className="tq-y tq-y-dau">
          <span>Mỗi ý chọn Đúng hoặc Sai</span>
          <span>Đúng</span>
          <span>Sai</span>
        </div>
        {options.map((o, i) => (
          <fieldset key={o.id} className="tq-y" disabled={disabled}>
            <legend className="sr-only">
              Ý {smallLetter(i)}: {o.text}
            </legend>
            <span aria-hidden="true" className="tq-doc min-w-0 whitespace-pre-line wrap-anywhere">
              <b>{smallLetter(i)})</b> {o.text}
            </span>
            {[true, false].map((said) => (
              <label key={String(said)}>
                <input
                  type="radio"
                  name={`${id}-${o.id}`}
                  className="sr-only"
                  checked={saidOf(value, o.id) === said}
                  onChange={() => onChange(say(value, o.id, said))}
                />
                <span className="tq-dau" />
                <span className="sr-only">{said ? "Đúng" : "Sai"}</span>
              </label>
            ))}
          </fieldset>
        ))}
      </div>
    );
  }
  const many = type === "multiple";
  return (
    <fieldset className={optionGrid(options)} disabled={disabled}>
      <legend className="sr-only">Đáp án</legend>
      {options.map((o, i) => (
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
          <span aria-hidden="true" className="tq-chu-cai" data-nhieu={many || undefined}>
            {letter(i)}
          </span>
          <span className="tq-doc min-w-0 whitespace-pre-line wrap-anywhere">{o.text}</span>
        </label>
      ))}
    </fieldset>
  );
}

export type Mark = "right" | "part" | "wrong" | "blank";
export const MARKS = {
  right: { den: "xanh", text: "Đúng" },
  part: { den: "vang", text: "Đúng một phần" },
  wrong: { den: "do", text: "Chưa đúng" },
  blank: { den: undefined, text: "Bỏ trống" },
} as const;
export const MARK_ORDER = ["right", "part", "wrong", "blank"] as const satisfies Mark[];
export const markOf = (question: Question, answer: string[] | undefined): Mark =>
  isCorrect(question, answer)
    ? "right"
    : shareOf(question, answer) > 0
      ? "part"
      : isAnswered(answer)
        ? "wrong"
        : "blank";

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
  const state = markOf(question, answer);
  const { den, text } = MARKS[state];
  return (
    <li id={`cau-${number}`} className="tq-khung p-5 sm:p-6">
      <QuestionHead
        number={number}
        question={question}
        extra={
          <Lamp den={den}>
            {state === "right"
              ? `Đúng, ${num(points)} điểm`
              : state === "part"
                ? `Đúng ${rightStatements(question, answer)} ý, ${num(points * shareOf(question, answer))} trên ${num(points)} điểm`
                : text}
          </Lamp>
        }
      />
      {type === "short" ? (
        <dl className="mt-4 grid gap-2.5 sm:grid-cols-2">
          <div className="tq-dap-an flex-wrap" data-ket={state === "wrong" ? "sai" : undefined}>
            <dt className="text-sm text-muc-nhat">{who} trả lời</dt>
            <dd className="font-medium wrap-anywhere">{answer?.[0]?.trim() || "Bỏ trống"}</dd>
          </div>
          <div className="tq-dap-an flex-wrap" data-ket="dung">
            <dt className="text-sm text-muc-nhat">Đáp án</dt>
            <dd className="font-medium wrap-anywhere">{accepted.join(" hoặc ")}</dd>
          </div>
        </dl>
      ) : type === "statements" ? (
        <ul className="mt-4 grid gap-2.5">
          {options.map((o, i) => {
            const said = saidOf(answer, o.id);
            const picked = said === null ? "bỏ trống" : `chọn ${said ? "Đúng" : "Sai"}`;
            return (
              <li
                key={o.id}
                className="tq-dap-an flex-wrap"
                data-ket={said === o.correct ? "dung" : said === null ? undefined : "sai"}
              >
                <span className="tq-doc min-w-0 flex-1 basis-48 whitespace-pre-line wrap-anywhere">
                  <b>{smallLetter(i)})</b> {o.text}
                </span>
                <span className="text-sm font-medium">
                  Ý này {o.correct ? "đúng" : "sai"}, {who.toLowerCase()} {picked}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className={optionGrid(options)}>
          {options.map((o, i) => {
            const chosen = answer?.includes(o.id) ?? false;
            const picked = chosen ? `${who} chọn` : "";
            const note = !o.correct
              ? picked
              : `Đáp án đúng${picked && `, ${picked.toLowerCase()}`}`;
            return (
              <li
                key={o.id}
                className="tq-dap-an flex-wrap"
                data-ket={o.correct ? "dung" : chosen ? "sai" : undefined}
              >
                <span
                  aria-hidden="true"
                  className="tq-chu-cai"
                  data-nhieu={type === "multiple" || undefined}
                  data-chon={chosen || undefined}
                >
                  {letter(i)}
                </span>
                <span className="tq-doc min-w-0 flex-1 basis-32 whitespace-pre-line wrap-anywhere">
                  {o.text}
                </span>
                {note && <span className="text-sm font-medium">{note}</span>}
              </li>
            );
          })}
        </ul>
      )}
      {explanation && (
        <div className="mt-4 rounded-md bg-nen px-4 py-3">
          <p className="text-sm font-semibold">Vì sao</p>
          <p className="tq-doc whitespace-pre-line wrap-anywhere">{explanation}</p>
        </div>
      )}
    </li>
  );
}
