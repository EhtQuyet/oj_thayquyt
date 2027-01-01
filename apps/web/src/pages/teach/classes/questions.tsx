import {
  BLANK,
  blanksIn,
  curriculumOf,
  isVaried,
  publicQuestion,
  type PublicQuestion,
  type Question,
  randomFrom,
  tryVariant,
  type FileRef,
  MAX_OPTIONS,
  MAX_QUESTIONS,
  STATEMENT_COUNT,
  type QuestionImages,
  type QuestionLevel,
  type QuestionType,
  type SaveQuizBody,
  type Subject,
} from "@thayquyt/contracts";
import {
  ActionIcon,
  Button,
  Dialog,
  IconButton,
  SelectField,
  TextAreaField,
  TextField,
} from "@thayquyt/ui";
import { FormulaBar } from "../../../formula-bar.tsx";
import { FormulaText } from "../../../formula-text.tsx";
import { ImagePick } from "../../../image-pick.tsx";
import { AnswerInput, QuestionHead } from "../../attempt/question.tsx";
import { Fragment, useState } from "react";
import { DrawForm } from "../bank/draw.tsx";
import { ImportedNote, ImportQuestions } from "./import-questions.tsx";
import { LEVELS, num, QUESTION_TYPES } from "../../../lib/class-labels.ts";
import {
  ColumnFields,
  FillAnswers,
  GraphFields,
  HintFields,
  MatchFields,
  newGraph,
  newKey,
  OrderFields,
  readPoints,
  RubricFields,
  sumPoints,
  ValueCheck,
  VarFields,
} from "./question-parts.tsx";
import { options as toOptions } from "../../../lib/course-labels.ts";
import { type Errors, Part, removeAt, replaceAt } from "../use-editor.tsx";

export type DraftQuestion = SaveQuizBody["questions"][number];

