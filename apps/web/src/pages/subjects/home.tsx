import type { Enrollment, Subject } from "@thayquyt/contracts";
import { HealthBar, VERDICTS } from "@thayquyt/ui";
import { useCallback, useEffect } from "react";
import { Link } from "react-router";
import { CourseCover } from "../../course-cover.tsx";
import { Empty } from "../../empty.tsx";
import { LessonMark } from "../../lesson-mark.tsx";
import { api } from "../../lib/api.ts";
import { setTeachingSubject } from "../../lib/here.ts";
import { doneCount, learning, lessonUrl } from "../../lib/learning.ts";
import { library } from "../../lib/library.ts";
import { useSession } from "../../lib/session.ts";
import {
  countText,
  isEmpty,
  quizPath,
  refreshSubjects,
  subjectHome,
  subjectInfo,
  subjectLook,
  subjectName,
} from "../../lib/subjects.ts";
import { isAuthor } from "../../lib/teaching.ts";
import { useLoad } from "../../lib/use-load.ts";
import { PageHead } from "../../page-head.tsx";
import { Panel } from "../../panel.tsx";
import { ActionLink, PrimaryLink } from "../../primary-link.tsx";
import { Book } from "../catalog/index.tsx";
import { Homework } from "../learn/homework.tsx";
import { SubjectIcon } from "../../subject-icon.tsx";
import { DocumentRows } from "./documents.tsx";
import { QuizRows } from "./quizzes.tsx";
import { ReviewStrip } from "./review-strip.tsx";

const none = () => Promise.resolve<Enrollment[]>([]);
const SHOWN = 5;

/** Trang đầu của mọi môn trừ Tin học: học tiếp chỗ dở, rồi mới tới những thứ khác của môn. */
export function SubjectHomePage({ subject }: { subject: Subject }) {
  const session = useSession();
  const user = session.status === "user" ? session.user : null;
  const mine = useLoad(user ? learning.enrollments : none).state;
  const counts = subjectInfo(subject);
  const look = subjectLook(subject);
  useEffect(refreshSubjects, []);
  const list = mine.status === "ready" ? mine.data.filter((e) => e.subject === subject) : [];
  const current = list.find((e) => e.nextLessonId !== null);
  const others = list.filter((e) => e !== current);
  return (
    <>
      <title>{`${subjectName(subject)} - ThayQuyt`}</title>
      <PageHead
        title={
          <span className="flex items-center gap-3" data-mau={look.color}>
            <SubjectIcon name={look.icon} />
            <span className="min-w-0">{subjectName(subject)}</span>
          </span>
        }
        lead={counts && [counts.summary, countText(counts)].filter(Boolean).join(". ")}
      />
      {current && <Current course={current} />}
      {user && <ReviewStrip subject={subject} onlyDue />}
      {counts && isEmpty(counts) && (
        <NoContent subject={subject} author={isAuthor(user?.roles ?? [])} />
      )}
      <div className="tq-hai-cot">
        <div>
          {user && <Homework subject={subject} />}
          <Shelf subject={subject} mine={list} />
          <Practice subject={subject} signedIn={user !== null} />
        </div>
        <aside>
          <Documents subject={subject} />
          {others.length > 0 && <Others list={others} />}
        </aside>
      </div>
    </>
  );
}

function NoContent({ subject, author }: { subject: Subject; author: boolean }) {
  return (
    <div className="mt-5">
      <Empty image={VERDICTS.WRONG_ANSWER.image}>
        <p>Môn {subjectName(subject)} chưa có bài nào. Thầy cô đang soạn, em quay lại sau nhé.</p>
        {author && (
          <p className="mt-3">
            <ActionLink icon="edit" to="/soan" onClick={() => setTeachingSubject(subject)}>
              Soạn bài cho môn này
            </ActionLink>
          </p>
        )}
      </Empty>
    </div>
  );
}

const AROUND = 3;

