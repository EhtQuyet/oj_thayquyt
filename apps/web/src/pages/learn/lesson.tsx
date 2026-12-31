import { useSubjectHere } from "../../lib/here.ts";
import { CODING_SUBJECT, type LearningCourse, type LearningLesson } from "@thayquyt/contracts";
import { Art, Button, HealthBar, Icon } from "@thayquyt/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { duration, LESSON_TYPES } from "../../lib/course-labels.ts";
import { learning, lessonUrl } from "../../lib/learning.ts";
import { CODING_HOME, quizPath, subjectHome, subjectLook } from "../../lib/subjects.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LessonBlocks } from "../../lesson-blocks.tsx";
import { LoadView } from "../../load-view.tsx";
import { NotHere } from "../../not-here.tsx";
import { PageHead } from "../../page-head.tsx";
import { ActionLink, PrimaryLink } from "../../primary-link.tsx";
import { SubjectIcon } from "../../subject-icon.tsx";
import { TaskFailure, useTask } from "../../task.tsx";

export function LearnPage() {
  const { courseId = "" } = useParams();
  const load = useCallback(() => learning.course(courseId), [courseId]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="khoá học">
      {(course) =>
        course ? <Player key={course.courseId} initial={course} /> : <Missing what="khoá" />
      }
    </LoadView>
  );
}

function Missing({ what }: { what: "khoá" | "bài" }) {
  return (
    <NotHere title={`Chưa mở được ${what} này`}>
      Em chưa vào học, hoặc thầy cô đã cất {what} này đi. <Link to="/">Chọn môn học</Link> hoặc{" "}
      <Link to="/khoa-hoc">tất cả khoá học</Link>.
    </NotHere>
  );
}

function Player({ initial }: { initial: LearningCourse }) {
  const { lessonId = "" } = useParams();
  const [course, setCourse] = useState(initial);
  useSubjectHere(initial.subject);
  const load = useCallback(() => learning.lesson(lessonId), [lessonId]);
  const all = course.modules.flatMap((m) => m.lessons);
  const lesson = all.find((l) => l.id === lessonId);
  const done = all.filter((l) => l.status === "completed").length;
  const side = useRef<HTMLElement>(null);
  useEffect(() => {
    // Khoá dài: cuộn riêng khung mục lục tới bài đang học, không đụng tới vị trí của trang.
    const box = side.current;
    const here = [...(box?.querySelectorAll<HTMLElement>('[aria-current="page"]') ?? [])].at(-1);
    if (box && here) box.scrollTop = here.offsetTop - box.clientHeight / 2;
  }, [lessonId]);
  return (
    <div data-khoi={course.educationLevel.code} className="text-(length:--co-chu)">
      <PageHead
        mark={<SubjectIcon name={subjectLook(course.subject).icon} size={48} />}
        title={lesson?.title ?? course.title}
        back={{ to: `/khoa-hoc/${course.slug}`, label: course.title }}
        lead={lesson && `${LESSON_TYPES[lesson.type]}, khoảng ${duration(lesson.durationMinutes)}`}
      />
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <aside
          ref={side}
          className="tq-khung min-w-0 px-4 py-3 lg:sticky lg:top-[calc(var(--dau)+1rem)] lg:max-h-[calc(100dvh-var(--dau)-2rem)] lg:overflow-y-auto lg:py-4"
        >
          <HealthBar done={done} total={all.length} />
          <p className="mt-2 text-sm text-muc-nhat">
            Xong {done} trên {all.length} bài
          </p>
          <details className="lg:hidden">
            <summary className="flex min-h-11 cursor-pointer items-center font-medium">
              Mục lục
            </summary>
            <Contents course={course} current={lessonId} />
          </details>
          <div className="mt-2 hidden lg:block">
            <Contents course={course} current={lessonId} />
          </div>
        </aside>
        <LessonLoader key={lessonId} load={load} course={course} onProgress={setCourse} />
      </div>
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
                  className="tq-muc-bai"
                >
                  <span className="wrap-anywhere">{lesson.title}</span>
                  {lesson.status === "completed" && (
                    <span className="shrink-0 text-la">
                      <Icon name="check" />
                      <span className="sr-only">, đã xong</span>
                    </span>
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
          <Missing what="bài" />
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
    <article className="tq-khung min-w-0">
      <title>{`${lesson.title} - ${course.title}`}</title>
      <div className="mx-auto max-w-[calc(68ch+4rem)] p-5 pb-10 sm:p-8 sm:pb-12">
        <LessonBlocks blocks={lesson.content.blocks} files={lesson.files} />
      </div>
      {(failure || (status === "completed" && !following)) && (
        <div className="mx-auto max-w-[calc(68ch+4rem)] px-5 pb-8 sm:px-8">
          {status === "completed" && !following && <EndOfCourse course={course} />}
          <TaskFailure failure={failure} />
        </div>
      )}
      <nav aria-label="Chuyển bài" className="tq-chuyen-bai">
        {previous && (
          <Link
            to={lessonUrl(course.courseId, previous.id)}
            className="tq-nut gap-2"
            data-kieu="secondary"
          >
            <Icon name="previous" />
            Bài trước
          </Link>
        )}
        <p>
          Bài {index + 1} trên {all.length}
        </p>
        {status !== "completed" ? (
          <Button disabled={busy} className="gap-2" onClick={() => void finish()}>
            {busy ? "Đang lưu" : following ? "Học xong, sang bài tiếp" : "Học xong bài này"}
            <Icon name={following ? "next" : "check"} />
          </Button>
        ) : (
          following && (
            <PrimaryLink to={lessonUrl(course.courseId, following.id)} className="gap-2">
              Bài tiếp theo
              <Icon name="next" />
            </PrimaryLink>
          )
        )}
      </nav>
    </article>
  );
}

/** Hết bài cuối: xong cả khoá, hoặc còn bài đã bỏ qua. */
function EndOfCourse({ course }: { course: LearningCourse }) {
  const { courseId, nextLessonId, subject, language, title } = course;
  const all = course.modules.flatMap((m) => m.lessons);
  const left = all.filter((l) => l.status !== "completed").length;
  const drill =
    subject !== CODING_SUBJECT
      ? quizPath(subject)
      : `${CODING_HOME}/${language === "scratch" ? "scratch" : "luyen-tap"}`;
  return (
    <section role="status" className="tq-xong-khoa">
      <Art name={left === 0 ? "cup" : "flag"} size={96} />
      <div>
        <h2 className="text-xl">
          {left === 0 ? "Em đã học xong khoá này" : `Còn ${left} bài em chưa xong`}
        </h2>
        <p className="mt-1 text-muc-nhat">
          {left === 0
            ? `Xong cả ${all.length} bài của khoá "${title}". Giờ là lúc tự làm bài để nhớ lâu.`
            : "Học nốt là xong cả khoá."}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          {nextLessonId ? (
            <PrimaryLink to={lessonUrl(courseId, nextLessonId)}>Quay lại bài chưa xong</PrimaryLink>
          ) : (
            <>
              <PrimaryLink to={drill}>Luyện tập ngay</PrimaryLink>
              <ActionLink icon="book" to={`${subjectHome(subject)}/khoa-hoc`}>
                Chọn khoá tiếp theo
              </ActionLink>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
