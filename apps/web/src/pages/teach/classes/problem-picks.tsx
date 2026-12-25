import { MAX_EXAM_PROBLEMS } from "@thayquyt/contracts";
import { IconButton } from "@thayquyt/ui";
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
  mark = (i) => String(i + 1),
  onChange,
}: {
  problems: Pick[];
  errors: Errors;
  /** Cách tính điểm có dùng điểm từng bài. */
  pointed?: boolean;
  initialPoints: number;
  /** Tên gọi của bài theo thứ tự: 1, 2, 3 hoặc A, B, C. */
  mark?: (index: number) => string;
  onChange: (problems: Pick[]) => void;
}) {
  const move = (from: number, to: number) => {
    const next = removeAt(problems, from);
    next.splice(to, 0, ...problems.slice(from, from + 1));
    onChange(next);
  };
  return (
    <>
      {errors.problems && <p className="text-but-do">{errors.problems}</p>}
      {problems.length > 0 && (
        <ol aria-label="Các bài đã chọn" className="tq-ds">
          {problems.map((p, i) => {
            const wrong = errors[`problems.${i}`] ?? errors[`problems.${i}.points`];
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="tq-chu-bai">{mark(i)}</span>
                <p className="min-w-0 flex-1 basis-40 font-medium wrap-anywhere">{p.title}</p>
                <div className="ml-auto flex items-center gap-1">
                  {pointed && (
                    <label className="mr-2 flex items-center gap-2">
                      <input
                        name={`problems.${i}.points`}
                        aria-label="Điểm"
                        aria-invalid={Boolean(errors[`problems.${i}.points`]) || undefined}
                        inputMode="numeric"
                        className="tq-o-nhap w-20 text-right"
                        value={String(p.points)}
                        onChange={(e) =>
                          onChange(replaceAt(problems, i, { points: e.target.value }))
                        }
                      />
                      <span aria-hidden="true" className="text-sm text-muc-nhat">
                        điểm
                      </span>
                    </label>
                  )}
                  <IconButton
                    icon="up"
                    label={`Đưa ${p.title} lên`}
                    disabled={i === 0}
                    onClick={() => move(i, i - 1)}
                  />
                  <IconButton
                    icon="down"
                    label={`Đưa ${p.title} xuống`}
                    disabled={i === problems.length - 1}
                    onClick={() => move(i, i + 1)}
                  />
                  <IconButton
                    icon="trash"
                    label={`Bỏ ${p.title}`}
                    onClick={() => onChange(removeAt(problems, i))}
                  />
                </div>
                {wrong && <p className="w-full text-sm text-but-do">{wrong}</p>}
              </li>
            );
          })}
        </ol>
      )}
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
