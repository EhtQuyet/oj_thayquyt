import {
  blanksIn,
  columnResult,
  type Graph,
  type GraphTask,
  MAX_HINTS,
  MAX_OPTIONS,
  MAX_RUBRIC,
  MAX_VARS,
  type Point,
  totalPoints,
} from "@thayquyt/contracts";
import { Button, IconButton, SelectField, TextAreaField, TextField } from "@thayquyt/ui";
import { useState } from "react";
import { num } from "../../../lib/class-labels.ts";
import { options as toOptions } from "../../../lib/course-labels.ts";
import { curveOf, GRAPH_TASKS, Plane, pointText } from "../../../plane.tsx";
import { type Errors, removeAt, replaceAt } from "../use-editor.tsx";
import type { DraftQuestion } from "./questions.tsx";

export const newKey = () => crypto.randomUUID().slice(0, 8);
export const readPoints = (value: unknown) => Number(String(value).trim().replace(",", ".")) || 0;
/** Cộng điểm đang gõ dở; ô nào chưa là số thì tính 0. */
export const sumPoints = (list: { points: unknown }[]) =>
  totalPoints(list.map((q) => ({ points: readPoints(q.points) })));

interface PartProps {
  at: string;
  question: DraftQuestion;
  errors: Errors;
  edit: (change: Partial<DraftQuestion>) => void;
}
const errorIn = (errors: Errors, path: string) =>
  errors[path] ?? Object.entries(errors).find(([key]) => key.startsWith(`${path}.`))?.[1];
const Wrong = ({ text }: { text: string | undefined }) =>
  text ? <p className="text-sm text-but-do">{text}</p> : null;

/** Ô gõ một số thực. Đang gõ dở "-" hay "1," thì vẫn giữ nguyên chữ trong ô. */
function NumberField({
  name,
  label,
  value,
  error,
  onChange,
}: {
  name: string;
  label: string;
  value: number;
  error?: string;
  onChange: (value: number) => void;
}) {
  const [text, setText] = useState(() =>
    Number.isFinite(value) ? String(value).replace(".", ",") : "",
  );
  return (
    <TextField
      name={name}
      label={label}
      data-cong-thuc="khong"
      autoComplete="off"
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const typed = e.target.value.trim().replace(",", ".").replace("−", "-");
        onChange(typed === "" ? Number.NaN : Number(typed));
      }}
      error={error}
    />
  );
}

/** Mỗi ô trống một dòng đáp án, tự khớp với số ô trong câu. */
export function FillAnswers({ at, question: { prompt, accepted }, errors, edit }: PartProps) {
  const count = Math.min(MAX_OPTIONS, blanksIn(prompt));
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1">Đáp án từng ô</legend>
      {count === 0 && (
        <p className="text-muc-nhat">
          Gõ [?] vào phần câu hỏi, ở chỗ học sinh cần điền. Mỗi [?] là một ô.
        </p>
      )}
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="max-w-xl">
          <TextField
            name={`${at}.accepted.${i}`}
            label={`Ô ${i + 1}`}
            data-cong-thuc="khong"
            maxLength={200}
            value={accepted[i] ?? ""}
            onChange={(e) =>
              edit({ accepted: accepted.map((a, j) => (j === i ? e.target.value : a)) })
            }
            error={errors[`${at}.accepted.${i}`]}
          />
        </div>
      ))}
      <Wrong text={errors[`${at}.accepted`]} />
      {count > 0 && (
        <p className="text-sm text-muc-nhat">
          Một ô nhận vài cách viết thì ngăn bằng dấu gạch đứng: chẵn | số chẵn. Mỗi ô đúng được một
          phần điểm.
        </p>
      )}
    </fieldset>
  );
}

