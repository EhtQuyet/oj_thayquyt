import type { CourseDetail } from "@thayquyt/contracts";
import { useCallback } from "react";
import { Link, useParams } from "react-router";
import { Band } from "../../band.tsx";
import { CourseCover } from "../../course-cover.tsx";
import { api } from "../../lib/api.ts";
import { DIFFICULTIES, duration, LANGUAGES, LESSON_TYPES } from "../../lib/course-labels.ts";
import { learning, lessonUrl } from "../../lib/learning.ts";
import { useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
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
    <Band className="py-10">
      <h1 className="text-4xl">Không có khoá học này</h1>
      <p className="mt-3">
        Có thể khoá đã được cất đi hoặc đường dẫn bị gõ sai.{" "}
        <Link to="/khoa-hoc">Xem các khoá đang mở</Link>
      </p>
    </Band>
  );
}

const noOne = () => Promise.resolve(null);

function Course({ course, signedIn }: { course: CourseDetail; signedIn: boolean }) {
  const mine = useCallback(() => learning.course(course.id), [course.id]);
  const { state, retry } = useLoad(signedIn ? mine : noOne);
  const enrolled = signedIn && state.status === "ready" ? state.data : null;
  const status = new Map(
    enrolled?.modules.flatMap((m) => m.lessons).map((l) => [l.id, l.status] as const),
  );
  const facts = [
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
      <Band className="pt-4 pb-10">
        <Link to="/khoa-hoc" className="inline-flex min-h-11 items-center">
          Kệ khoá học
        </Link>
        <div className="mt-2 grid items-start gap-x-10 md:grid-cols-[15rem_minmax(0,1fr)]">
          <div aria-hidden="true" className="max-md:hidden">
            <CourseCover title={course.title} language={course.language} />
          </div>
          <div className="min-w-0">
            <h1 className="text-4xl wrap-anywhere">{course.title}</h1>
            <p className="mt-3 max-w-[68ch] text-lg">{course.summary}</p>
            <div className="mt-6">
              <Enroll course={course} learningState={state} retry={retry} />
            </div>
          </div>
        </div>
        <dl className="tq-khung tq-o-nho mt-8">
          {facts.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </Band>

      <div className="grid gap-x-16 gap-y-10 pt-10 lg:grid-cols-2">
        <div className="max-w-[68ch] min-w-0">
          <h2 className="text-2xl">Học xong em làm được</h2>
          <ul className="mt-3 list-disc pl-5">
            {course.outcomes.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
          <h2 className="mt-8 text-2xl">Giới thiệu</h2>
          <p className="tq-doc mt-3 whitespace-pre-line wrap-anywhere">{course.description}</p>
        </div>
        <div className="min-w-0">
          <h2 className="text-2xl">Nội dung</h2>
          {course.modules.map((module, m) => (
            <section key={module.id} className="mt-6">
              <h3 className="text-xl wrap-anywhere">
                Chương {m + 1}. {module.title}
              </h3>
              <ol className="mt-2 border-t border-ke">
                {module.lessons.map((lesson) => (
                  <li
                    key={lesson.id}
                    className="flex justify-between gap-4 border-b border-ke py-2"
                  >
                    <span className="wrap-anywhere">
                      {status.has(lesson.id) ? (
                        <Link to={lessonUrl(course.id, lesson.id)}>{lesson.title}</Link>
                      ) : (
                        lesson.title
                      )}
                      {status.get(lesson.id) === "completed" && (
                        <span className="ml-2 text-sm text-la">xong</span>
                      )}
                    </span>
                    <span className="shrink-0 text-sm text-muc-nhat">
                      {LESSON_TYPES[lesson.type]}, {duration(lesson.durationMinutes)}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      </div>
    </article>
  );
}
