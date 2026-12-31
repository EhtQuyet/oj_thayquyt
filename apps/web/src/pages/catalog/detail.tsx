import { useSubjectHere } from "../../lib/here.ts";
import type { CourseDetail } from "@thayquyt/contracts";
import { ActionIcon } from "@thayquyt/ui";
import { subjectHome, subjectLine, subjectName } from "../../lib/subjects.ts";
import { useCallback } from "react";
import { Link, useParams } from "react-router";
import { api } from "../../lib/api.ts";
import { DIFFICULTIES, duration, LANGUAGES, LESSON_TYPES } from "../../lib/course-labels.ts";
import { learning, lessonUrl } from "../../lib/learning.ts";
import { useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { NotHere } from "../../not-here.tsx";
import { Panel } from "../../panel.tsx";
import { CourseCover } from "../../course-cover.tsx";
import { LessonMark } from "../../lesson-mark.tsx";
import { PageHead } from "../../page-head.tsx";
import { Enroll } from "./enroll.tsx";

export function CoursePage() {
  const { slug = "" } = useParams();
  const load = useCallback((signal: AbortSignal) => api.course(slug, signal), [slug]);
  const { state, retry } = useLoad(load);
  const signedIn = useSession().status === "user";
  return (
    <LoadView page state={state} retry={retry} what="khoá học">
      {(course) =>
        // Đổi trạng thái đăng nhập thì hỏi lại tiến độ từ đầu, không giữ kết quả của khách.
        course ? <Course key={String(signedIn)} course={course} signedIn={signedIn} /> : <Missing />
      }
    </LoadView>
  );
}

function Missing() {
  return (
    <NotHere title="Không có khoá học này">
      Có thể khoá đã được cất đi hoặc đường dẫn bị gõ sai.{" "}
      <Link to="/khoa-hoc">Xem các khoá đang mở</Link>
    </NotHere>
  );
}

const noOne = () => Promise.resolve(null);

function Course({ course, signedIn }: { course: CourseDetail; signedIn: boolean }) {
  useSubjectHere(course.subject);
  const mine = useCallback(() => learning.course(course.id), [course.id]);
  const { state, retry } = useLoad(signedIn ? mine : noOne);
  const enrolled = signedIn && state.status === "ready" ? state.data : null;
  const status = new Map(
    enrolled?.modules.flatMap((m) => m.lessons).map((l) => [l.id, l.status] as const),
  );
  /** Số thứ tự của bài trong cả khoá. */
  const order = new Map(
    course.modules.flatMap((m) => m.lessons).map((l, i) => [l.id, i + 1] as const),
  );
  const facts = [
    ["Môn", subjectLine(course)],
    ["Cấp học", course.educationLevel.name],
    ["Ngôn ngữ", course.language && LANGUAGES[course.language]],
    ["Độ khó", DIFFICULTIES[course.difficulty]],
    ["Thời lượng", `${course.lessonCount} bài, khoảng ${duration(course.durationMinutes)}`],
    ["Giáo viên", course.teacher],
    ["Học phí", "Miễn phí"],
  ].filter(([, value]) => value);

  return (
    <article data-khoi={course.educationLevel.code}>
      <title>{`${course.title} - ThayQuyt`}</title>
      <div className="tq-khung tq-dau-khoa mt-5">
        <div>
          <PageHead
            framed
            title={course.title}
            back={{
              to: `${subjectHome(course.subject)}/khoa-hoc`,
              label: `Khoá học ${subjectName(course.subject)}`,
            }}
            lead={course.summary}
          />
          <Enroll course={course} learningState={state} retry={retry} />
        </div>
        <CourseCover
          image={course.cover}
          title={course.title}
          subject={course.subject}
          language={course.language}
        />
      </div>

      <div className="tq-hai-cot">
        <div>
          {course.modules.map((module, m) => (
            <Panel key={module.id} title={`Chương ${m + 1}. ${module.title}`}>
              <ol>
                {module.lessons.map((lesson) => {
                  const done = status.get(lesson.id) === "completed";
                  return (
                    <li key={lesson.id} className="flex items-center gap-4">
                      <LessonMark
                        order={order.get(lesson.id)}
                        done={done}
                        here={lesson.id === enrolled?.nextLessonId}
                      />
                      <span className="min-w-0 flex-1 wrap-anywhere">
                        {status.has(lesson.id) ? (
                          <Link to={lessonUrl(course.id, lesson.id)} className="tq-phu-dong">
                            {lesson.title}
                          </Link>
                        ) : (
                          <span className="font-medium">{lesson.title}</span>
                        )}
                        <span className="block text-sm text-muc-nhat">
                          {LESSON_TYPES[lesson.type]}, {duration(lesson.durationMinutes)}
                        </span>
                      </span>
                      {done && <span className="text-sm font-medium text-la">xong</span>}
                    </li>
                  );
                })}
              </ol>
            </Panel>
          ))}
        </div>
        <aside>
          <Panel title="Về khoá này">
            <dl className="tq-dac-diem py-1.5">
              {facts.map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <p className="border-t border-ke px-5 py-4 whitespace-pre-line wrap-anywhere">
              {course.description}
            </p>
          </Panel>
          <Panel title="Học xong em làm được">
            <div className="grid gap-2.5 px-5 py-4" role="list">
              {course.outcomes.map((o) => (
                <div key={o} role="listitem" className="flex gap-2.5">
                  <span className="mt-0.5 shrink-0 text-la">
                    <ActionIcon name="check" />
                  </span>
                  <span className="min-w-0 wrap-anywhere">{o}</span>
                </div>
              ))}
            </div>
          </Panel>
        </aside>
      </div>
    </article>
  );
}