const OPS = { "+": "Cộng", "-": "Trừ", "×": "Nhân" } as const;
export function ColumnFields({ at, question, errors, edit }: PartProps) {
  const column = question.column ?? { a: "", op: "+" as const, b: "" };
  const change = (part: Partial<typeof column>) => edit({ column: { ...column, ...part } });
  const result = columnResult(column);
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1">Phép tính</legend>
      <div className="grid max-w-xl grid-cols-[minmax(0,1fr)_7rem_minmax(0,1fr)] items-end gap-3">
        <TextField
          name={`${at}.column.a`}
          label="Số trên"
          data-cong-thuc="khong"
          value={column.a}
          onChange={(e) => change({ a: e.target.value })}
        />
        <SelectField
          name={`${at}.column.op`}
          label="Phép"
          value={column.op}
          onChange={(e) => change({ op: e.target.value as keyof typeof OPS })}
        >
          {toOptions(OPS).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </SelectField>
        <TextField
          name={`${at}.column.b`}
          label="Số dưới"
          data-cong-thuc="khong"
          value={column.b}
          onChange={(e) => change({ b: e.target.value })}
        />
      </div>
      <Wrong text={errorIn(errors, `${at}.column`)} />
      {result !== null && <p>Kết quả máy tính: {result}</p>}
    </fieldset>
  );
}

export function MatchFields({ at, question: { options }, errors, edit }: PartProps) {
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1">Các cặp đúng</legend>
      <p className="text-sm text-muc-nhat">
        Gõ mỗi cặp trên một dòng. Lúc làm bài cột bên phải được xáo thứ tự.
      </p>
      {options.map((o, i) => (
        <div
          key={o.id}
          className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-start gap-3"
        >
          <TextField
            name={`${at}.options.${i}.text`}
            label={`Cặp ${i + 1}, bên trái`}
            hideLabel
            placeholder={`Ý ${i + 1}`}
            maxLength={500}
            value={o.text}
            onChange={(e) => edit({ options: replaceAt(options, i, { text: e.target.value }) })}
            error={errors[`${at}.options.${i}.text`]}
          />
          <TextField
            name={`${at}.options.${i}.pair.text`}
            label={`Cặp ${i + 1}, bên phải`}
            hideLabel
            placeholder={`Đi với ý ${i + 1}`}
            maxLength={300}
            value={o.pair?.text ?? ""}
            onChange={(e) =>
              edit({
                options: replaceAt(options, i, {
                  pair: { id: o.pair?.id ?? newKey(), text: e.target.value },
                }),
              })
            }
            error={errors[`${at}.options.${i}.pair.text`]}
          />
          <IconButton
            icon="trash"
            label={`Bỏ cặp ${i + 1}`}
            disabled={options.length <= 2}
            onClick={() => edit({ options: removeAt(options, i) })}
          />
        </div>
      ))}
      <Wrong text={errors[`${at}.options`]} />
      {options.length < MAX_OPTIONS && (
        <Button
          icon="plus"
          variant="secondary"
          className="justify-self-start"
          onClick={() =>
            edit({
              options: [
                ...options,
                { id: newKey(), text: "", correct: true, pair: { id: newKey(), text: "" } },
              ],
            })
          }
        >
          Thêm cặp
        </Button>
      )}
    </fieldset>
  );
}

export function OrderFields({ at, question: { options }, errors, edit }: PartProps) {
  const move = (from: number, to: number) => {
    const next = [...options];
    next.splice(to, 0, ...next.splice(from, 1));
    edit({ options: next });
  };
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1">Các thẻ, xếp sẵn theo thứ tự đúng</legend>
      {options.map((o, i) => (
        <div key={o.id} className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-start gap-2">
          <span aria-hidden="true" className="pt-2.5 font-semibold">
            {i + 1}.
          </span>
          <TextField
            name={`${at}.options.${i}.text`}
            label={`Thẻ ${i + 1}`}
            hideLabel
            placeholder={`Thẻ ${i + 1}`}
            maxLength={500}
            value={o.text}
            onChange={(e) => edit({ options: replaceAt(options, i, { text: e.target.value }) })}
            error={errors[`${at}.options.${i}.text`]}
          />
          <span className="flex">
            <IconButton
              icon="up"
              label={`Đưa thẻ ${i + 1} lên`}
              disabled={i === 0}
              onClick={() => move(i, i - 1)}
            />
            <IconButton
              icon="trash"
              label={`Bỏ thẻ ${i + 1}`}
              disabled={options.length <= 2}
              onClick={() => edit({ options: removeAt(options, i) })}
            />
          </span>
        </div>
      ))}
      <Wrong text={errors[`${at}.options`]} />
      {options.length < MAX_OPTIONS && (
        <Button
          icon="plus"
          variant="secondary"
          className="justify-self-start"
          onClick={() => edit({ options: [...options, { id: newKey(), text: "", correct: true }] })}
        >
          Thêm thẻ
        </Button>
      )}
    </fieldset>
  );
}

