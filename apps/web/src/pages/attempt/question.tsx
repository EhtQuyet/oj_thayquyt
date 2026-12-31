import {
  isAnswered,
  isCorrect,
  MAX_ANSWER_LENGTH,
  type PublicQuestion,
  type Question,
  type QuestionImages,
  partsRight,
  blankAnswers,
  columnResult,
  type EssayGrade,
  essayOf,
  type FileRef,
  isWaiting,
  matchOf,
  pointsOfAnswer,
  BLANK,
  saidOf,
  say,
  shareOf,
} from "@thayquyt/contracts";
import { CodeLines, TextField } from "@thayquyt/ui";
import { FormulaText } from "../../formula-text.tsx";
import type { ReactNode } from "react";
import { MathField } from "../../math-field.tsx";
import { Plane, pointText } from "../../plane.tsx";
import { ReadAloud } from "../../read-aloud.tsx";
import {
  ColumnInput,
  ColumnSum,
  EssayInput,
  EssayPage,
  FillInput,
  MatchInput,
  OrderInput,
  WithBlanks,
} from "./inputs.tsx";
import { Lamp } from "../../lamp.tsx";
import { num, QUESTION_TYPES } from "../../lib/class-labels.ts";

/** Đáp án ngắn thì xếp hai cột, đỡ phải cuộn. */
const SHORT_CHARS = 42;
/** Lệnh LaTeX dài hơn nhiều so với công thức hiện ra. */
const shownLength = (text: string) => text.replace(/\\[a-z]+|[{}$]/gi, "").length;
const optionGrid = (options: { text: string }[]) =>
  `mt-4 grid gap-2.5 ${options.every((o) => shownLength(o.text) <= SHORT_CHARS && !o.text.includes("\n")) ? "sm:grid-cols-2" : ""}`;
const letter = (index: number) => String.fromCharCode(65 + index);
/** Ý của câu đúng/sai đánh a, b, c, d như đề thi. */
const smallLetter = (index: number) => String.fromCharCode(97 + index);

/** Đề của một câu: số thứ tự, cách trả lời, câu hỏi và đoạn code đi kèm. */
export function QuestionHead({
  number,
  question: { type, prompt, code, image, points },
  images,
  extra,
  note,
  aloud = false,
}: {
  number: number;
  question: Pick<PublicQuestion, "type" | "prompt" | "code" | "image"> & {
    /** Bỏ trống khi câu không tính điểm. */
    points?: number | string;
  };
  images: QuestionImages;
  extra?: ReactNode;
  /** Nối sau kiểu câu và số điểm. */
  note?: string;
  /** Có nút nghe đọc đề, cho em nhỏ. */
  aloud?: boolean;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 sm:gap-x-6">
        <div className="flex min-w-0 flex-1 basis-40 flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="tq-so-de">Câu {number}</h3>
          <p className="text-sm text-muc-nhat">
            {[
              QUESTION_TYPES[type],
              points !== undefined && `${typeof points === "number" ? num(points) : points} điểm`,
              note,
            ]
              .filter(Boolean)
              .join(", ")}
          </p>
        </div>
        {(extra || aloud) && (
          <div className="flex flex-none items-center gap-2">
            {aloud && <ReadAloud text={prompt} />}
            {extra}
          </div>
        )}
      </div>
      {/* Câu điền ô thì chữ và ô trống đứng chung, vẽ ở phần trả lời. */}
      {!(type === "fill" && prompt.includes(BLANK)) && (
        <p className="tq-doc mt-4 font-medium whitespace-pre-line wrap-anywhere">
          <FormulaText>{prompt}</FormulaText>
        </p>
      )}
      {image && <QuestionPicture alt={image.alt} url={images[image.fileId]} />}
      {code.trim() !== "" && (
        <div className="tq-dem tq-khung mt-3">
          <CodeLines code={code.trimEnd()} />
        </div>
      )}
    </>
  );
}

/** Hình của câu hỏi. Mất link thì vẫn còn câu tả, đủ để biết đang thiếu gì. */
function QuestionPicture({ alt, url }: { alt: string; url: string | undefined }) {
  if (!url) return <p className="mt-3 text-muc-nhat">Ảnh chưa hiện được. Trong ảnh: {alt}</p>;
  return (
    <img
      src={url}
      alt={alt}
      className="mt-3 max-h-[26rem] max-w-full rounded-md border border-ke bg-giay"
    />
  );
}

