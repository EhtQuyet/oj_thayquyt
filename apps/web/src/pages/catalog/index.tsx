import type { CourseSummary, Language } from "@thayquyt/contracts";
import { Button, SelectField, TextField } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link, useSearchParams } from "react-router";
import { api } from "../../lib/api.ts";
import { DIFFICULTIES, duration, LANGUAGES, options } from "../../lib/course-labels.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";

const FILTERS = ["level", "language", "difficulty", "q", "page"];
const MARKS: Record<Language, string> = {
  scratch: "khi bấm cờ",
  cpp: "cout << x;",
  python: "print(x)",
};

export function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const query = new URLSearchParams(
    FILTERS.flatMap((name) => {
      const value = params.get(name);
      return value ? [[name, value]] : [];
    }),
  ).toString();
  const load = useCallback(
    (signal: AbortSignal) => api.courses(new URLSearchParams(query), signal),
    [query],
  );
  const { state, retry } = useLoad(load);
  const levels = useLoad(api.educationLevels).state;

  /** Đổi bộ lọc luôn quay về trang 1. */
  const linkWith = (name: string, value: string) => {
    const next = new URLSearchParams(query);
    next.delete("page");
    if (value) next.set(name, value);
    else next.delete(name);
    return `?${next}`;
  };
  const level = params.get("level") ?? "";

  return (
    <div className="py-10">
      <title>Khoá học - ThayQuyt</title>
      <h1 className="text-4xl">Khoá học</h1>
      <nav aria-label="Cấp học" className="mt-6 flex flex-wrap gap-x-6 border-b border-ke">
        {[{ code: "", name: "Tất cả" }, ...(levels.status === "ready" ? levels.data : [])].map(
          ({ code, name }) => (
            <Link
              key={code}
              to={linkWith("level", code)}
              aria-current={code === level ? "true" : undefined}
              className="inline-flex min-h-11 items-center border-b-3 border-transparent font-semibold text-muc no-underline aria-[current]:border-quyt"
            >
              {name}
            </Link>
          ),
        )}
      </nav>

      <form
        key={query}
        role="search"
        className="mt-5 grid items-end gap-4 sm:grid-cols-[1fr_10rem_10rem_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          const next = new URLSearchParams(level ? { level } : {});
          for (const [name, value] of new FormData(e.currentTarget)) {
            if (typeof value === "string" && value.trim()) next.set(name, value.trim());
          }
          setParams(next);
        }}
      >
        <TextField
          name="q"
          type="search"
          label="Tên khoá học"
          maxLength={100}
          defaultValue={params.get("q") ?? ""}
        />
        <Choice name="language" label="Ngôn ngữ" value={params.get("language")} items={LANGUAGES} />
        <Choice
          name="difficulty"
          label="Độ khó"
          value={params.get("difficulty")}
          items={DIFFICULTIES}
        />
        <Button type="submit" variant="secondary">
          Tìm
        </Button>
      </form>

      <LoadView state={state} retry={retry} what="khoá học">
        {({ data, meta }) => (
          <>
            <p role="status" className="mt-8 mb-4 text-muc-nhat">
              {meta.total} khoá học
            </p>
            {data.length === 0 ? (
              <Empty filtered={query !== ""} />
            ) : (
              <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
                {data.map((course) => (
                  <li key={course.slug}>
                    <Book course={course} />
                  </li>
                ))}
              </ul>
            )}
            <Pages query={query} page={meta.page} last={Math.ceil(meta.total / meta.pageSize)} />
          </>
        )}
      </LoadView>
    </div>
  );
}

function Choice({
  name,
  label,
  value,
  items,
}: {
  name: string;
  label: string;
  value: string | null;
  items: Record<string, string>;
}) {
  return (
    <SelectField name={name} label={label} defaultValue={value ?? ""}>
      <option value="">Tất cả</option>
      {options(items).map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </SelectField>
  );
}

function Book({ course }: { course: CourseSummary }) {
  const { language } = course;
  return (
    <Link to={`/khoa-hoc/${course.slug}`} className="block text-muc no-underline">
      <span className="tq-bia" data-ngon-ngu={language ?? undefined}>
        <span aria-hidden="true" className="font-ma text-sm">
          {language ? MARKS[language] : "tư duy"}
        </span>
        <span className="font-tieu text-xl leading-snug text-balance font-bold wrap-anywhere">
          {course.title}
        </span>
      </span>
      <span className="mt-3 block text-sm font-semibold">
        {[
          course.educationLevel.name,
          language && LANGUAGES[language],
          DIFFICULTIES[course.difficulty],
        ]
          .filter(Boolean)
          .join(", ")}
      </span>
      <span className="mt-1 block wrap-anywhere">{course.summary}</span>
      <span className="mt-1 block text-sm text-muc-nhat">
        {course.lessonCount} bài, khoảng {duration(course.durationMinutes)}
      </span>
    </Link>
  );
}

function Empty({ filtered }: { filtered: boolean }) {
  return filtered ? (
    <p>
      Không có khoá nào khớp. <Link to="/khoa-hoc">Bỏ hết bộ lọc</Link>
    </p>
  ) : (
    <p>Kệ sách còn trống. Các khoá đầu tiên đang được thầy cô soạn.</p>
  );
}

function Pages({ query, page, last }: { query: string; page: number; last: number }) {
  if (last <= 1) return null;
  const to = (n: number) => {
    const next = new URLSearchParams(query);
    next.set("page", String(n));
    return `?${next}`;
  };
  return (
    <nav aria-label="Trang" className="mt-10 flex items-center gap-6">
      {page > 1 && <Link to={to(page - 1)}>Trang trước</Link>}
      <span>
        Trang {page} trên {last}
      </span>
      {page < last && <Link to={to(page + 1)}>Trang sau</Link>}
    </nav>
  );
}
