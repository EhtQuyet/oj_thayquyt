import type { CourseSummary } from "@thayquyt/contracts";
import { Button, TextField } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link, useSearchParams } from "react-router";
import { Band } from "../../band.tsx";
import { CourseCover } from "../../course-cover.tsx";
import { api } from "../../lib/api.ts";
import { DIFFICULTIES, duration, LANGUAGES, options } from "../../lib/course-labels.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { Choice, Pages } from "../../search-parts.tsx";

const FILTERS = ["level", "language", "difficulty", "q", "page"];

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
    <>
      <title>Khoá học - ThayQuyt</title>
      <Band className="pt-10 pb-8">
        <h1 className="text-4xl sm:text-5xl">Kệ khoá học</h1>
        <p className="mt-3 text-lg">Khoá nào cũng miễn phí. Rút một cuốn ra xem thử.</p>
        <nav aria-label="Cấp học" className="mt-6 flex flex-wrap gap-x-6 border-b-3 border-ke">
          {[{ code: "", name: "Tất cả" }, ...(levels.status === "ready" ? levels.data : [])].map(
            ({ code, name }) => (
              <Link
                key={code}
                to={linkWith("level", code)}
                aria-current={code === level ? "true" : undefined}
                className="tq-muc-loc"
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
          <Choice
            name="language"
            label="Ngôn ngữ"
            value={params.get("language")}
            items={options(LANGUAGES)}
          />
          <Choice
            name="difficulty"
            label="Độ khó"
            value={params.get("difficulty")}
            items={options(DIFFICULTIES)}
          />
          <Button type="submit" variant="secondary">
            Tìm
          </Button>
        </form>
      </Band>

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
    </>
  );
}

function Book({ course }: { course: CourseSummary }) {
  const { language } = course;
  return (
    <Link to={`/khoa-hoc/${course.slug}`} className="tq-sach block text-muc no-underline">
      <CourseCover title={course.title} language={language} />
      <span className="mt-3 block text-sm">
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
