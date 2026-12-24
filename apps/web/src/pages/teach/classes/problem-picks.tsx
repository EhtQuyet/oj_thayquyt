import { MAX_EXAM_PROBLEMS } from "@thayquyt/contracts";
import { IconButton, TextField } from "@thayquyt/ui";
import { type Errors, removeAt, replaceAt } from "../use-editor.tsx";
import { LibraryPicker } from "./library.tsx";

interface Pick {
  id: string;
  title?: string;
  points: string | number;
}

/** Các bài code trong đề của kỳ thi hoặc contest, kèm ô tìm để thêm. */
export function ProblemPicks({
  problems,
  errors,
  pointed = true,
  initialPoints,
  onChange,
}: {
  problems: Pick[];
  errors: Errors;
  /** Cách tính điểm có dùng điểm từng bài. */
  pointed?: boolean;
  initialPoints: number;
  onChange: (problems: Pick[]) => void;
}) {
  return (
    <>
      {errors.problems && <p className="text-but-do">{errors.problems}</p>}
      {problems.map((p, i) => (
        <div
          key={p.id}
          className={`grid items-end gap-3 ${pointed ? "grid-cols-[minmax(0,1fr)_6rem_auto]" : "grid-cols-[minmax(0,1fr)_auto]"}`}
        >
          <div className="min-w-0 pb-2">
            <p className="wrap-anywhere">{p.title}</p>
            {errors[`problems.${i}`] && (
              <p className="text-sm text-but-do">{errors[`problems.${i}`]}</p>
            )}
          </div>
          {pointed && (
            <TextField
              name={`problems.${i}.points`}
              label="Điểm"
              inputMode="numeric"
              value={String(p.points)}
              onChange={(e) => onChange(replaceAt(problems, i, { points: e.target.value }))}
              error={errors[`problems.${i}.points`]}
            />
          )}
          <IconButton
            icon="trash"
            label={`Bỏ ${p.title}`}
            onClick={() => onChange(removeAt(problems, i))}
          />
        </div>
      ))}
      {problems.length < MAX_EXAM_PROBLEMS && (
        <LibraryPicker
          type="problem"
          label="Tìm bài code để thêm"
          empty="Không có bài code nào khớp mà chưa thêm."
          taken={problems.map((p) => p.id)}
          onPick={({ id, title }) => onChange([...problems, { id, title, points: initialPoints }])}
        />
      )}
    </>
  );
}
