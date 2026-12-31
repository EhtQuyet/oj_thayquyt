import type { Question, TeacherAttempt } from "@thayquyt/contracts";
import { Button, TextAreaField, TextField } from "@thayquyt/ui";
import { type FormEvent, useState } from "react";
import { FormulaText } from "../../../formula-text.tsx";
import { num } from "../../../lib/class-labels.ts";
import { classDesk } from "../../../lib/classes.ts";
import { TaskFailure, useTask } from "../../../task.tsx";

const read = (text: string) =>
  text.trim() === "" ? Number.NaN : Number(text.trim().replace(",", "."));
const fix = (value: number) => Math.round(value * 100) / 100;

/** Chấm một câu tự luận: điểm từng ý, nút cho trọn điểm hoặc 0, và lời nhận xét. */
export function GradeEssay({
  attempt,
  question: { id, rubric = [], points },
  onGraded,
}: {
  attempt: TeacherAttempt;
  question: Question;
  onGraded: (attempt: TeacherAttempt) => void;
}) {
  const grade = attempt.result?.grades[id];
  const [marks, setMarks] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      rubric.map((r) => {
        const given = grade?.marks[r.id];
        return [r.id, given === undefined ? "" : String(given).replace(".", ",")];
      }),
    ),
  );
  const [comment, setComment] = useState(grade?.comment ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const { busy, failure, run } = useTask();
  const sum = fix(rubric.reduce((all, r) => all + (read(marks[r.id] ?? "") || 0), 0));
  const mark = (key: string, value: string) => {
    setMarks({ ...marks, [key]: value });
    setSaved(false);
  };
  function send(e: FormEvent) {
    e.preventDefault();
    const wrong = Object.fromEntries(
      rubric.flatMap((r) => {
        const value = read(marks[r.id] ?? "");
        return Number.isFinite(value) && value >= 0 && value <= r.points
          ? []
          : [[r.id, `Từ 0 tới ${num(r.points)}`]];
      }),
    );
    setErrors(wrong);
    if (Object.keys(wrong).length > 0) return;
    void run(async () => {
      const body = {
        questionId: id,
        marks: Object.fromEntries(rubric.map((r) => [r.id, read(marks[r.id] ?? "")])),
        comment,
      };
      onGraded(await classDesk.gradeEssay(attempt.id, body));
      setSaved(true);
    });
  }
  return (
    <form noValidate onSubmit={send} className="mt-5 grid gap-4 border-t border-ke pt-5">
      <h4 className="font-semibold">{grade ? "Sửa điểm câu này" : "Chấm câu này"}</h4>
      <ul className="grid gap-3">
        {rubric.map((r) => (
          <li
            key={r.id}
            className="grid items-start gap-x-4 gap-y-1.5 sm:grid-cols-[minmax(0,1fr)_auto]"
          >
            <span className="min-w-0 sm:pt-2.5 wrap-anywhere">
              <FormulaText>{r.text}</FormulaText>
            </span>
            <span className="flex items-start gap-2">
              <button
                type="button"
                className="tq-chip"
                aria-label={`Cho 0 điểm: ${r.text}`}
                onClick={() => mark(r.id, "0")}
              >
                0
              </button>
              <button
                type="button"
                className="tq-chip"
                aria-label={`Cho trọn ${num(r.points)} điểm: ${r.text}`}
                onClick={() => mark(r.id, String(r.points).replace(".", ","))}
              >
                {num(r.points)}
              </button>
              <span className="w-24">
                <TextField
                  name={`cham.${id}.${r.id}`}
                  label={`Điểm: ${r.text}`}
                  hideLabel
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder={`/ ${num(r.points)}`}
                  value={marks[r.id] ?? ""}
                  onChange={(e) => mark(r.id, e.target.value)}
                  error={errors[r.id]}
                />
              </span>
            </span>
          </li>
        ))}
      </ul>
      <TextAreaField
        name={`nhan-xet.${id}`}
        label="Lời nhận xét"
        hint="Học sinh đọc được cùng với điểm. Có thể bỏ trống."
        rows={2}
        maxLength={2000}
        className="tq-tu-gian"
        value={comment}
        onChange={(e) => {
          setComment(e.target.value);
          setSaved(false);
        }}
      />
      <TaskFailure failure={failure} />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Button type="submit" disabled={busy}>
          {busy ? "Đang lưu" : grade ? "Lưu điểm mới" : "Lưu điểm"}
        </Button>
        <p role="status">
          {saved ? "Đã lưu. " : ""}
          {num(sum)} trên {num(points)} điểm
        </p>
      </div>
    </form>
  );
}
