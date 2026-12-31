import {
  type BankTopic,
  type DrawBody,
  MAX_DRAW_ROWS,
  type QuestionLevel,
  type QuestionType,
  type Subject,
} from "@thayquyt/contracts";
import { Button, IconButton, SelectField, TextField } from "@thayquyt/ui";
import { useCallback, useState } from "react";
import { bankDesk, type Picked } from "../../../lib/bank.ts";
import { LEVELS, QUESTION_TYPES } from "../../../lib/class-labels.ts";
import { options as toOptions } from "../../../lib/course-labels.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { gradeOptions } from "../../../lib/subjects.ts";
import { TaskFailure, useTask } from "../../../task.tsx";

interface Row {
  key: number;
  topic: string | null;
  level: QuestionLevel | null;
  type: QuestionType | null;
  count: string;
}
const emptyRow = (key: number, count = "5"): Row => ({
  key,
  topic: null,
  level: null,
  type: null,
  count,
});

/** Số câu đang có cho một dòng. Chọn thêm kiểu câu thì không đếm sẵn được. */
function stockOf(topics: BankTopic[], { topic, level, type }: Row) {
  const found = topics.find((t) => t.topic === topic);
  if (!found || type) return null;
  return level ? found[level] : found.recall + found.understand + found.apply + found.unknown;
}
const nameOf = ({ topic, level, type }: Row) =>
  [topic ?? "chủ đề bất kỳ", level && LEVELS[level], type && QUESTION_TYPES[type]]
    .filter(Boolean)
    .join(", ");

/** Bốc đề theo ma trận: mỗi dòng là một chủ đề, mức độ và số câu. Đặt được trong form khác. */
export function DrawForm({
  subject,
  grade: firstGrade,
  taken,
  onDrawn,
}: {
  subject: Subject;
  grade: number | null;
  /** Các câu đã có trong đề. */
  taken: string[];
  /** `short` nói các dòng còn thiếu câu, null khi đủ. */
  onDrawn: (picked: Picked, short: string | null) => void;
}) {
  const [grade, setGrade] = useState(firstGrade);
  const [mine, setMine] = useState(false);
  const [unseen, setUnseen] = useState(false);
  const [rows, setRows] = useState([emptyRow(0, "10")]);
  const { busy, failure, run } = useTask();
  const load = useCallback(() => {
    const query = new URLSearchParams({ subject });
    if (grade !== null) query.set("grade", String(grade));
    if (mine) query.set("mine", "1");
    return bankDesk.list(String(query));
  }, [subject, grade, mine]);
  const { state } = useLoad(load);
  const topics = state.status === "ready" ? state.data.data.topics : [];
  const edit = (key: number, change: Partial<Row>) =>
    setRows(rows.map((r) => (r.key === key ? { ...r, ...change } : r)));
  const total = rows.reduce((sum, r) => sum + (Number(r.count) || 0), 0);
  const body: DrawBody = {
    subject,
    grade,
    mine,
    unseen,
    taken,
    rows: rows.map(({ topic, level, type, count }) => ({ topic, level, type, count })),
  };
  const draw = () =>
    run(async () => {
      const { items, images, missing } = await bankDesk.draw(body);
      const short = rows.flatMap((r, i) =>
        missing[i] ? [`${missing[i]} câu (${nameOf(r)})`] : [],
      );
      onDrawn({ items, images }, short.length > 0 ? short.join("; ") : null);
    });
  return (
    <div className="grid gap-5">
      <div className="grid items-end gap-x-6 gap-y-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
        <SelectField
          name="boc-lop"
          label="Lớp"
          value={grade ?? ""}
          onChange={(e) => setGrade(e.target.value ? Number(e.target.value) : null)}
        >
          <option value="">Mọi lớp</option>
          {gradeOptions().map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </SelectField>
        <div className="grid gap-2 pb-1">
          <label className="flex items-center gap-2.5">
            <input
              type="checkbox"
              className="size-5"
              checked={mine}
              onChange={(e) => setMine(e.target.checked)}
            />
            Chỉ lấy câu của tôi
          </label>
          <label className="flex items-center gap-2.5">
            <input
              type="checkbox"
              className="size-5"
              checked={unseen}
              onChange={(e) => setUnseen(e.target.checked)}
            />
            Bỏ câu học sinh đang tự luyện được
          </label>
        </div>
      </div>
      <ul className="grid gap-4" aria-label="Các dòng của đề">
        {rows.map((row, i) => {
          const stock = stockOf(topics, row);
          return (
            <li
              key={row.key}
              className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-end gap-3 border-t border-ke pt-4 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1.2fr)_5rem_2.75rem]"
            >
              <div className="max-sm:col-span-2">
                <SelectField
                  name={`dong.${i}.topic`}
                  label="Chủ đề"
                  value={row.topic ?? ""}
                  onChange={(e) => edit(row.key, { topic: e.target.value || null })}
                >
                  <option value="">Bất kỳ</option>
                  {row.topic && !topics.some((t) => t.topic === row.topic) && (
                    <option value={row.topic}>{row.topic} (lớp này chưa có)</option>
                  )}
                  {topics.map((t) => (
                    <option key={t.topic} value={t.topic}>
                      {t.topic}
                    </option>
                  ))}
                </SelectField>
              </div>
              <SelectField
                name={`dong.${i}.level`}
                label="Mức độ"
                value={row.level ?? ""}
                onChange={(e) =>
                  edit(row.key, { level: (e.target.value || null) as QuestionLevel | null })
                }
              >
                <option value="">Bất kỳ</option>
                {toOptions(LEVELS).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </SelectField>
              <SelectField
                name={`dong.${i}.type`}
                label="Kiểu câu"
                value={row.type ?? ""}
                onChange={(e) =>
                  edit(row.key, { type: (e.target.value || null) as QuestionType | null })
                }
              >
                <option value="">Bất kỳ</option>
                {toOptions(QUESTION_TYPES).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </SelectField>
              <TextField
                name={`dong.${i}.count`}
                label="Số câu"
                inputMode="numeric"
                value={row.count}
                onChange={(e) => edit(row.key, { count: e.target.value })}
              />
              <IconButton
                icon="trash"
                label={`Bỏ dòng ${i + 1}`}
                disabled={rows.length === 1}
                onClick={() => setRows(rows.filter((r) => r.key !== row.key))}
              />
              {stock !== null && (
                <p
                  className={`col-span-full text-sm ${stock < Number(row.count) ? "text-but-do" : "text-muc-nhat"}`}
                >
                  Đang có {stock} câu.
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <Button
        icon="plus"
        variant="secondary"
        className="justify-self-start"
        disabled={rows.length >= MAX_DRAW_ROWS}
        onClick={() => setRows([...rows, emptyRow(Math.max(...rows.map((r) => r.key)) + 1)])}
      >
        Thêm dòng
      </Button>
      <TaskFailure failure={failure} />
      <Button
        className="justify-self-start"
        disabled={busy || total === 0}
        onClick={() => void draw()}
      >
        {busy ? "Đang bốc" : `Bốc ${total} câu`}
      </Button>
    </div>
  );
}
