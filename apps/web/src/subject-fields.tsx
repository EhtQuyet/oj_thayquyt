import type { Subject } from "@thayquyt/contracts";
import { Chips, SelectField } from "@thayquyt/ui";
import { Link, useSearchParams } from "react-router";
import { gradeOptions, subjectOptions } from "./lib/subjects.ts";

/** Chọn môn và lớp, dùng chung cho lớp học, bộ trắc nghiệm. */
export function SubjectFields({
  subject,
  grade,
  onChange,
  error,
}: {
  subject: Subject;
  grade: string | number | null;
  onChange: (change: { subject?: Subject; grade?: string | null }) => void;
  error?: string;
}) {
  return (
    <>
      <Chips
        name="subject"
        legend="Môn"
        options={subjectOptions()}
        value={subject}
        onChange={(value) => onChange({ subject: value as Subject })}
      />
      <GradeField value={grade} onChange={(value) => onChange({ grade: value })} error={error} />
    </>
  );
}

export function GradeField({
  value,
  level,
  onChange,
  error,
}: {
  value: string | number | null;
  /** Mã cấp học, để chỉ hiện các lớp của cấp đó. */
  level?: string;
  onChange: (grade: string | null) => void;
  error?: string;
}) {
  return (
    <SelectField
      name="grade"
      label="Lớp"
      value={value === null ? "" : String(value)}
      onChange={(e) => onChange(e.target.value || null)}
      error={error}
    >
      <option value="">{level === undefined ? "Không theo lớp nào" : "Cả cấp học"}</option>
      {gradeOptions(level).map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </SelectField>
  );
}

/** Lớp đang lọc, nằm trên URL (`lop`). */
export function useGrade(): number | null {
  const value = Number(useSearchParams()[0].get("lop"));
  return Number.isInteger(value) && value >= 1 && value <= 12 ? value : null;
}

/** Màn hẹp thì dãy lớp cuộn ngang: đưa lớp đang chọn vào giữa tầm nhìn. */
const showCurrent = (nav: HTMLElement | null) => {
  const now = nav?.querySelector<HTMLElement>("[aria-current]");
  if (!nav || !now) return;
  const [box, own] = [nav.getBoundingClientRect(), now.getBoundingClientRect()];
  nav.scrollLeft += own.left - box.left - (box.width - own.width) / 2;
};

/** Lọc danh sách theo lớp. Mọi thứ cùng một lớp thì không cần nên không hiện. */
export function GradeTabs({
  items,
  wanted,
  all = true,
}: {
  items: { grade: number | null }[];
  wanted: number | null;
  /** Có mục "Mọi lớp" ở đầu. */
  all?: boolean;
}) {
  const grades = [...new Set(items.flatMap((i) => (i.grade === null ? [] : [i.grade])))].sort(
    (a, b) => a - b,
  );
  if (grades.length < 2 && wanted === null) return null;
  return (
    <nav aria-label="Lớp" className="tq-loc-nhanh" ref={showCurrent}>
      {[...(all ? [null] : []), ...grades].map((grade) => (
        <Link
          key={grade ?? "tat-ca"}
          to={grade === null ? "?" : `?lop=${grade}`}
          aria-current={grade === wanted ? "true" : undefined}
          className="tq-muc-loc"
        >
          {grade === null ? "Mọi lớp" : `Lớp ${grade}`}
        </Link>
      ))}
    </nav>
  );
}
