import type { Enrollment } from "@thayquyt/contracts";
import { LessonPath } from "@thayquyt/ui";
import { Link, useNavigate } from "react-router";
import { learning, lessonUrl, toPath } from "../../lib/learning.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { PrimaryLink } from "../../primary-link.tsx";

export function DashboardPage() {
  const { state, retry } = useLoad(learning.enrollments);
  return (
    <div className="py-10">
      <title>Đang học - ThayQuyt</title>
      <LoadView state={state} retry={retry} what="các khoá đang học">
        {(list) => (list.length === 0 ? <Nothing /> : <Courses list={list} />)}
      </LoadView>
    </div>
  );
}

function Nothing() {
  return (
    <>
      <h1 className="text-4xl">Chưa vào khoá nào</h1>
      <p className="mt-3 mb-6">Chọn một khoá, vào học là khoá đó nằm ở đây.</p>
      <PrimaryLink to="/khoa-hoc">Xem các khoá học</PrimaryLink>
    </>
  );
}

const doneCount = (e: Enrollment) => e.lessons.filter((l) => l.status === "completed").length;

function Courses({ list }: { list: Enrollment[] }) {
  const current = list.find((e) => e.nextLessonId !== null);
  const others = list.filter((e) => e !== current);
  return (
    <>
      {current ? <Current course={current} /> : <AllDone />}
      {others.length > 0 && (
        <section aria-labelledby="khoa-khac" className="mt-12">
          <h2 id="khoa-khac" className="text-2xl">
            {current ? "Khoá khác của em" : "Các khoá đã học"}
          </h2>
          <ul className="mt-3 border-t border-ke">
            {others.map((course) => (
              <li
                key={course.courseId}
                className="flex flex-wrap items-baseline justify-between gap-x-6 border-b border-ke py-3"
              >
                <Link to={`/khoa-hoc/${course.slug}`} className="font-semibold wrap-anywhere">
                  {course.title}
                </Link>
                <span className="text-muc-nhat">
                  {course.nextLessonId === null
                    ? `Đã xong cả ${course.lessons.length} bài`
                    : `Xong ${doneCount(course)} trên ${course.lessons.length} bài`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function AllDone() {
  return (
    <>
      <h1 className="text-4xl">Em đã học hết bài</h1>
      <p className="mt-3 mb-6">Không còn bài nào đang dở.</p>
      <PrimaryLink to="/khoa-hoc">Chọn khoá mới</PrimaryLink>
    </>
  );
}

function Current({ course }: { course: Enrollment }) {
  const navigate = useNavigate();
  const { courseId, nextLessonId, lessons } = course;
  const next = lessons.find((l) => l.id === nextLessonId);
  if (!next) return null;
  const done = doneCount(course);
  return (
    <section data-khoi={course.educationLevel.code} className="text-(length:--co-chu)">
      <h1 className="text-4xl wrap-anywhere">{course.title}</h1>
      <p className="mt-3">
        {done === 0 ? "Chưa xong bài nào." : `Xong ${done} trên ${lessons.length} bài.`} Bài tiếp
        theo: <strong className="wrap-anywhere">{next.title}</strong>
      </p>
      <div className="my-6">
        <LessonPath
          label={`Các bài của khoá ${course.title}`}
          groups={toPath(courseId, nextLessonId, lessons)}
          onOpen={(href) => void navigate(href)}
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <PrimaryLink to={lessonUrl(courseId, next.id)}>
          {done === 0 && next.status === "not_started" ? "Bắt đầu học" : "Học tiếp"}
        </PrimaryLink>
        <Link to={`/khoa-hoc/${course.slug}`} className="inline-flex min-h-11 items-center">
          Xem mục lục
        </Link>
      </div>
    </section>
  );
}
