import {
  MAX_OPTIONS,
  MAX_QUESTIONS,
  STATEMENT_COUNT,
  type QuestionType,
  type SaveQuizBody,
} from "@thayquyt/contracts";
import { Button, Icon, IconButton, SelectField, TextAreaField, TextField } from "@thayquyt/ui";
import { useState } from "react";
import { QUESTION_TYPES } from "../../../lib/class-labels.ts";
import { options as toOptions } from "../../../lib/course-labels.ts";
import { type Errors, Part, removeAt, replaceAt } from "../use-editor.tsx";

export type DraftQuestion = SaveQuizBody["questions"][number];

const newOption = (text = "", correct = false) => ({
  id: crypto.randomUUID().slice(0, 8),
  text,
  correct,
});
const TRUE_FALSE = () => [newOption("Đúng", true), newOption("Sai")];
/** Đủ bốn ý cho câu đúng/sai: thừa thì bỏ bớt, thiếu thì thêm ý trống. */
const fourStatements = (options: DraftQuestion["options"]) => [
  ...options.slice(0, STATEMENT_COUNT),
  ...Array.from({ length: Math.max(0, STATEMENT_COUNT - options.length) }, () => newOption()),
];
const newQuestion = (): DraftQuestion => ({
  id: crypto.randomUUID(),
  type: "single",
  prompt: "",
  code: "",
  options: [newOption("", true), newOption()],
  accepted: [],
  points: 1,
  explanation: "",
});

/** Đổi kiểu câu mà giữ lại phần dùng tiếp được. */
function retype(question: DraftQuestion, type: QuestionType): DraftQuestion {
  if (type === "short") {
    const right = question.options.filter((o) => o.correct && o.text.trim()).map((o) => o.text);
    return { ...question, type, options: [], accepted: right.length > 0 ? right : [""] };
  }
  if (type === "true_false") return { ...question, type, options: TRUE_FALSE(), accepted: [] };
  const kept = question.type === "short" || question.type === "true_false" ? [] : question.options;
  if (type === "statements") {
    return { ...question, type, options: fourStatements(kept), accepted: [] };
  }
  const options = kept.length > 0 ? kept : [newOption("", true), newOption()];
  // Từ câu bốn ý đổi sang có thể chưa ý nào đúng.
  const first = Math.max(
    0,
    options.findIndex((o) => o.correct),
  );
  return {
    ...question,
    type,
    accepted: [],
    options: type === "single" ? options.map((o, i) => ({ ...o, correct: i === first })) : options,
  };
}

