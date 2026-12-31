import {
  CODING_SUBJECT,
  cppPath,
  type CourseSummary,
  type Enrollment,
  type Subject,
} from "@thayquyt/contracts";
import { ActionIcon, HealthBar, VERDICTS } from "@thayquyt/ui";
import {
  gradeOptions,
  readSubject,
  subjectOptions,
  subjectHome,
  subjectLine,
  subjectName,
} from "../../lib/subjects.ts";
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
import { ActionLink } from "../../primary-link.tsx";
import { Choice } from "../../search-parts.tsx";
import { DifficultyMark } from "../practice/difficulty.tsx";

const FILTERS = ["subject", "level", "grade", "language", "difficulty", "q", "page"];
const nothing = () => Promise.resolve(null);

/** `subject`: kệ của riêng một môn. Không có thì là kệ chung, chọn môn ở thanh lọc. */
export function CatalogPage({ subject: only }: { subject?: Subject }) {
  const filters = useFilters(FILTERS);
  const { params, query } = filters;
  const load = useCallback(
    (signal: AbortSignal) => {
      const asked = new URLSearchParams(query);
      if (only) asked.set("subject", only);
      return api.courses(asked, signal);
    },
    [query, only],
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
    // Môn khác không có ngôn ngữ lập trình để lọc.
    if (name === "subject" && value !== "informatics") next.delete("language");
    if (value) next.set(name, value);
    else next.delete(name);
    return `?${next}`;
  };
  const subject = only ?? readSubject(params.get("subject"));
  const level = params.get("level") ?? undefined;

  return (
    <>
      <title>{`${only ? `Khoá học ${subjectName(only)}` : "Khoá học"} - ThayQuyt`}</title>
      <PageHead
        title={only ? `Khoá học ${subjectName(only)}` : "Kệ khoá học"}
        lead="Khoá nào cũng miễn phí. Rút một cuốn ra xem thử."
        actions={
          only === CODING_SUBJECT && (
            <ActionLink icon="signpost" to={cppPath}>
              Lộ trình C++
            </ActionLink>
          )
        }
      />
      <ListFrame
        cards
        title={only && "Đang mở"}
        count={only && state.status === "ready" ? state.data.meta.total : undefined}
        tabs={
          !only && (
            <nav aria-label="Môn học" className="tq-loc-nhanh">
              {[{ value: "", label: "Tất cả" }, ...subjectOptions()].map(({ value, label }) => {
                const here = value === (subject ?? "");
                return (
                  <Link
                    key={value}
                    to={linkWith("subject", value)}
                    aria-current={here ? "true" : undefined}
                    className="tq-muc-loc"
                  >
                    {label}
                    {here && <Total of={state} />}
                  </Link>
                );
              })}
            </nav>
          )
        }
        tools={
          <FilterForm
            filters={filters}
            search="Tên khoá học"
            keep={subject && !only ? { subject } : {}}
          >
            <Choice
              name="level"
              label="Cấp học"
              value={params.get("level")}
              items={
                levels.status === "ready"
                  ? levels.data.map(({ code, name }) => ({ value: code, label: name }))
                  : []
              }
            />
            <Choice
              name="grade"
              label="Lớp"
              value={params.get("grade")}
              items={gradeOptions(level)}
            />
            {(subject ?? "informatics") === "informatics" && (
              <Choice
                name="language"
                label="Ngôn ngữ"
                value={params.get("language")}
                items={options(LANGUAGES)}
              />
            )}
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
                <Nothing
                  filtered={query !== "" || only !== undefined}
                  shelf={only ? subjectHome(only) + "/khoa-hoc" : "/khoa-hoc"}
                  subject={[...params.keys()].every((k) => k === "subject") ? subject : null}
                />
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
      <CourseCover image={course.cover} seed={slug} subject={course.subject} language={language} />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <h2 className="text-lg">
          <Link to={`/khoa-hoc/${slug}`} className="tq-phu-dong wrap-anywhere">
            {course.title}
          </Link>
        </h2>
        <p className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm text-muc-nhat">
          <span>
            {subjectLine(course)}
            {course.grade === null && `, ${course.educationLevel.name}`}
            {language && `, ${LANGUAGES[language]}`}
          </span>
          <DifficultyMark difficulty={course.difficulty} />
        </p>
        <p className="line-clamp-3 wrap-anywhere">{course.summary}</p>
        <div className="mt-auto grid gap-2 border-t border-ke pt-3">
          <p className="flex items-center gap-2 text-muc-nhat">
            <ActionIcon name="book" />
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

/** `subject` chỉ có khi đó là điều kiện lọc duy nhất: môn này chưa có khoá, không phải lọc quá tay. */
function Nothing({
  filtered,
  subject,
  shelf,
}: {
  filtered: boolean;
  subject: Subject | null;
  shelf: string;
}) {
  return (
    <Empty image={VERDICTS.WRONG_ANSWER.image}>
      {filtered ? (
        <p>
          {subject ? `Chưa có khoá ${subjectName(subject)} nào.` : "Không có khoá nào khớp."}{" "}
          {subject && shelf !== "/khoa-hoc" ? (
            <Link to="/khoa-hoc">Xem khoá của môn khác</Link>
          ) : (
            <Link to={shelf}>Xem tất cả khoá học</Link>
          )}
        </p>
      ) : (
        <p>Kệ sách còn trống. Các khoá đầu tiên đang được thầy cô soạn.</p>
      )}
    </Empty>
  );
}
