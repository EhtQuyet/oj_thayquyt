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
import { ListFrame, Total } from "../../list-frame.tsx";
import { PageHead } from "../../page-head.tsx";
import { Paged } from "../../paged.tsx";
import { Choice } from "../../search-parts.tsx";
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
      <ListFrame
        cards
        tabs={
          <nav aria-label="Cấp học" className="tq-loc-nhanh">
            {[{ code: "", name: "Tất cả" }, ...(levels.status === "ready" ? levels.data : [])].map(
              ({ code, name }) => (
                <Link
                  key={code}
                  to={linkWith("level", code)}
                  aria-current={code === level ? "true" : undefined}
                  className="tq-muc-loc"
                >
                  {name}
                  {code === level && <Total of={state} />}
                </Link>
              ),
            )}
          </nav>
        }
        tools={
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
        }
      >
        <LoadView state={state} retry={retry} what="khoá học">
          {({ data, meta }) => (
            <Paged meta={meta} unit="khoá học">
              {data.length === 0 ? (
                <Nothing filtered={query !== ""} />
              ) : (
                <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {data.map((course) => (
                    <Book key={course.slug} course={course} mine={enrolled.get(course.slug)} />
                  ))}
                </ul>
              )}
            </Paged>
          )}
        </LoadView>
      </ListFrame>
    </>
  );
}

export function Book({ course, mine }: { course: CourseSummary; mine: Enrollment | undefined }) {
  const { language, slug } = course;
  return (
    <li className="tq-the">
      <CourseCover image={course.cover} seed={slug} language={language} />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <h2 className="text-lg">
          <Link to={`/khoa-hoc/${slug}`} className="tq-phu-dong wrap-anywhere">
            {course.title}
          </Link>
        </h2>
        <p className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm text-muc-nhat">
          <span>
            {course.educationLevel.name}
            {language && `, ${LANGUAGES[language]}`}
          </span>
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
