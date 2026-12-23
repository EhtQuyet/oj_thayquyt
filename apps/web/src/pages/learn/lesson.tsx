import type { LearningCourse, LearningLesson } from "@thayquyt/contracts";
import { Button, LessonPath } from "@thayquyt/ui";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { duration, LESSON_TYPES } from "../../lib/course-labels.ts";
import { learning, lessonUrl, toPath } from "../../lib/learning.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LessonBlocks } from "../../lesson-blocks.tsx";
import { LoadView } from "../../load-view.tsx";
import { PrimaryLink } from "../../primary-link.tsx";
import { TaskFailure, useTask } from "../../task.tsx";

export function LearnPage() {
  const { courseId = "" } = useParams();
  const load = useCallback(() => learning.course(courseId), [courseId]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView state={state} retry={retry} what="khoá học">
      {(course) =>
        course ? <Player key={course.courseId} initial={course} /> : <NotHere what="khoá" />
      }
    </LoadView>
  );
}

function NotHere({ what }: { what: "khoá" | "bài" }) {
  return (
    <div className="py-10">
      <h1 className="text-4xl">Chưa mở được {what} này</h1>
      <p className="mt-3">
        Em chưa vào học, hoặc thầy cô đã cất {what} này đi. <Link to="/hoc">Khoá đang học</Link>{" "}
        hoặc <Link to="/khoa-hoc">tất cả khoá học</Link>.
      </p>
    </div>
  );
}

function Player({ initial }: { initial: LearningCourse }) {
  const { lessonId = "" } = useParams();
  const [course, setCourse] = useState(initial);
  const load = useCallback(() => learning.lesson(lessonId), [lessonId]);
  return (
    <div
      data-khoi={course.educationLevel.code}
      className="grid gap-x-12 py-8 text-(length:--co-chu) lg:grid-cols-[17rem_minmax(0,1fr)]"
    >
      <aside className="mb-6 lg:mb-0">
        <p className="mb-2 font-semibold wrap-anywhere">
          <Link to={`/khoa-hoc/${course.slug}`}>{course.title}</Link>
        </p>
        <details className="border-y border-ke lg:hidden">
          <summary className="cursor-pointer py-3 font-semibold text-troi">Mục lục</summary>
          <Contents course={course} current={lessonId} />
        </details>
        <div className="hidden lg:block">
          <Contents course={course} current={lessonId} />
        </div>
      </aside>
      <LessonLoader key={lessonId} load={load} course={course} onProgress={setCourse} />
    </div>
  );
}

function Contents({ course, current }: { course: LearningCourse; current: string }) {
  return (
    <nav aria-label="Mục lục">
      {course.modules.map((module, m) => (
        <section key={module.id} className="pb-3">
          <h2 className="mt-2 mb-1 text-base wrap-anywhere">
            {m + 1}. {module.title}
          </h2>
          <ul>
            {module.lessons.map((lesson) => (
              <li key={lesson.id}>
                <Link
                  to={lessonUrl(course.courseId, lesson.id)}
                  aria-current={lesson.id === current ? "page" : undefined}
                  className="flex min-h-11 items-center justify-between gap-3 px-2 text-muc no-underline hover:underline aria-[current]:bg-nen aria-[current]:font-semibold"
                >
                  <span className="wrap-anywhere">{lesson.title}</span>
                  {lesson.status === "completed" && (
                    <span className="shrink-0 text-sm font-semibold text-la">xong</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}

interface LessonProps {
  course: LearningCourse;
  onProgress: (course: LearningCourse) => void;
}

function LessonLoader({
  load,
  ...props
}: LessonProps & { load: () => Promise<LearningLesson | null> }) {
  const { state, retry } = useLoad(load);
  return (
    <LoadView state={state} retry={retry} what="bài học">
      {(lesson) =>
        // Mã bài thuộc khoá khác thì không ghép vào mục lục của khoá này.
        lesson && lesson.courseId === props.course.courseId ? (
          <Lesson lesson={lesson} {...props} />
        ) : (
          <NotHere what="bài" />
        )
      }
    </LoadView>
  );
}

function Lesson({ lesson, course, onProgress }: LessonProps & { lesson: LearningLesson }) {
  const navigate = useNavigate();
  const { busy, failure, run } = useTask();
  const all = course.modules.flatMap((m) => m.lessons);
  const index = all.findIndex((l) => l.id === lesson.id);
  const [previous, following] = [all[index - 1], all[index + 1]];
  const status = all[index]?.status;

  useEffect(() => {
    if (status !== "not_started") return;
    // Chỉ để nhớ chỗ đang học. Lỡ hỏng thì em vẫn đọc bài bình thường.
    learning.saveProgress(lesson.id, "in_progress").then(onProgress, () => undefined);
  }, [lesson.id, status, onProgress]);

  const finish = () =>
    run(async () => {
      onProgress(await learning.saveProgress(lesson.id, "completed"));
      if (following) await navigate(lessonUrl(course.courseId, following.id));
    });

  return (
    <article className="min-w-0">
      <title>{`${lesson.title} - ${course.title}`}</title>
      <h1 className="text-4xl wrap-anywhere">{lesson.title}</h1>
      <p className="mt-2 mb-8 text-muc-nhat">
        {LESSON_TYPES[lesson.type]}, khoảng {duration(lesson.durationMinutes)}
      </p>
      <LessonBlocks blocks={lesson.content.blocks} />

      <div className="mt-10 max-w-[68ch] border-t border-ke pt-6">
        {status !== "completed" ? (
          <Button disabled={busy} onClick={() => void finish()}>
            {busy ? "Đang lưu" : following ? "Học xong, sang bài tiếp" : "Học xong bài này"}
          </Button>
        ) : following ? (
          <PrimaryLink to={lessonUrl(course.courseId, following.id)}>Bài tiếp theo</PrimaryLink>
        ) : (
          <EndOfCourse course={course} />
        )}
        <TaskFailure failure={failure} />
        {previous && (
          <p className="mt-4">
            Bài trước:{" "}
            <Link to={lessonUrl(course.courseId, previous.id)} className="wrap-anywhere">
              {previous.title}
            </Link>
          </p>
        )}
      </div>
    </article>
  );
}

/** Hết bài cuối: xong cả khoá, hoặc còn bài đã bỏ qua. */
function EndOfCourse({ course }: { course: LearningCourse }) {
  const navigate = useNavigate();
  const { courseId, nextLessonId } = course;
  const all = course.modules.flatMap((m) => m.lessons);
  const left = all.filter((l) => l.status !== "completed").length;
  return (
    <div role="status">
      <h2 className="text-2xl">
        {left === 0 ? `Xong cả ${all.length} bài` : `Còn ${left} bài em chưa xong`}
      </h2>
      <div className="my-5">
        <LessonPath
          label="Các bài của khoá"
          groups={toPath(courseId, nextLessonId, all)}
          onOpen={(href) => void navigate(href)}
        />
      </div>
      {nextLessonId ? (
        <PrimaryLink to={lessonUrl(courseId, nextLessonId)}>Quay lại bài chưa xong</PrimaryLink>
      ) : (
        <PrimaryLink to="/khoa-hoc">Chọn khoá tiếp theo</PrimaryLink>
      )}
    </div>
  );
}