export const newGraph = (): Graph => ({
  x: [-5, 5],
  y: [-5, 5],
  step: 1,
  task: "points",
  curves: [],
  marks: [],
  targets: [],
});
const FIXED: Partial<Record<GraphTask, number>> = { line: 2, parabola: 2 };
const readMarks = (text: string): Graph["marks"] =>
  text.split("\n").flatMap((line) => {
    const found = /^\s*(\S{1,4})\s*\(\s*([^;]+);\s*([^)]+)\)?\s*$/.exec(line);
    const [x, y] = [found?.[2], found?.[3]].map((v) =>
      Number(v?.trim().replace(",", ".").replace("−", "-")),
    );
    return found && Number.isFinite(x) && Number.isFinite(y)
      ? [{ label: found[1] ?? "", x: x ?? 0, y: y ?? 0 }]
      : [];
  });

export function GraphFields({ at, question, errors, edit }: PartProps) {
  const graph = (question.graph ?? newGraph()) as Graph;
  const { x, y, step, task, curves, marks, targets } = graph;
  const [count, setCount] = useState(Math.max(task === "polygon" ? 3 : 1, targets.length));
  const [marksText, setMarksText] = useState(() =>
    marks.map((m) => `${m.label}${pointText(m).replaceAll("−", "-")}`).join("\n"),
  );
  const change = (part: Partial<Graph>) => edit({ graph: { ...graph, ...part } });
  const need = FIXED[task] ?? count;
  const range = ([from, to]: [number, number]) =>
    Number.isInteger(from) && Number.isInteger(to) && to - from >= 2 && to - from <= 40;
  const badCurve = curves.find((c) => c.trim() && !curveOf(c));
  return (
    <fieldset className="grid gap-4">
      <legend className="mb-1">Mặt phẳng toạ độ</legend>
      <div className="grid gap-3 sm:grid-cols-3">
        <SelectField
          name={`${at}.graph.task`}
          label="Học sinh làm gì"
          value={task}
          onChange={(e) => {
            const next = e.target.value as GraphTask;
            if (next === "polygon") setCount(Math.max(3, count));
            change({ task: next, targets: [] });
          }}
        >
          {toOptions(GRAPH_TASKS).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </SelectField>
        {FIXED[task] === undefined && (
          <SelectField
            name={`${at}.graph.count`}
            label={task === "polygon" ? "Số đỉnh" : "Số điểm"}
            value={count}
            onChange={(e) => {
              const next = Number(e.target.value);
              setCount(next);
              change({ targets: targets.slice(0, next) });
            }}
          >
            {Array.from({ length: MAX_OPTIONS }, (_, i) => i + 1)
              .filter((n) => task === "points" || n >= 3)
              .map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
          </SelectField>
        )}
        <SelectField
          name={`${at}.graph.step`}
          label="Điểm bám theo"
          value={step}
          onChange={(e) => change({ step: Number(e.target.value) === 0.5 ? 0.5 : 1, targets: [] })}
        >
          <option value={1}>Từng ô</option>
          <option value={0.5}>Nửa ô</option>
        </SelectField>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(
          [
            ["x", 0, "x từ"],
            ["x", 1, "x tới"],
            ["y", 0, "y từ"],
            ["y", 1, "y tới"],
          ] as const
        ).map(([axis, end, label]) => (
          <NumberField
            key={label}
            name={`${at}.graph.${axis}.${end}`}
            label={label}
            value={graph[axis][end]}
            onChange={(value) => {
              const next: [number, number] = [...graph[axis]];
              next[end] = value;
              change({ [axis]: next });
            }}
          />
        ))}
      </div>
      <Wrong text={errorIn(errors, `${at}.graph.x`) ?? errorIn(errors, `${at}.graph.y`)} />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextAreaField
          name={`${at}.graph.curves`}
          label="Đồ thị vẽ sẵn"
          hint="Mỗi dòng một công thức theo x, ví dụ x^2 - 2. Bỏ trống được."
          data-cong-thuc="khong"
          rows={2}
          value={curves.join("\n")}
          onChange={(e) => change({ curves: e.target.value ? e.target.value.split("\n") : [] })}
          error={
            badCurve
              ? `Chưa đọc được công thức: ${badCurve}`
              : errorIn(errors, `${at}.graph.curves`)
          }
        />
        <TextAreaField
          name={`${at}.graph.marks`}
          label="Điểm vẽ sẵn"
          hint="Mỗi dòng một điểm, ví dụ A(1; 2). Bỏ trống được."
          data-cong-thuc="khong"
          rows={2}
          value={marksText}
          onChange={(e) => {
            setMarksText(e.target.value);
            change({ marks: readMarks(e.target.value) });
          }}
          error={errorIn(errors, `${at}.graph.marks`)}
        />
      </div>
      {range(x) && range(y) && (
        <div>
          <p className="mb-2 font-semibold">Đặt đáp án đúng lên hình</p>
          <Plane
            graph={{ ...graph, count: need }}
            points={targets}
            onChange={(next: Point[]) => change({ targets: next })}
          />
        </div>
      )}
      <Wrong text={errors[`${at}.graph`] ?? errorIn(errors, `${at}.graph.targets`)} />
    </fieldset>
  );
}

/** Thang chấm tự luận. Điểm của câu luôn bằng tổng các ý. */
export function RubricFields({ at, question, errors, edit }: PartProps) {
  const rubric = question.rubric ?? [];
  const change = (next: typeof rubric) => edit({ rubric: next, points: sumPoints(next) });
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1">Thang chấm, từng ý một</legend>
      {rubric.map((r, i) => (
        <div
          key={r.id}
          className="grid grid-cols-[minmax(0,1fr)_5rem_auto] items-start gap-3 sm:grid-cols-[minmax(0,1fr)_6rem_auto]"
        >
          <TextAreaField
            name={`${at}.rubric.${i}.text`}
            label={`Ý ${i + 1}`}
            hideLabel
            placeholder={i === 0 ? "Ví dụ: Đặt ẩn và điều kiện đúng" : `Ý ${i + 1}`}
            rows={1}
            maxLength={500}
            className="tq-tu-gian"
            value={r.text}
            onChange={(e) => change(replaceAt(rubric, i, { text: e.target.value }))}
            error={errors[`${at}.rubric.${i}.text`]}
          />
          <TextField
            name={`${at}.rubric.${i}.points`}
            label={`Điểm ý ${i + 1}`}
            hideLabel
            placeholder="Điểm"
            inputMode="decimal"
            data-cong-thuc="khong"
            value={String(r.points).replace(".", ",")}
            onChange={(e) => change(replaceAt(rubric, i, { points: e.target.value }))}
            error={errors[`${at}.rubric.${i}.points`]}
          />
          <IconButton
            icon="trash"
            label={`Bỏ ý ${i + 1}`}
            disabled={rubric.length <= 1}
            onClick={() => change(removeAt(rubric, i))}
          />
        </div>
      ))}
      <Wrong text={errors[`${at}.rubric`]} />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {rubric.length < MAX_RUBRIC && (
          <Button
            icon="plus"
            variant="secondary"
            onClick={() => change([...rubric, { id: newKey(), text: "", points: "0,5" }])}
          >
            Thêm ý
          </Button>
        )}
        <p>Cả câu {num(sumPoints(rubric))} điểm.</p>
      </div>
      <p className="text-sm text-muc-nhat">
        Học sinh gõ bài hoặc chụp ảnh gửi lên. Thầy cô chấm từng ý, máy cộng điểm.
      </p>
    </fieldset>
  );
}

