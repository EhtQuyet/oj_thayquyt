import type { CourseSummary, Enrollment } from "@thayquyt/contracts";
import { HealthBar, Icon, VERDICTS } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link } from "react-router";
import { CourseCover } from "../../course-cover.tsx";
import { Empty } from "../../empty.tsx";
import { FilterForm, useFilters } from "../../filters.tsx";
import { api } from "../../lib/api.ts";
import { DIFFICULTIES, duration, LANGUAGES, options } from "../../lib/course-labels.ts";
import { doneCount, learning } from "../../lib/learning.ts";
import { useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { PageHead } from "../../page-head.tsx";
import { Choice, Pages } from "../../search-parts.tsx";
import { DifficultyMark } from "../practice/difficulty.tsx";

const FILTERS = ["level", "language", "difficulty", "q", "page"];
const nothing = () => Promise.resolve(null);

export function CatalogPage() {
  const filters = useFilters(FILTERS);
  const { params, query } = filters;
  const load = useCallback(
    (signal: AbortSignal) => api.courses(new URLSearchParams(query), signal),
    [query],
  );
  const { state, retry } = useLoad(load);
  const levels = useLoad(api.educationLevels).state;
  const signedIn = useSession().status === "user";
  const mine = useLoad(signedIn ? learning.enrollments : nothing).state;
  const enrolled = new Map(
    mine.status === "ready" ? mine.data?.map((e) => [e.slug, e] as const) : [],
  );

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
      <PageHead title="Kệ khoá học" lead="Khoá nào cũng miễn phí. Rút một cuốn ra xem thử." />
      <div className="mt-5 grid gap-4">
        <nav aria-label="Cấp học" className="flex flex-wrap gap-1.5">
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
        <FilterForm filters={filters} search="Tên khoá học" keep={level ? { level } : {}}>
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
        </FilterForm>
      </div>

      <LoadView state={state} retry={retry} what="khoá học">
        {({ data, meta }) => (
          <div className="mt-5">
            {data.length === 0 ? (
              <Nothing filtered={query !== ""} />
            ) : (
              <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {data.map((course) => (
                  <Book key={course.slug} course={course} mine={enrolled.get(course.slug)} />
                ))}
              </ul>
            )}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6">
              <p role="status" className="text-muc-nhat">
                {meta.total} khoá học
              </p>
              <Pages query={query} page={meta.page} last={Math.ceil(meta.total / meta.pageSize)} />
            </div>
          </div>
        )}
      </LoadView>
    </>
  );
}

function Book({ course, mine }: { course: CourseSummary; mine: Enrollment | undefined }) {
  const { language, slug } = course;
  return (
    <li className="tq-the">
      <CourseCover
        seed={slug}
        language={language}
        title={
          <h2>
            <Link to={`/khoa-hoc/${slug}`} className="tq-phu-dong">
              {course.title}
            </Link>
          </h2>
        }
      />
      <div className="flex flex-1 flex-col gap-3 p-4">
        <p className="flex flex-wrap gap-2">
          <span className="tq-nhan">{course.educationLevel.name}</span>
          {language && <span className="tq-nhan">{LANGUAGES[language]}</span>}
          <DifficultyMark difficulty={course.difficulty} />
        </p>
        <p className="line-clamp-3 wrap-anywhere">{course.summary}</p>
        <div className="mt-auto grid gap-2 border-t border-ke pt-3">
          <p className="flex items-center gap-2 text-muc-nhat">
            <Icon name="book" />
            <span>
              {course.lessonCount} bài, khoảng {duration(course.durationMinutes)}
            </span>
          </p>
          {mine && <Progress course={mine} />}
        </div>
      </div>
    </li>
  );
}

function Progress({ course }: { course: Enrollment }) {
  return <HealthBar done={doneCount(course)} total={course.lessons.length} />;
}

function Nothing({ filtered }: { filtered: boolean }) {
  return (
    <Empty image={VERDICTS.WRONG_ANSWER.image}>
      {filtered ? (
        <p>
          Không có khoá nào khớp. <Link to="/khoa-hoc">Bỏ hết bộ lọc</Link>
        </p>
      ) : (
        <p>Kệ sách còn trống. Các khoá đầu tiên đang được thầy cô soạn.</p>
      )}
    </Empty>
  );
}