function Current({ course }: { course: Enrollment }) {
  const { courseId, nextLessonId, lessons, slug } = course;
  const at = lessons.findIndex((l) => l.id === nextLessonId);
  const next = lessons[at];
  if (!next) return null;
  const done = doneCount(course);
  // Bài vừa xong, bài đang tới và bài sau đó; đủ để biết mình đứng ở đâu.
  const from = Math.max(0, Math.min(at - 1, lessons.length - AROUND));
  return (
    <section aria-label="Khoá đang học" className="tq-khung tq-dau-khoa mt-5">
      <div>
        <div>
          <h2 className="text-2xl wrap-anywhere">{course.title}</h2>
          <div className="mt-2 grid max-w-md gap-2">
            <HealthBar done={done} total={lessons.length} />
            <p className="text-sm text-muc-nhat">
              {done === 0 ? "Chưa xong bài nào" : `Xong ${done} trên ${lessons.length} bài`}
            </p>
          </div>
        </div>
        <ol className="grid gap-2">
          {lessons.slice(from, from + AROUND).map((lesson, i) => (
            <li key={lesson.id} className="flex items-center gap-3">
              <LessonMark
                order={from + i + 1}
                done={lesson.status === "completed"}
                here={lesson === next}
              />
              <Link
                to={lessonUrl(courseId, lesson.id)}
                aria-current={lesson === next ? "step" : undefined}
                className="inline-flex min-h-11 min-w-0 items-center text-muc no-underline wrap-anywhere hover:underline aria-[current]:font-semibold"
              >
                {lesson.title}
              </Link>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-3">
          <PrimaryLink to={lessonUrl(courseId, next.id)}>
            {done === 0 && next.status === "not_started" ? "Bắt đầu học" : "Học tiếp"}
          </PrimaryLink>
          <ActionLink icon="book" to={`/khoa-hoc/${slug}`}>
            Xem mục lục
          </ActionLink>
        </div>
      </div>
      <CourseCover
        image={course.cover}
        seed={slug}
        subject={course.subject}
        language={course.language}
      />
    </section>
  );
}

const SHELF = 3;
/** Vài khoá của môn. Chưa có khoá nào thì không chiếm chỗ. */
function Shelf({ subject, mine }: { subject: Subject; mine: Enrollment[] }) {
  const load = useCallback(
    (signal: AbortSignal) => api.courses(new URLSearchParams({ subject }), signal),
    [subject],
  );
  const { state } = useLoad(load);
  if (state.status !== "ready" || state.data.data.length === 0) return null;
  const { data, meta } = state.data;
  return (
    <section aria-labelledby="ke-khoa">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="ke-khoa" className="text-xl">
          Khoá học
        </h2>
        {meta.total > SHELF && (
          <ActionLink icon="book" small to={`${subjectHome(subject)}/khoa-hoc`}>
            Cả {meta.total} khoá
          </ActionLink>
        )}
      </div>
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {data.slice(0, SHELF).map((course) => (
          <Book key={course.slug} course={course} mine={mine.find((e) => e.slug === course.slug)} />
        ))}
      </ul>
    </section>
  );
}

function Practice({ subject, signedIn }: { subject: Subject; signedIn: boolean }) {
  const load = useCallback(() => library.practice(subject, signedIn), [subject, signedIn]);
  const { state } = useLoad(load);
  if (state.status !== "ready" || state.data.length === 0) return null;
  return (
    <Panel title="Luyện tập" more={{ to: quizPath(subject), label: "Tất cả bài luyện" }}>
      <QuizRows list={state.data.slice(0, SHOWN)} />
    </Panel>
  );
}

function Documents({ subject }: { subject: Subject }) {
  const load = useCallback((signal: AbortSignal) => library.documents(subject, signal), [subject]);
  const { state } = useLoad(load);
  if (state.status !== "ready" || state.data.length === 0) return null;
  return (
    <Panel
      title="Tài liệu"
      more={{ to: `${subjectHome(subject)}/tai-lieu`, label: "Tất cả tài liệu" }}
    >
      <DocumentRows compact list={state.data.slice(0, SHOWN)} />
    </Panel>
  );
}

function Others({ list }: { list: Enrollment[] }) {
  return (
    <Panel title="Khoá khác của em">
      <ul>
        {list.map((course) => (
          <li key={course.courseId} className="grid gap-2">
            <Link to={`/khoa-hoc/${course.slug}`} className="tq-phu-dong wrap-anywhere">
              {course.title}
            </Link>
            <HealthBar done={doneCount(course)} total={course.lessons.length} />
            <span className="text-sm text-muc-nhat">
              {course.nextLessonId === null
                ? `Đã xong cả ${course.lessons.length} bài`
                : `Xong ${doneCount(course)} trên ${course.lessons.length} bài`}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