export function HintFields({ at, question: { hints = [] }, errors, edit }: PartProps) {
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1">Gợi ý từng bước</legend>
      <p className="text-sm text-muc-nhat">
        Chỉ hiện khi học sinh tự luyện, em bấm mới mở, từng gợi ý một. Có thể bỏ trống.
      </p>
      {hints.map((hint, i) => (
        <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <TextAreaField
            name={`${at}.hints.${i}`}
            label={`Gợi ý ${i + 1}`}
            hideLabel
            placeholder={`Gợi ý ${i + 1}`}
            rows={1}
            maxLength={1000}
            className="tq-tu-gian"
            value={hint}
            onChange={(e) => edit({ hints: hints.map((h, j) => (j === i ? e.target.value : h)) })}
            error={errors[`${at}.hints.${i}`]}
          />
          <IconButton
            icon="trash"
            label={`Bỏ gợi ý ${i + 1}`}
            onClick={() => edit({ hints: removeAt(hints, i) })}
          />
        </div>
      ))}
      {hints.length < MAX_HINTS && (
        <Button
          icon="plus"
          variant="secondary"
          className="justify-self-start"
          onClick={() => edit({ hints: [...hints, ""] })}
        >
          Thêm gợi ý
        </Button>
      )}
    </fieldset>
  );
}