/** Soạn câu hỏi, dùng chung cho bộ trắc nghiệm và kỳ thi. Mỗi lúc mở một câu cho gọn. */
export function QuestionsEditor({
  questions,
  errors,
  onChange,
  onOpen,
}: {
  questions: DraftQuestion[];
  errors: Errors;
  onChange: (questions: DraftQuestion[]) => void;
  /** Vừa mở một câu ra sửa. */
  onOpen?: (id: string) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(questions[0]?.id ?? null);
  const total = questions.reduce((sum, q) => sum + (Number(q.points) || 0), 0);
  const show = (id: string | null) => {
    setOpenId(id);
    if (id) onOpen?.(id);
  };
  /** Bấm một kiểu là có ngay câu mới đúng kiểu đó. */
  const add = (type: QuestionType) => {
    const question = retype(newQuestion(), type);
    onChange([...questions, question]);
    show(question.id);
  };
  const move = (from: number, to: number) => {
    const next = [...questions];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  };
  return (
    <Part
      title="Câu hỏi"
      note={questions.length > 0 ? `${questions.length} câu, tổng ${total} điểm.` : undefined}
    >
      {errors.questions && <p className="text-but-do">{errors.questions}</p>}
      <ol className="grid min-w-0 grid-cols-1 gap-3">
        {questions.map((q, i) => {
          const wrong = Object.keys(errors).some((key) => key.startsWith(`questions.${i}.`));
          // Câu có lỗi thì tự mở, để ô cần sửa không bị giấu.
          const open = q.id === openId || wrong;
          return (
            <li key={q.id} className="tq-cau-soan" data-mo={open || undefined}>
              <div className="flex flex-wrap items-center gap-x-2">
                <button
                  type="button"
                  aria-expanded={open}
                  className="flex min-h-14 min-w-0 flex-1 basis-56 cursor-pointer items-center gap-3 py-2 text-left"
                  onClick={() => show(q.id === openId ? null : q.id)}
                >
                  <span className="tq-so-de shrink-0">
                    <span className="sr-only">Câu </span>
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {q.prompt.split("\n")[0] || "Chưa có câu hỏi"}
                    </span>
                    <span className="block text-sm text-muc-nhat">
                      {QUESTION_TYPES[q.type]}, {q.points} điểm
                      {wrong && <span className="text-but-do">, cần sửa</span>}
                    </span>
                  </span>
                </button>
                <span className={`flex shrink-0 ${open ? "" : "max-sm:hidden"}`}>
                  <IconButton
                    icon="up"
                    label={`Đưa câu ${i + 1} lên`}
                    disabled={i === 0}
                    onClick={() => move(i, i - 1)}
                  />
                  <IconButton
                    icon="down"
                    label={`Đưa câu ${i + 1} xuống`}
                    disabled={i === questions.length - 1}
                    onClick={() => move(i, i + 1)}
                  />
                  <IconButton
                    icon="trash"
                    label={`Bỏ câu ${i + 1}`}
                    onClick={() => onChange(removeAt(questions, i))}
                  />
                </span>
              </div>
              {open && (
                <OneQuestion
                  at={`questions.${i}`}
                  question={q}
                  errors={errors}
                  onChange={(next) => onChange(questions.map((o, j) => (j === i ? next : o)))}
                />
              )}
            </li>
          );
        })}
      </ol>
      {questions.length < MAX_QUESTIONS && (
        <div role="group" aria-labelledby="them-cau">
          <p id="them-cau" className="mb-2 font-semibold">
            Thêm câu hỏi
          </p>
          <div className="flex flex-wrap gap-2">
            {toOptions(QUESTION_TYPES).map((o) => (
              <Button
                key={o.value}
                variant="secondary"
                className="gap-1.5"
                onClick={() => add(o.value as QuestionType)}
              >
                <Icon name="plus" />
                {o.label}
              </Button>
            ))}
          </div>
        </div>
      )}
    </Part>
  );
}

function OneQuestion({
  at,
  question,
  errors,
  onChange,
}: {
  /** Đường dẫn của câu trong bản nháp, để khớp tên ô với lỗi của schema. */
  at: string;
  question: DraftQuestion;
  errors: Errors;
  onChange: (question: DraftQuestion) => void;
}) {
  const { type, prompt, code, options, accepted, points, explanation } = question;
  const edit = (change: Partial<DraftQuestion>) => onChange({ ...question, ...change });
  const many = type === "multiple";
  return (
    <div className="grid grid-cols-1 gap-5 border-t border-ke pt-4 pb-5">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_6rem]">
        <SelectField
          name={`${at}.type`}
          label="Kiểu câu"
          value={type}
          onChange={(e) => onChange(retype(question, e.target.value as QuestionType))}
        >
          {toOptions(QUESTION_TYPES).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </SelectField>
        <TextField
          name={`${at}.points`}
          label="Điểm"
          inputMode="numeric"
          value={String(points)}
          onChange={(e) => edit({ points: e.target.value })}
          error={errors[`${at}.points`]}
        />
      </div>
      <TextAreaField
        name={`${at}.prompt`}
        label="Câu hỏi"
        rows={2}
        maxLength={3000}
        className="tq-tu-gian"
        value={prompt}
        onChange={(e) => edit({ prompt: e.target.value })}
        error={errors[`${at}.prompt`]}
      />
      <TextAreaField
        name={`${at}.code`}
        label="Đoạn code đi kèm"
        hint="Có thể bỏ trống."
        rows={2}
        maxLength={4000}
        wrap="off"
        spellCheck={false}
        className="tq-tu-gian font-ma text-[0.9375rem]"
        value={code}
        onChange={(e) => edit({ code: e.target.value })}
        error={errors[`${at}.code`]}
      />
      {type === "short" ? (
        <TextAreaField
          name={`${at}.accepted`}
          label="Các cách viết được tính là đúng"
          hint="Mỗi dòng một cách. Không phân biệt chữ hoa, chữ thường và dấu cách thừa."
          rows={2}
          className="tq-tu-gian"
          value={accepted.join("\n")}
          onChange={(e) => edit({ accepted: e.target.value.split("\n") })}
          error={
            errors[`${at}.accepted`] ??
            Object.entries(errors).find(([key]) => key.startsWith(`${at}.accepted.`))?.[1]
          }
        />
      ) : type === "statements" ? (
        <Statements
          at={at}
          options={options}
          errors={errors}
          onChange={(next) => edit({ options: next })}
        />
      ) : (
        <fieldset className="grid gap-3">
          <legend className="mb-1">
            {many ? "Đáp án, đánh dấu mọi đáp án đúng" : "Đáp án, đánh dấu đáp án đúng"}
          </legend>
          {options.map((o, i) => (
            <div key={o.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
              <label className="grid size-11 cursor-pointer place-items-center has-focus-visible:outline-2 has-focus-visible:outline-muc">
                <span className="sr-only">Đáp án {i + 1} đúng</span>
                <input
                  type={many ? "checkbox" : "radio"}
                  name={`${at}.dung`}
                  className="sr-only"
                  checked={o.correct}
                  onChange={(e) =>
                    edit({
                      options: options.map((p, j) =>
                        j === i
                          ? { ...p, correct: !many || e.target.checked }
                          : { ...p, correct: many && p.correct },
                      ),
                    })
                  }
                />
                <span className="tq-dau" data-nhieu={many || undefined} />
              </label>
              <TextField
                name={`${at}.options.${i}.text`}
                label={`Đáp án ${i + 1}`}
                hideLabel
                placeholder={`Đáp án ${i + 1}`}
                maxLength={500}
                readOnly={type === "true_false"}
                value={o.text}
                onChange={(e) => edit({ options: replaceAt(options, i, { text: e.target.value }) })}
                error={errors[`${at}.options.${i}.text`]}
              />
              {type !== "true_false" && (
                <IconButton
                  icon="trash"
                  label={`Bỏ đáp án ${i + 1}`}
                  disabled={options.length <= 2}
                  onClick={() => edit({ options: removeAt(options, i) })}
                />
              )}
            </div>
          ))}
          {errors[`${at}.options`] && (
            <p className="text-sm text-but-do">{errors[`${at}.options`]}</p>
          )}
          {type !== "true_false" && options.length < MAX_OPTIONS && (
            <Button
              variant="secondary"
              className="justify-self-start"
              onClick={() => edit({ options: [...options, newOption()] })}
            >
              Thêm đáp án
            </Button>
          )}
        </fieldset>
      )}
      <TextAreaField
        name={`${at}.explanation`}
        label={type === "statements" ? "Vì sao từng ý đúng hay sai" : "Vì sao đáp án này đúng"}
        hint="Học sinh đọc được khi đáp án được công bố. Có thể bỏ trống."
        rows={2}
        maxLength={2000}
        className="tq-tu-gian"
        value={explanation}
        onChange={(e) => edit({ explanation: e.target.value })}
        error={errors[`${at}.explanation`]}
      />
    </div>
  );
}

/** Bốn ý a, b, c, d của câu đúng/sai, mỗi ý chọn đúng hay sai. */
function Statements({
  at,
  options,
  errors,
  onChange,
}: {
  at: string;
  options: DraftQuestion["options"];
  errors: Errors;
  onChange: (options: DraftQuestion["options"]) => void;
}) {
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1">Bốn ý, chọn ý đó đúng hay sai</legend>
      {options.map((o, i) => {
        const letter = "abcd"[i];
        return (
          <div
            key={o.id}
            className="grid grid-cols-[1.5rem_minmax(0,1fr)] items-start gap-x-2 gap-y-1 sm:grid-cols-[1.5rem_minmax(0,1fr)_auto]"
          >
            <span aria-hidden="true" className="pt-2.5 font-semibold">
              {letter})
            </span>
            <TextAreaField
              name={`${at}.options.${i}.text`}
              label={`Ý ${letter}`}
              hideLabel
              placeholder={`Ý ${letter}`}
              rows={1}
              maxLength={500}
              className="tq-tu-gian"
              value={o.text}
              onChange={(e) => onChange(replaceAt(options, i, { text: e.target.value }))}
              error={errors[`${at}.options.${i}.text`]}
            />
            <div
              role="radiogroup"
              aria-label={`Ý ${letter} đúng hay sai`}
              className="tq-dung-sai max-sm:col-start-2"
            >
              {[true, false].map((correct) => (
                <label key={String(correct)}>
                  <input
                    type="radio"
                    name={`${at}.y.${i}`}
                    className="sr-only"
                    checked={o.correct === correct}
                    onChange={() => onChange(replaceAt(options, i, { correct }))}
                  />
                  {correct ? "Đúng" : "Sai"}
                </label>
              ))}
            </div>
          </div>
        );
      })}
      {errors[`${at}.options`] && <p className="text-sm text-but-do">{errors[`${at}.options`]}</p>}
      <p className="text-sm text-muc-nhat">
        Tính như đề tốt nghiệp: đúng 1, 2, 3, 4 ý được 10%, 25%, 50%, 100% điểm của câu.
      </p>
    </fieldset>
  );
}
