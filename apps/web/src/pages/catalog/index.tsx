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
  subjectName,
} from "../../lib/subjects.ts";
import { useCallback } from "react";
import { Link } from "react-router";
import { CourseCover } from "../../course-cover.tsx";
import { Empty } from "../../empty.tsx";
import { FilterForm, useFilters } from "../../filters.tsx";
import { api } from "../../lib/api.ts";
import { DIFFICULTIES, duration, LANGUAGES, options } from "../../lib/course-labels.ts";
import { doneCount, learning, lessonUrl } from "../../lib/learning.ts";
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
    // Lớp của cấp cũ không có ở cấp mới.
    if (name === "level") next.delete("grade");
    if (value) next.set(name, value);
    else next.delete(name);
    return `?${next}`;
  };
  const subject = only ?? readSubject(params.get("subject"));
  const level = params.get("level") ?? undefined;
  const levelOptions =
    levels.status === "ready"
      ? levels.data.map(({ code, name }) => ({ value: code, label: name }))
      : [];

  return (
    <>
      <title>{`${only ? `Khoá học ${subjectName(only)}` : "Khoá học"} - ThayQuyt`}</title>
      <PageHead
        icon="book"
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
        tabs={
          <nav aria-label={only ? "Cấp học" : "Môn học"} className="tq-loc-nhanh">
            {[{ value: "", label: "Tất cả" }, ...(only ? levelOptions : subjectOptions())].map(
              ({ value, label }) => {
                const here = value === ((only ? level : subject) ?? "");
                return (
                  <Link
                    key={value}
                    to={linkWith(only ? "level" : "subject", value)}
                    aria-current={here ? "true" : undefined}
                    className="tq-muc-loc"
                  >
                    {label}
                    {here && <Total of={state} />}
                  </Link>
                );
              },
            )}
          </nav>
        }
        tools={
          <FilterForm
            filters={filters}
            search="Tên khoá học"
            keep={only ? (level ? { level } : {}) : subject ? { subject } : {}}
          >
            {!only && (
              <Choice
                name="level"
                label="Cấp học"
                value={params.get("level")}
                items={levelOptions}
              />
            )}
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
                    <Book
                      key={course.slug}
                      course={course}
                      mine={enrolled.get(course.slug)}
                      subject={!only}
                    />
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

/** Thẻ một khoá: học được gì, dài bao lâu, em học tới đâu và bấm vào thì tới đâu. */
export function Book({
  course,
  mine,
  subject = false,
}: {
  course: CourseSummary;
  mine: Enrollment | undefined;
  /** Kệ chung nhiều môn thì ghi thêm tên môn. */
  subject?: boolean;
}) {
  const { language, slug, grade } = course;
  const next = mine?.nextLessonId;
  return (
    <li className="tq-the">
      <CourseCover
        image={course.cover}
        title={course.title}
        subject={course.subject}
        language={language}
      />
      <div className="tq-the-than">
        <p className="tq-the-dong">
          <span>
            {[
              subject && subjectName(course.subject),
              grade === null ? course.educationLevel.name : `Lớp ${grade}`,
              language && LANGUAGES[language],
            ]
              .filter(Boolean)
              .join(", ")}
          </span>
          <DifficultyMark difficulty={course.difficulty} />
        </p>
        <h2>
          <Link to={`/khoa-hoc/${slug}`} className="tq-phu-dong wrap-anywhere">
            {course.title}
          </Link>
        </h2>
        <p className="line-clamp-2 text-muc-nhat wrap-anywhere">{course.summary}</p>
        {mine && <Progress course={mine} />}
      </div>
      <div className="tq-the-chan">
        <p className="tq-the-so">
          <span>
            <ActionIcon name="book" />
            {course.lessonCount} bài
          </span>
          <span>
            <ActionIcon name="clock" />
            {duration(course.durationMinutes)}
          </span>
        </p>
        {mine && next ? (
          <Link
            to={lessonUrl(mine.courseId, next)}
            aria-label={`Học tiếp ${course.title}`}
            className="tq-nut tq-nut-nho tq-nut-the"
          >
            Học tiếp
          </Link>
        ) : (
          // Cả thẻ đã bấm được; đây chỉ là dấu hiệu nhìn thấy.
          <span aria-hidden="true" className="tq-nut tq-nut-nho tq-nut-the">
            {mine ? "Xem lại" : "Xem khoá"}
          </span>
        )}
      </div>
    </li>
  );
}

function Progress({ course }: { course: Enrollment }) {
  const [done, total] = [doneCount(course), course.lessons.length];
  return (
    <div className="mt-auto grid gap-1.5 pt-1 text-sm">
      <p className="flex justify-between gap-4 font-medium">
        {done === total ? (
          <span className="flex items-center gap-1.5 text-la">
            <ActionIcon name="check" size={18} />
            Đã học xong
          </span>
        ) : (
          <span>{done === 0 ? "Chưa xong bài nào" : `Xong ${done} trên ${total} bài`}</span>
        )}
        <span className="text-muc-nhat">{Math.floor((done / Math.max(1, total)) * 100)}%</span>
      </p>
      <HealthBar done={done} total={total} />
    </div>
  );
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