const NAMES = [..."abcdmnpqkxyz"];
/** Các số đổi theo từng lượt làm. */
export function VarFields({ at, question, errors, edit }: PartProps) {
  const { vars = [], rule = "" } = question;
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1">Đổi số cho từng học sinh</legend>
      <p className="text-sm text-muc-nhat">
        Đặt tên các số ở đây, rồi viết [[a]] hay [[a*b + 1]] trong đề, đáp án và lời giải. Mỗi em và
        mỗi lần làm lại nhận một bộ số khác.
      </p>
      {vars.map((v, i) => {
        const change = (part: Partial<typeof v>) => edit({ vars: replaceAt(vars, i, part) });
        return (
          <div
            key={i}
            className="grid grid-cols-[4rem_repeat(3,minmax(0,1fr))_auto] items-end gap-3"
          >
            <TextField
              name={`${at}.vars.${i}.name`}
              label="Tên"
              data-cong-thuc="khong"
              maxLength={1}
              value={v.name}
              onChange={(e) => change({ name: e.target.value })}
            />
            <NumberField
              name={`${at}.vars.${i}.min`}
              label="Từ"
              value={v.min}
              onChange={(min) => change({ min })}
            />
            <NumberField
              name={`${at}.vars.${i}.max`}
              label="Tới"
              value={v.max}
              onChange={(max) => change({ max })}
            />
            <NumberField
              name={`${at}.vars.${i}.step`}
              label="Cách nhau"
              value={v.step}
              onChange={(step) => change({ step })}
            />
            <IconButton
              icon="trash"
              label={`Bỏ số ${v.name}`}
              onClick={() => edit({ vars: removeAt(vars, i) })}
            />
          </div>
        );
      })}
      {vars.length > 0 && (
        <TextField
          name={`${at}.rule`}
          label="Điều kiện"
          hint="Bỏ trống được. Ví dụ: b != 0; a > b"
          data-cong-thuc="khong"
          maxLength={200}
          value={rule}
          onChange={(e) => edit({ rule: e.target.value })}
        />
      )}
      <Wrong text={errorIn(errors, `${at}.vars`)} />
      {vars.length < MAX_VARS && (
        <Button
          icon="plus"
          variant="secondary"
          className="justify-self-start"
          onClick={() =>
            edit({
              vars: [
                ...vars,
                {
                  name: NAMES.find((n) => !vars.some((v) => v.name === n)) ?? "a",
                  min: 1,
                  max: 9,
                  step: 1,
                },
              ],
            })
          }
        >
          Thêm số
        </Button>
      )}
    </fieldset>
  );
}

/** Chấm theo giá trị toán học hay theo đúng cách viết. */
export function ValueCheck({ question, edit }: Pick<PartProps, "question" | "edit">) {
  return (
    <div>
      <label className="flex min-h-11 items-center gap-2.5">
        <input
          type="checkbox"
          className="size-5 accent-chinh"
          checked={question.check === "value"}
          onChange={(e) => edit({ check: e.target.checked ? "value" : undefined })}
        />
        Chấm theo giá trị toán học
      </label>
      <p className="text-sm text-muc-nhat">
        Đáp án 1/2 thì 0,5 và 2/4 cũng đúng, và học sinh có các nút ký hiệu toán. Tắt đi khi câu bắt
        rút gọn hoặc viết đúng một dạng.
      </p>
    </div>
  );
}
