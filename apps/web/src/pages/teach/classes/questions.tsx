import {
  MAX_OPTIONS,
  MAX_QUESTIONS,
  type QuestionType,
  type SaveQuizBody,
} from "@thayquyt/contracts";
import { Button, IconButton, SelectField, TextAreaField, TextField } from "@thayquyt/ui";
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
  const options = kept.length > 0 ? kept : [newOption("", true), newOption()];
  const first = options.findIndex((o) => o.correct);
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
}: {
  questions: DraftQuestion[];
  errors: Errors;
  onChange: (questions: DraftQuestion[]) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(questions[0]?.id ?? null);
  const total = questions.reduce((sum, q) => sum + (Number(q.points) || 0), 0);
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
      <ol className={questions.length > 0 ? "border-t-3 border-ke" : ""}>
        {questions.map((q, i) => {
          const wrong = Object.keys(errors).some((key) => key.startsWith(`questions.${i}.`));
          // Câu có lỗi thì tự mở, để ô cần sửa không bị giấu.
          const open = q.id === openId || wrong;
          return (
            <li key={q.id} className="border-b-3 border-ke py-2">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  aria-expanded={open}
                  className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center text-left text-xl"
                  onClick={() => setOpenId(q.id === openId ? null : q.id)}
                >
                  <span className="min-w-0 truncate">
                    Câu {i + 1}
                    {!open && `. ${q.prompt.split("\n")[0] || "Chưa có câu hỏi"}`}
                    {wrong && <span className="text-but-do"> (cần sửa)</span>}
                  </span>
                </button>
                <span className="flex shrink-0">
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
        <Button
          variant="secondary"
          className="justify-self-start"
          onClick={() => {
            const question = newQuestion();
            onChange([...questions, question]);
            setOpenId(question.id);
          }}
        >
          Thêm câu hỏi
        </Button>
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
    <div className="grid grid-cols-1 gap-5 pt-2 pb-5">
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
      ) : (
        <fieldset className="grid gap-3">
          <legend className="mb-1">
            {many ? "Đáp án, đánh dấu mọi đáp án đúng" : "Đáp án, đánh dấu đáp án đúng"}
          </legend>
          {options.map((o, i) => (
            <div key={o.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
              <label className="grid size-11 cursor-pointer place-items-center has-focus-visible:outline-3 has-focus-visible:outline-muc has-focus-visible:outline-dashed">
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
        label="Vì sao đáp án này đúng"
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