const newOption = (text = "", correct = false) => ({
  id: newKey(),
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

/** Các môn mà đáp số thường là một giá trị, không phải một chữ. */
const byValue = (subject: Subject) =>
  ["math", "physics", "chemistry", "science"].includes(subject) ? ("value" as const) : undefined;
/** Các kiểu chọn đáp án, có đáp án dùng qua lại được. */
const CHOICES: QuestionType[] = ["single", "multiple", "statements"];

/** Đổi kiểu câu mà giữ lại phần dùng tiếp được. */
function retype(question: DraftQuestion, type: QuestionType, subject: Subject): DraftQuestion {
  const base: DraftQuestion = {
    ...question,
    type,
    options: [],
    accepted: [],
    check: undefined,
    column: undefined,
    graph: undefined,
    rubric: undefined,
    ...(type === "graph" && { vars: undefined, rule: undefined }),
  };
  switch (type) {
    case "short": {
      const right = question.options.filter((o) => o.correct && o.text.trim()).map((o) => o.text);
      const kept = CHOICES.includes(question.type) && right.length > 0 ? right : [""];
      return { ...base, accepted: kept, check: byValue(subject) };
    }
    case "fill": {
      const blanks = blanksIn(question.prompt);
      return {
        ...base,
        accepted: Array.from({ length: blanks }, () => ""),
        check: byValue(subject),
      };
    }
    case "column":
      return {
        ...base,
        column: { a: "", op: "+", b: "" },
        prompt: base.prompt || "Đặt tính rồi tính.",
      };
    case "match":
      return {
        ...base,
        options: [1, 2, 3].map(() => ({
          ...newOption("", true),
          pair: { id: newKey(), text: "" },
        })),
      };
    case "order":
      return { ...base, options: [1, 2, 3].map(() => newOption("", true)) };
    case "graph":
      return { ...base, graph: newGraph() };
    case "essay":
      return { ...base, rubric: [{ id: newKey(), text: "", points: question.points }] };
    case "true_false":
      return { ...base, options: TRUE_FALSE() };
    default: {
      const kept = CHOICES.includes(question.type) ? question.options : [];
      if (type === "statements") return { ...base, options: fourStatements(kept) };
      const options = kept.length > 0 ? kept : [newOption("", true), newOption()];
      // Từ câu bốn ý đổi sang có thể chưa ý nào đúng.
      const first = Math.max(
        0,
        options.findIndex((o) => o.correct),
      );
      return {
        ...base,
        options:
          type === "single" ? options.map((o, i) => ({ ...o, correct: i === first })) : options,
      };
    }
  }
}

/** Hai nhóm nút thêm câu. Đặt tính và đồ thị chỉ có ở môn dùng tới. */
const TYPE_GROUPS: { title: string; types: QuestionType[] }[] = [
  {
    title: "Câu thường gặp",
    types: ["single", "multiple", "true_false", "statements", "short", "essay"],
  },
  { title: "Câu thao tác", types: ["fill", "match", "order", "column", "graph"] },
];
const typesFor = (subject: Subject, types: QuestionType[]) =>
  types.filter(
    (t) =>
      (t !== "column" || subject === "math") &&
      (t !== "graph" || ["math", "physics", "science"].includes(subject)),
  );

/** Thêm xong thì đưa tới đúng chỗ các câu mới bắt đầu. */
const intoView = (row: HTMLLIElement | null) => row?.scrollIntoView({ block: "start" });

/** Soạn câu hỏi, dùng chung cho bộ trắc nghiệm và kỳ thi. Mỗi lúc mở một câu cho gọn. */
export function QuestionsEditor({
  questions,
  errors,
  subject,
  grade = null,
  images,
  inlinePreview = false,
  onChange,
  onImage,
  onOpen,
}: {
  questions: DraftQuestion[];
  subject: Subject;
  /** Lớp chọn sẵn khi bốc câu từ ngân hàng. */
  grade?: number | null;
  images: QuestionImages;
  /** Trang không có cột xem thử thì hiện ngay dưới câu đang soạn. */
  inlinePreview?: boolean;
  /** Tải ảnh xong. Nối vào bản mới nhất vì thầy cô có thể đã gõ tiếp trong lúc chờ. */
  onImage: (questionId: string, file: FileRef, alt?: string) => void;
  errors: Errors;
  onChange: (questions: DraftQuestion[]) => void;
  /** Vừa mở một câu ra sửa. */
  onOpen?: (id: string) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(questions[0]?.id ?? null);
  const [imported, setImported] = useState<{ ids: string[]; lostImages: number } | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [short, setShort] = useState<string | null>(null);
  const total = sumPoints(questions);
  const topics = [
    ...new Set([
      ...questions.flatMap((q) => q.topic?.trim() || []),
      ...curriculumOf(subject, grade).map((t) => t.name),
    ]),
  ];
  const show = (id: string | null) => {
    setOpenId(id);
    if (id) onOpen?.(id);
  };
  /** Bấm một kiểu là có ngay câu mới đúng kiểu đó. */
  const add = (type: QuestionType) => {
    const question = retype(newQuestion(), type, subject);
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
      note={questions.length > 0 ? `${questions.length} câu, tổng ${num(total)} điểm.` : undefined}
    >
      {errors.questions && <p className="text-but-do">{errors.questions}</p>}
      <ol className="grid min-w-0 grid-cols-1 gap-3">
        {questions.map((q, i) => {
          const wrong = Object.keys(errors).some((key) => key.startsWith(`questions.${i}.`));
          // Câu có lỗi thì tự mở, để ô cần sửa không bị giấu.
          const open = q.id === openId || wrong;
          return (
            <Fragment key={q.id}>
              {q.id === imported?.ids.find((id) => questions.some((o) => o.id === id)) && (
                <li ref={intoView} className="scroll-mt-40">
                  <ImportedNote
                    {...imported}
                    onUndo={() => {
                      onChange(questions.filter((o) => !imported.ids.includes(o.id)));
                      setImported(null);
                    }}
                    onClose={() => setImported(null)}
                  />
                </li>
              )}
              <li className="tq-cau-soan" data-mo={open || undefined}>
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
                        <FormulaText>{q.prompt.split("\n")[0] || "Chưa có câu hỏi"}</FormulaText>
                      </span>
                      <span className="block text-sm text-muc-nhat">
                        {QUESTION_TYPES[q.type]}, {num(readPoints(q.points))} điểm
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
                  <FormulaBar subject={subject}>
                    <OneQuestion
                      at={`questions.${i}`}
                      question={q}
                      topics={topics}
                      subject={subject}
                      coding={subject === "informatics"}
                      onImage={(file) => onImage(q.id, file)}
                      errors={errors}
                      onChange={(next) => onChange(questions.map((o, j) => (j === i ? next : o)))}
                    />
                    {inlinePreview && (
                      <div className="mb-5 border-t border-ke pt-4">
                        <p className="mb-3 text-sm text-muc-nhat">Học sinh thấy</p>
                        <QuestionPreview number={i + 1} question={q} images={images} />
                      </div>
                    )}
                  </FormulaBar>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
      {questions.length < MAX_QUESTIONS && (
        <div role="group" aria-labelledby="them-cau">
          <p id="them-cau" className="mb-2 font-semibold">
            Thêm câu hỏi
          </p>
          {TYPE_GROUPS.map(({ title, types }) => (
            <div key={title} className="mb-3">
              <p className="mb-1.5 text-sm text-muc-nhat">{title}</p>
              <div className="flex flex-wrap gap-2">
                {typesFor(subject, types).map((type) => (
                  <Button
                    key={type}
                    variant="secondary"
                    className="gap-1.5"
                    onClick={() => add(type)}
                  >
                    <ActionIcon name="plus" />
                    {QUESTION_TYPES[type]}
                  </Button>
                ))}
              </div>
            </div>
          ))}
          <p className="mb-1.5 text-sm text-muc-nhat">Lấy câu có sẵn</p>
          <div className="flex flex-wrap gap-2">
            <ImportQuestions
              room={MAX_QUESTIONS - questions.length}
              onAdd={(more) => {
                onChange([...questions, ...more]);
                show(null);
                if (more[0]) onOpen?.(more[0].id);
              }}
              onImage={onImage}
              onDone={setImported}
            />
            <Button
              variant="secondary"
              className="gap-1.5"
              aria-haspopup="dialog"
              onClick={() => setDrawing(true)}
            >
              <ActionIcon name="notebook" />
              Bốc từ ngân hàng
            </Button>
          </div>
        </div>
      )}
      {short && <p role="status">Ngân hàng còn thiếu: {short}.</p>}
      {drawing && (
        <Dialog title="Bốc từ ngân hàng câu hỏi" wide onClose={() => setDrawing(false)}>
          <DrawForm
            subject={subject}
            grade={grade}
            taken={questions.map((q) => q.id)}
            onDrawn={({ items, images: links }, missing) => {
              const more = items.map((i) => i.question);
              onChange([...questions, ...more]);
              for (const { id, image } of more) {
                const url = image && links[image.fileId];
                if (url) onImage(id, { id: image.fileId, url, name: "", size: 0 }, image.alt);
              }
              show(null);
              if (more[0]) onOpen?.(more[0].id);
              setShort(missing);
              setDrawing(false);
            }}
          />
        </Dialog>
      )}
    </Part>
  );
}

/** Các ô của đúng một câu, cho chỗ sửa nhanh ngoài trang soạn. `at` là "cau". */
export function QuestionFields({
  question,
  subject,
  grade,
  errors,
  onChange,
  onImage,
}: {
  question: DraftQuestion;
  subject: Subject;
  grade: number | null;
  errors: Errors;
  onChange: (question: DraftQuestion) => void;
  onImage: (file: FileRef) => void;
}) {
  return (
    <FormulaBar subject={subject}>
      <OneQuestion
        at="cau"
        question={question}
        topics={curriculumOf(subject, grade).map((t) => t.name)}
        subject={subject}
        coding={subject === "informatics"}
        errors={errors}
        onChange={onChange}
        onImage={onImage}
      />
    </FormulaBar>
  );
}

function OneQuestion({
  at,
  question,
  topics,
  subject,
  coding,
  errors,
  onChange,
  onImage,
}: {
  /** Đường dẫn của câu trong bản nháp, để khớp tên ô với lỗi của schema. */
  at: string;
  question: DraftQuestion;
  /** Các chủ đề đã dùng trong bộ này, để gõ vài chữ là chọn được. */
  topics: string[];
  subject: Subject;
  /** Môn Tin học: có ô đoạn code đi kèm. */
  coding: boolean;
  errors: Errors;
  onChange: (question: DraftQuestion) => void;
  onImage: (file: FileRef) => void;
}) {
  const { type, prompt, code, image, options, accepted, points, explanation } = question;
  const edit = (change: Partial<DraftQuestion>) => onChange({ ...question, ...change });
  const many = type === "multiple";
  const part = { at, question, errors, edit };
  const shown = [...new Set([type, ...TYPE_GROUPS.flatMap((g) => typesFor(subject, g.types))])];
  return (
    <div className="grid grid-cols-1 gap-5 border-t border-ke pt-4 pb-5">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_6rem]">
        <SelectField
          name={`${at}.type`}
          label="Kiểu câu"
          value={type}
          onChange={(e) => onChange(retype(question, e.target.value as QuestionType, subject))}
        >
          {shown.map((t) => (
            <option key={t} value={t}>
              {QUESTION_TYPES[t]}
            </option>
          ))}
        </SelectField>
        <TextField
          name={`${at}.points`}
          label="Điểm"
          inputMode="decimal"
          data-cong-thuc="khong"
          // Câu tự luận: điểm cộng từ các ý chấm bên dưới.
          readOnly={type === "essay"}
          value={String(points).replace(".", ",")}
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
        hint={type === "fill" ? `Gõ ${BLANK} vào chỗ học sinh cần điền.` : undefined}
        onChange={(e) =>
          edit({
            prompt: e.target.value,
            // Thêm bớt ô trống thì số dòng đáp án đi theo.
            ...(type === "fill" && {
              accepted: Array.from(
                { length: Math.min(MAX_OPTIONS, blanksIn(e.target.value)) },
                (_, i) => accepted[i] ?? "",
              ),
            }),
          })
        }
        error={errors[`${at}.prompt`]}
      />
      <div className="grid gap-3">
        <ImagePick
          purpose="lesson_image"
          label={image ? "Đổi ảnh" : "Thêm ảnh"}
          onPicked={onImage}
          onRemove={image && (() => edit({ image: undefined }))}
        />
        {image && (
          <TextField
            name={`${at}.image.alt`}
            label="Trong ảnh có gì"
            hint="Trình đọc màn hình đọc câu này cho em không nhìn thấy ảnh. Đừng ghi đáp án vào đây."
            maxLength={300}
            data-cong-thuc="khong"
            value={image.alt}
            onChange={(e) => edit({ image: { ...image, alt: e.target.value } })}
            error={errors[`${at}.image.alt`]}
          />
        )}
      </div>
      {(coding || code !== "") && (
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
      )}
      {type === "fill" ? (
        <FillAnswers {...part} />
      ) : type === "column" ? (
        <ColumnFields {...part} />
      ) : type === "match" ? (
        <MatchFields {...part} />
      ) : type === "order" ? (
        <OrderFields {...part} />
      ) : type === "graph" ? (
        <GraphFields key={question.id} {...part} />
      ) : type === "essay" ? (
        <RubricFields {...part} />
      ) : type === "short" ? (
        <TextAreaField
          name={`${at}.accepted`}
          label="Các cách viết được tính là đúng"
          hint="Mỗi dòng một cách. Không phân biệt chữ hoa, chữ thường và dấu cách thừa. Số ghi 1,5 thì 1.5 cũng được tính."
          data-cong-thuc="khong"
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
              icon="plus"
              variant="secondary"
              className="justify-self-start"
              onClick={() => edit({ options: [...options, newOption()] })}
            >
              Thêm đáp án
            </Button>
          )}
        </fieldset>
      )}
      {(type === "short" || type === "fill") && byValue(subject) && (
        <ValueCheck question={question} edit={edit} />
      )}
      <TextAreaField
        name={`${at}.explanation`}
        label={
          type === "statements"
            ? "Vì sao từng ý đúng hay sai"
            : type === "essay"
              ? "Lời giải mẫu"
              : "Vì sao đáp án này đúng"
        }
        hint="Học sinh đọc được khi đáp án được công bố. Có thể bỏ trống."
        rows={2}
        maxLength={4000}
        className="tq-tu-gian"
        value={explanation}
        onChange={(e) => edit({ explanation: e.target.value })}
        error={errors[`${at}.explanation`]}
      />
      <details
        className="tq-ct-thanh"
        open={(question.hints?.length ?? 0) > 0 || isVaried(question as Question) || undefined}
      >
        <summary>
          <ActionIcon name="plus" />
          {type === "graph" || !byValue(subject) ? "Gợi ý từng bước" : "Gợi ý từng bước, đổi số"}
        </summary>
        <div className="grid gap-6 pt-3">
          <HintFields {...part} />
          {type !== "graph" && byValue(subject) && <VarFields {...part} />}
        </div>
      </details>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <TextField
          name={`${at}.topic`}
          label="Chủ đề"
          hint="Để tìm lại và bốc đề trong ngân hàng câu hỏi. Học sinh không thấy."
          maxLength={60}
          autoComplete="off"
          data-cong-thuc="khong"
          list={`${at}.chu-de`}
          value={question.topic ?? ""}
          onChange={(e) => edit({ topic: e.target.value })}
          error={errors[`${at}.topic`]}
        />
        <datalist id={`${at}.chu-de`}>
          {topics.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
        <LevelField
          name={`${at}.level`}
          value={question.level ?? null}
          onChange={(level) => edit({ level })}
        />
      </div>
    </div>
  );
}

/** Mức độ của một câu, dùng chung cho màn soạn và ngân hàng. */
export function LevelField({
  name,
  value,
  onChange,
}: {
  name: string;
  value: QuestionLevel | null;
  onChange: (level: QuestionLevel | null) => void;
}) {
  return (
    <SelectField
      name={name}
      label="Mức độ"
      value={value ?? ""}
      onChange={(e) => onChange((e.target.value || null) as QuestionLevel | null)}
    >
      <option value="">Chưa chọn</option>
      {toOptions(LEVELS).map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </SelectField>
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

/** Bản học sinh thấy của một câu đang soạn dở. Còn thiếu chỗ nào thì chỗ đó ghi rõ. */
function shownAs(q: DraftQuestion, seed: number): PublicQuestion {
  const draft = {
    ...q,
    prompt: q.prompt || "Chưa có câu hỏi",
    points: readPoints(q.points),
    options: q.options.map((o) => ({
      ...o,
      text: o.text || (q.type === "match" || q.type === "order" ? "Chưa có chữ" : "Chưa có đáp án"),
      ...(o.pair && { pair: { ...o.pair, text: o.pair.text || "Chưa có chữ" } }),
    })),
  } as Question;
  const made = tryVariant(draft, randomFrom(`${q.id}:${seed}`));
  try {
    return publicQuestion(made.ok ? made.question : draft);
  } catch {
    // Phép đặt tính hay hình đồ thị còn đang gõ dở số.
    return publicQuestion({ ...draft, column: undefined, graph: undefined, image: undefined });
  }
}

/** Một câu đúng như lúc học sinh làm bài: không có đáp án đúng và lời giải. */
export function QuestionPreview({
  number,
  question: q,
  images,
}: {
  number: number;
  question: DraftQuestion;
  images: QuestionImages;
}) {
  const [seed, setSeed] = useState(0);
  const shown = shownAs(q, seed);
  return (
    <>
      <QuestionHead number={number} question={shown} images={images} />
      <AnswerInput
        disabled
        graded
        question={{ ...shown, id: `xem-${q.id}` }}
        value={[]}
        onChange={() => undefined}
      />
      {isVaried(q as Question) && (
        <Button variant="secondary" className="mt-4" onClick={() => setSeed(seed + 1)}>
          Xem bộ số khác
        </Button>
      )}
    </>
  );
}

/** Ảnh vừa tải lên trong lúc soạn, cộng với ảnh đã lưu. Dùng kèm bản nháp của `useEditor`. */
export function useQuestionImages(
  saved: QuestionImages,
  update: (change: (now: { questions: DraftQuestion[] }) => { questions: DraftQuestion[] }) => void,
) {
  const [added, setAdded] = useState<QuestionImages>({});
  return {
    images: { ...saved, ...added },
    onImage(questionId: string, { id: fileId, url }: FileRef, alt = "") {
      setAdded((all) => ({ ...all, [fileId]: url }));
      update(({ questions }) => ({
        questions: questions.map((q) =>
          q.id === questionId ? { ...q, image: { fileId, alt: q.image?.alt ?? alt } } : q,
        ),
      }));
    },
  };
}