/** Các đáp án để chọn, hoặc ô gõ. Cả dòng đáp án đều bấm được. */
export function AnswerInput({
  question,
  value,
  disabled = false,
  primary = false,
  files = {},
  graded = false,
  onChange,
}: {
  question: PublicQuestion;
  value: string[];
  disabled?: boolean;
  /** Học sinh tiểu học: ít nút hơn. */
  primary?: boolean;
  /** Ảnh đã có trong bài tự luận. */
  files?: Record<string, FileRef>;
  /** Bài có giáo viên chấm. */
  graded?: boolean;
  onChange: (value: string[]) => void;
}) {
  const { id, type, options, graph } = question;
  const common = { question, value, disabled, onChange };
  if (type === "fill") return <FillInput {...common} />;
  if (type === "column") return <ColumnInput {...common} />;
  if (type === "match") return <MatchInput {...common} />;
  if (type === "order") return <OrderInput {...common} />;
  if (type === "essay") return <EssayInput {...common} files={files} graded={graded} />;
  if (type === "graph") {
    return (
      graph && (
        <div className="mt-4">
          <Plane
            graph={graph}
            points={pointsOfAnswer(value)}
            onChange={
              disabled ? undefined : (points) => onChange(points.map(({ x, y }) => `${x};${y}`))
            }
          />
        </div>
      )
    );
  }
  if (type === "short" && question.check === "value") {
    return (
      <div className="mt-4 max-w-xl">
        <MathField
          name={id}
          value={value[0] ?? ""}
          disabled={disabled}
          primary={primary}
          onChange={(text) => onChange([text])}
        />
      </div>
    );
  }
  if (type === "short") {
    return (
      <div className="mt-4 max-w-xl">
        <TextField
          name={id}
          label="Câu trả lời"
          hint="Không phân biệt chữ hoa, chữ thường. Số viết 1,5 hay 1.5 đều được."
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
              Ý {smallLetter(i)}: <FormulaText>{o.text}</FormulaText>
            </legend>
            <span aria-hidden="true" className="tq-doc min-w-0 whitespace-pre-line wrap-anywhere">
              <b>{smallLetter(i)})</b> <FormulaText>{o.text}</FormulaText>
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
          <span className="tq-doc min-w-0 whitespace-pre-line wrap-anywhere">
            <FormulaText>{o.text}</FormulaText>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export type Mark = "right" | "part" | "wrong" | "waiting" | "blank";
export const MARKS = {
  right: { den: "xanh", text: "Đúng" },
  part: { den: "vang", text: "Đúng một phần" },
  wrong: { den: "do", text: "Chưa đúng" },
  waiting: { den: "vang", text: "Chờ thầy cô chấm" },
  blank: { den: undefined, text: "Bỏ trống" },
} as const;
export const MARK_ORDER = ["right", "part", "wrong", "waiting", "blank"] as const satisfies Mark[];
export const markOf = (
  question: Question,
  answer: string[] | undefined,
  grade?: EssayGrade,
): Mark =>
  isWaiting(question, answer, grade)
    ? "waiting"
    : isCorrect(question, answer, grade)
      ? "right"
      : shareOf(question, answer, grade) > 0
        ? "part"
        : isAnswered(answer)
          ? "wrong"
          : "blank";

/** Một câu sau khi công bố: em chọn gì, đáp án nào đúng, vì sao. */
export function JudgedQuestion({
  number,
  question,
  answer,
  images,
  who = "Em",
  note,
  scored = true,
  grade,
  files = {},
  alone = false,
  children,
}: {
  number: number;
  question: Question;
  images: QuestionImages;
  answer: string[] | undefined;
  who?: string;
  note?: string;
  /** false: chỉ nói đúng hay sai, không nói điểm. */
  scored?: boolean;
  /** Điểm giáo viên đã chấm cho câu tự luận. */
  grade?: EssayGrade;
  files?: Record<string, FileRef>;
  /** Tự luyện: câu tự luận không ai chấm, em tự đối chiếu. */
  alone?: boolean;
  /** Đứng cuối thẻ, ví dụ ô chấm của giáo viên. */
  children?: ReactNode;
}) {
  const { type, options, points, explanation } = question;
  const state = markOf(question, answer, grade);
  const { den, text } =
    alone && type === "essay" ? { den: undefined, text: "Em tự đối chiếu" } : MARKS[state];
  const { right } = partsRight(question, answer);
  const earned = `${num(points * shareOf(question, answer, grade))} trên ${num(points)} điểm`;
  return (
    <li id={`cau-${number}`} className="tq-khung p-5 sm:p-6">
      <QuestionHead
        number={number}
        question={scored ? question : { ...question, points: undefined }}
        images={images}
        note={note}
        extra={
          <Lamp den={den}>
            {state === "right"
              ? scored
                ? `Đúng, ${num(points)} điểm`
                : text
              : state === "part"
                ? type === "essay"
                  ? earned
                  : `Đúng ${right} ý${scored ? `, ${earned}` : ""}`
                : text}
          </Lamp>
        }
      />
      {type === "essay" ? (
        <EssayJudged {...{ question, answer, grade, files, who, alone, marking: !!children }} />
      ) : type === "fill" ? (
        <FillJudged {...{ question, answer, who }} />
      ) : type === "match" ? (
        <MatchJudged {...{ question, answer, who }} />
      ) : type === "order" ? (
        <OrderJudged {...{ question, answer, who }} />
      ) : type === "graph" ? (
        <GraphJudged {...{ question, answer, who }} />
      ) : type === "short" || type === "column" ? (
        <Compared {...{ question, answer, who, wrong: state === "wrong" }} />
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
                  <b>{smallLetter(i)})</b> <FormulaText>{o.text}</FormulaText>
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
                  <FormulaText>{o.text}</FormulaText>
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
          <p className="tq-doc whitespace-pre-line wrap-anywhere">
            <FormulaText>{explanation}</FormulaText>
          </p>
        </div>
      )}
      {children}
    </li>
  );
}

interface JudgedProps {
  question: Question;
  answer: string[] | undefined;
  who: string;
}
const EMPTY = "Bỏ trống";

/** Câu trả lời của em đứng cạnh đáp án. */
function Compared({
  question: { type, accepted, column },
  answer,
  who,
  wrong,
}: JudgedProps & { wrong: boolean }) {
  const right =
    type === "column" && column ? (columnResult(column) ?? "") : accepted.join(" hoặc ");
  return (
    <>
      {column && <ColumnSum column={column}>{answer?.[0] || "?"}</ColumnSum>}
      <dl className="mt-4 grid gap-2.5 sm:grid-cols-2">
        <div className="tq-dap-an flex-wrap" data-ket={wrong ? "sai" : undefined}>
          <dt className="text-sm text-muc-nhat">{who} trả lời</dt>
          <dd className="font-medium wrap-anywhere">{answer?.[0]?.trim() || EMPTY}</dd>
        </div>
        <div className="tq-dap-an flex-wrap" data-ket="dung">
          <dt className="text-sm text-muc-nhat">Đáp án</dt>
          <dd className="font-medium wrap-anywhere">
            <FormulaText>{right}</FormulaText>
          </dd>
        </div>
      </dl>
    </>
  );
}

function FillJudged({ question, answer, who }: JudgedProps) {
  const { prompt, accepted } = question;
  const rightAt = (i: number) =>
    partsRight(
      { ...question, accepted: accepted.slice(i, i + 1) },
      answer?.[i] ? [answer[i]] : undefined,
    ).right === 1;
  const wrong = accepted.flatMap((line, i) => (rightAt(i) ? [] : [{ line, i }]));
  return (
    <>
      <WithBlanks
        prompt={prompt}
        blank={(i) => (
          <span className="tq-o-cham" data-ket={rightAt(i) ? "dung" : "sai"}>
            <span className="sr-only">
              Ô {i + 1}, {rightAt(i) ? "đúng" : "chưa đúng"}:{" "}
            </span>
            {answer?.[i]?.trim() || EMPTY.toLowerCase()}
          </span>
        )}
      />
      {wrong.length > 0 && (
        <dl className="mt-3 grid gap-1">
          {wrong.map(({ line, i }) => (
            <div key={i} className="flex flex-wrap gap-x-3">
              <dt className="text-muc-nhat">
                Ô {i + 1}, {who.toLowerCase()} {answer?.[i]?.trim() ? "điền sai" : "bỏ trống"}
              </dt>
              <dd className="font-medium">
                Đáp án: <FormulaText>{blankAnswers(line).join(" hoặc ")}</FormulaText>
              </dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}

function MatchJudged({ question: { options }, answer, who }: JudgedProps) {
  const textOf = (id: string | null) => options.find((o) => o.pair?.id === id)?.pair?.text ?? null;
  return (
    <ul className="mt-4 grid gap-2.5">
      {options.map((o) => {
        const chosen = textOf(matchOf(answer, o.id));
        const right = chosen === o.pair?.text;
        return (
          <li
            key={o.id}
            className="tq-dap-an flex-wrap"
            data-ket={right ? "dung" : chosen === null ? undefined : "sai"}
          >
            <span className="min-w-0 flex-1 basis-48 wrap-anywhere">
              <FormulaText>{o.text}</FormulaText>
              <b className="px-2">nối với</b>
              <FormulaText>{o.pair?.text ?? ""}</FormulaText>
            </span>
            <span className="text-sm font-medium">
              {right ? (
                `${who} nối đúng`
              ) : chosen === null ? (
                `${who} chưa nối`
              ) : (
                <>
                  {who} nối với <FormulaText>{chosen}</FormulaText>
                </>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function OrderJudged({ question, answer, who }: JudgedProps) {
  const { options } = question;
  const mine = (answer ?? []).flatMap((id) => options.find((o) => o.id === id) ?? []);
  const lists = [
    ...(mine.length > 0 && !isCorrect(question, answer)
      ? [{ title: `${who} xếp`, list: mine, own: true }]
      : []),
    { title: "Thứ tự đúng", list: options, own: false },
  ];
  return (
    <div className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2">
      {lists.map(({ title, list, own }) => (
        <div key={title}>
          <p className="mb-2 text-sm font-semibold">{title}</p>
          <ol className="grid gap-2">
            {list.map((o, i) => (
              <li
                key={o.id}
                className="tq-dap-an"
                data-ket={!own ? "dung" : o.text === options[i]?.text ? undefined : "sai"}
              >
                <b>{i + 1}.</b>
                <span className="min-w-0 wrap-anywhere">
                  <FormulaText>{o.text}</FormulaText>
                </span>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}

function GraphJudged({ question, answer, who }: JudgedProps) {
  const { graph } = question;
  if (!graph) return null;
  const points = pointsOfAnswer(answer);
  const right = isCorrect(question, answer);
  return (
    <div className="mt-4 grid gap-3">
      <Plane
        graph={{ ...graph, count: graph.targets.length }}
        points={points}
        right={right ? [] : graph.targets}
      />
      <p>
        {who} đặt: {points.map(pointText).join(", ") || EMPTY.toLowerCase()}.
        {!right && ` Hình đúng màu xanh lá, qua ${graph.targets.map(pointText).join(", ")}.`}
      </p>
    </div>
  );
}

/** Bài tự luận: phần gõ, ảnh chụp, điểm từng ý và lời nhận xét. */
function EssayJudged({
  question: { rubric = [], points },
  answer,
  grade,
  files,
  who,
  alone,
  marking,
}: JudgedProps & {
  /** Ngay dưới có ô chấm từng ý rồi thì không liệt kê thang điểm lần nữa. */
  marking: boolean;
  grade: EssayGrade | undefined;
  files: Record<string, FileRef>;
  alone: boolean;
}) {
  const { text, files: pages } = essayOf(answer);
  return (
    <div className="mt-4 grid gap-4">
      <div>
        <p className="mb-2 text-sm font-semibold">Bài làm của {who.toLowerCase()}</p>
        {!isAnswered(answer) && <p className="text-muc-nhat">{EMPTY}</p>}
        {text.trim() && (
          <p className="tq-doc rounded-md border border-ke px-4 py-3 whitespace-pre-line wrap-anywhere">
            <FormulaText>{text}</FormulaText>
          </p>
        )}
        {pages.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-3">
            {pages.map((page, i) => {
              const file = files[page];
              return (
                <li key={page}>
                  {file ? (
                    <EssayPage file={file} number={i + 1} />
                  ) : (
                    <span className="tq-trang-bai p-3 text-sm">
                      Trang {i + 1} không còn mở được
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {rubric.length > 0 && !marking && (
        <div>
          <p className="mb-2 text-sm font-semibold">Thang điểm</p>
          <dl className="tq-doi-dong">
            {rubric.map((r) => (
              <div key={r.id}>
                <dt>
                  <span className="min-w-0 text-muc wrap-anywhere">
                    <FormulaText>{r.text}</FormulaText>
                  </span>
                </dt>
                <dd className="shrink-0">
                  {grade ? `${num(grade.marks[r.id] ?? 0)} / ${num(r.points)}` : num(r.points)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {alone && (
        <p className="text-sm text-muc-nhat">
          Câu {num(points)} điểm này không tính vào kết quả tự luyện. Em so bài mình với thang điểm
          và lời giải.
        </p>
      )}
      {grade?.comment && (
        <div className="rounded-md bg-chinh-nhat px-4 py-3">
          <p className="text-sm font-semibold">Thầy cô nhận xét</p>
          <p className="tq-doc whitespace-pre-line wrap-anywhere">{grade.comment}</p>
        </div>
      )}
    </div>
  );
}
