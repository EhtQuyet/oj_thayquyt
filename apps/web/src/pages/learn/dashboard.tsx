import type { Enrollment } from "@thayquyt/contracts";
import { HealthBar, Icon } from "@thayquyt/ui";
import { useState } from "react";
import { Link } from "react-router";
import { achievements, xpText } from "../../lib/achievements.ts";
import { classes } from "../../lib/classes.ts";
import { doneCount, learning, lessonUrl } from "../../lib/learning.ts";
import { useLoad } from "../../lib/use-load.ts";
import { CourseCover } from "../../course-cover.tsx";
import { LessonMark } from "../../lesson-mark.tsx";
import { LoadView } from "../../load-view.tsx";
import { PageHead } from "../../page-head.tsx";
import { Panel } from "../../panel.tsx";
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
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Homework />
        <div className="grid min-w-0 gap-5">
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
    <Panel title="Bài cần nộp" more={{ to: "/lop", label: "Theo lớp" }}>
      <AssignmentList showClass items={todo.slice(0, SHOWN)} now={now} />
      {todo.length > SHOWN && (
        <p className="border-t border-ke text-sm text-muc-nhat">
          Còn {todo.length - SHOWN} bài nữa ở các lớp của em.
        </p>
      )}
    </Panel>
  );
}

/** Nằm cuối trang: em vào đây để học tiếp, không phải để xem điểm. */
function Points() {
  const { state } = useLoad(achievements.mine);
  return (
    <section
      aria-labelledby="thanh-tich"
      className="tq-khung flex flex-wrap items-center gap-x-4 gap-y-2 p-5"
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
    <Panel title={current ? "Khoá khác của em" : "Các khoá đã học"}>
      <ul>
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
    </Panel>
  );
}

const AROUND = 5;

function Current({ course }: { course: Enrollment }) {
  const { courseId, nextLessonId, lessons, slug } = course;
  const at = lessons.findIndex((l) => l.id === nextLessonId);
  const next = lessons[at];
  if (!next) return null;
  const done = doneCount(course);
  // Bài vừa xong, bài đang tới và vài bài sau đó; đủ để biết mình đứng ở đâu.
  const from = Math.max(0, Math.min(at - 1, lessons.length - AROUND));
  return (
    <div data-khoi={course.educationLevel.code} className="text-(length:--co-chu)">
      <section className="tq-khung tq-dau-khoa mt-5">
        <div>
          <PageHead
            title={course.title}
            lead={
              <>
                Bài tiếp theo: <strong className="wrap-anywhere">{next.title}</strong>
              </>
            }
          />
          <div className="grid max-w-md gap-2">
            <HealthBar done={done} total={lessons.length} />
            <p className="text-sm text-muc-nhat">
              {done === 0 ? "Chưa xong bài nào" : `Xong ${done} trên ${lessons.length} bài`}
            </p>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <PrimaryLink to={lessonUrl(courseId, next.id)}>
              {done === 0 && next.status === "not_started" ? "Bắt đầu học" : "Học tiếp"}
            </PrimaryLink>
            <ActionLink icon="book" to={`/khoa-hoc/${slug}`}>
              Xem mục lục
            </ActionLink>
          </div>
        </div>
        <CourseCover image={course.cover} seed={slug} language={course.language} />
      </section>
      <div className="mt-5">
        <Panel title="Các bài sắp tới" more={{ to: `/khoa-hoc/${slug}`, label: "Cả khoá" }}>
          <ol>
            {lessons.slice(from, from + AROUND).map((lesson, i) => (
              <li key={lesson.id} className="flex items-center gap-4">
                <LessonMark
                  order={from + i + 1}
                  done={lesson.status === "completed"}
                  here={lesson === next}
                />
                <Link
                  to={lessonUrl(courseId, lesson.id)}
                  className="tq-phu-dong min-w-0 flex-1 wrap-anywhere"
                >
                  {lesson.title}
                </Link>
                {lesson === next && <span className="text-sm text-muc-nhat">đang tới</span>}
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </div>
  );
}
