import type { Enrollment } from "@thayquyt/contracts";
import { HealthBar, Icon, LessonPath } from "@thayquyt/ui";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { achievements, xpText } from "../../lib/achievements.ts";
import { classes } from "../../lib/classes.ts";
import { doneCount, learning, lessonUrl, toPath } from "../../lib/learning.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { PageHead } from "../../page-head.tsx";
import { ActionLink, PrimaryLink } from "../../primary-link.tsx";
import { AssignmentList, isTodo } from "../classes/parts.tsx";

export function DashboardPage() {
  const { state, retry } = useLoad(learning.enrollments);
  return (
    <>
      <title>Đang học - ThayQuyt</title>
      <LoadView page state={state} retry={retry} what="các khoá đang học">
        {(list) => (list.length === 0 ? <Nothing /> : <Top list={list} />)}
      </LoadView>
      <div className="mt-6 grid items-start gap-x-6 gap-y-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Homework />
        <div className="grid min-w-0 gap-8">
          {state.status === "ready" && <Others list={state.data} />}
          <Points />
        </div>
      </div>
    </>
  );
}

const SHOWN = 5;

/** Bài các lớp đang giao, hạn gần đứng trước. Không có thì không chiếm chỗ. */
export function Homework() {
  const { state } = useLoad(classes.assignments);
  const [now] = useState(() => Date.now());
  const todo = state.status === "ready" ? state.data.filter(isTodo) : [];
  if (todo.length === 0) return null;
  return (
    <section aria-labelledby="can-nop" className="min-w-0" data-khu="lop">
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
    <section
      aria-labelledby="thanh-tich"
      className="tq-khung flex flex-wrap items-center gap-x-4 gap-y-2 p-5"
      data-khu="xep-hang"
    >
      <span className="tq-o-hinh">
        <Icon name="trophy" />
      </span>
      <div className="min-w-0 flex-1 basis-48">
        <h2 id="thanh-tich" className="text-lg">
          Thành tích
        </h2>
        {state.status === "ready" && <p>Em có {xpText(state.data.total)}.</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <ActionLink icon="trophy" small to="/thanh-tich">
          Điểm và huy hiệu
        </ActionLink>
        <ActionLink icon="chart" small to="/thanh-tich/bang-xep-hang">
          Bảng xếp hạng
        </ActionLink>
      </div>
    </section>
  );
}

function Nothing() {
  return (
    <PageHead
      title="Chưa vào khoá nào"
      lead="Chọn một khoá, vào học là khoá đó nằm ở đây."
      actions={<PrimaryLink to="/khoa-hoc">Xem các khoá học</PrimaryLink>}
    />
  );
}

const currentOf = (list: Enrollment[]) => list.find((e) => e.nextLessonId !== null);

function Top({ list }: { list: Enrollment[] }) {
  const current = currentOf(list);
  if (current) return <Current course={current} />;
  return (
    <PageHead
      title="Em đã học hết bài"
      lead="Không còn bài nào đang dở."
      actions={<PrimaryLink to="/khoa-hoc">Chọn khoá mới</PrimaryLink>}
    />
  );
}

function Others({ list }: { list: Enrollment[] }) {
  const current = currentOf(list);
  const others = list.filter((e) => e !== current);
  if (others.length === 0) return null;
  return (
    <section aria-labelledby="khoa-khac" className="min-w-0">
      <h2 id="khoa-khac" className="mb-3 text-2xl">
        {current ? "Khoá khác của em" : "Các khoá đã học"}
      </h2>
      <ul className="tq-ds">
        {others.map((course) => (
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
    </section>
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
      <PageHead
        title={course.title}
        lead={
          <>
            {done === 0 ? "Chưa xong bài nào." : `Xong ${done} trên ${lessons.length} bài.`} Bài
            tiếp theo: <strong className="wrap-anywhere">{next.title}</strong>
          </>
        }
        actions={
          <>
            <PrimaryLink to={lessonUrl(courseId, next.id)}>
              {done === 0 && next.status === "not_started" ? "Bắt đầu học" : "Học tiếp"}
            </PrimaryLink>
            <ActionLink icon="book" to={`/khoa-hoc/${course.slug}`}>
              Xem mục lục
            </ActionLink>
          </>
        }
      />
      <div className="tq-khung mt-5">
        <LessonPath
          label={`Các bài của khoá ${course.title}`}
          groups={toPath(courseId, nextLessonId, lessons)}
          onOpen={(href) => void navigate(href)}
        />
      </div>
    </section>
  );
}
