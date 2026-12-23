import type { Enrollment } from "@thayquyt/contracts";
import { HealthBar, LessonPath } from "@thayquyt/ui";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Band } from "../../band.tsx";
import { achievements, xpText } from "../../lib/achievements.ts";
import { classes } from "../../lib/classes.ts";
import { learning, lessonUrl, toPath } from "../../lib/learning.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { PrimaryLink } from "../../primary-link.tsx";
import { AssignmentList, isTodo } from "../classes/parts.tsx";

export function DashboardPage() {
  const { state, retry } = useLoad(learning.enrollments);
  return (
    <>
      <title>Đang học - ThayQuyt</title>
      <LoadView page state={state} retry={retry} what="các khoá đang học">
        {(list) => (list.length === 0 ? <Nothing /> : <Courses list={list} />)}
      </LoadView>
      <Homework />
      <Points />
    </>
  );
}

const SHOWN = 5;

/** Bài các lớp đang giao, hạn gần đứng trước. Không có thì không chiếm chỗ. */
function Homework() {
  const { state } = useLoad(classes.assignments);
  const [now] = useState(() => Date.now());
  const todo = state.status === "ready" ? state.data.filter(isTodo) : [];
  if (todo.length === 0) return null;
  return (
    <section aria-labelledby="can-nop" className="pt-10">
      <h2 id="can-nop" className="mb-3 text-2xl">
        Bài cần nộp
      </h2>
      <AssignmentList showClass items={todo.slice(0, SHOWN)} now={now} />
      {todo.length > SHOWN && (
        <p className="mt-3">
          Còn {todo.length - SHOWN} bài nữa. <Link to="/lop">Xem theo lớp</Link>
        </p>
      )}
    </section>
  );
}

/** Nằm cuối trang: em vào đây để học tiếp, không phải để xem điểm. */
function Points() {
  const { state } = useLoad(achievements.mine);
  return (
    <section aria-labelledby="thanh-tich" className="pt-10">
      <h2 id="thanh-tich" className="mb-3 text-2xl">
        Thành tích
      </h2>
      <p>
        {state.status === "ready" && `Em có ${xpText(state.data.total)}. `}
        <Link to="/thanh-tich">Xem điểm và huy hiệu</Link>
      </p>
      <p className="mt-3">
        <Link to="/thanh-tich/bang-xep-hang">Xem bảng xếp hạng</Link>
      </p>
    </section>
  );
}

function Nothing() {
  return (
    <Band className="pt-10 pb-16">
      <h1 className="text-4xl sm:text-5xl">Chưa vào khoá nào</h1>
      <p className="mt-3 mb-6 text-lg">Chọn một khoá, vào học là khoá đó nằm ở đây.</p>
      <PrimaryLink to="/khoa-hoc">Xem các khoá học</PrimaryLink>
    </Band>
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
        <section aria-labelledby="khoa-khac" className="pt-10">
          <h2 id="khoa-khac" className="text-2xl">
            {current ? "Khoá khác của em" : "Các khoá đã học"}
          </h2>
          <ul className="mt-3 border-t border-ke">
            {others.map((course) => (
              <li
                key={course.courseId}
                className="flex flex-wrap items-baseline justify-between gap-x-6 border-b border-ke py-3"
              >
                <Link to={`/khoa-hoc/${course.slug}`} className="wrap-anywhere">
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
    <Band className="pt-10 pb-10">
      <h1 className="text-4xl sm:text-5xl">Em đã học hết bài</h1>
      <p className="mt-3 mb-6 text-lg">Không còn bài nào đang dở.</p>
      <PrimaryLink to="/khoa-hoc">Chọn khoá mới</PrimaryLink>
    </Band>
  );
}

function Current({ course }: { course: Enrollment }) {
  const navigate = useNavigate();
  const { courseId, nextLessonId, lessons } = course;
  const next = lessons.find((l) => l.id === nextLessonId);
  if (!next) return null;
  const done = doneCount(course);
  return (
    <Band className="pt-10 pb-10">
      <section data-khoi={course.educationLevel.code} className="text-(length:--co-chu)">
        <h1 className="text-4xl wrap-anywhere sm:text-5xl">{course.title}</h1>
        <p className="mt-3">
          {done === 0 ? "Chưa xong bài nào." : `Xong ${done} trên ${lessons.length} bài.`} Bài tiếp
          theo: <strong className="wrap-anywhere">{next.title}</strong>
        </p>
        <div className="mt-5 max-w-md">
          <HealthBar done={done} total={lessons.length} />
        </div>
        <div className="tq-khung my-6">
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
    </Band>
  );
}
