import type { CourseDetail } from "@thayquyt/contracts";
import { Icon } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link, useParams } from "react-router";
import { coverArt } from "../../course-cover.tsx";
import { api } from "../../lib/api.ts";
import { DIFFICULTIES, duration, LANGUAGES, LESSON_TYPES } from "../../lib/course-labels.ts";
import { learning, lessonUrl } from "../../lib/learning.ts";
import { useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { NotHere } from "../../not-here.tsx";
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
      <PageHead
        title={course.title}
        back={{ to: "/khoa-hoc", label: "Kệ khoá học" }}
        lead={course.summary}
        art={coverArt(course.slug, course.language)}
      >
        <div className="mt-5">
          <Enroll course={course} learningState={state} retry={retry} />
        </div>
      </PageHead>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <section aria-labelledby="noi-dung" className="tq-khung min-w-0 p-5 sm:p-6">
          <h2 id="noi-dung" className="text-2xl">
            Nội dung
          </h2>
          {course.modules.map((module, m) => (
            <section key={module.id} className="mt-5">
              <h3 className="text-lg wrap-anywhere">
                Chương {m + 1}. {module.title}
              </h3>
              <ol className="tq-ds mt-2">
                {module.lessons.map((lesson) => {
                  const done = status.get(lesson.id) === "completed";
                  return (
                    <li key={lesson.id} className="flex items-center gap-4">
                      <span className="tq-o-lam shrink-0" data-lam={done ? "xong" : "so"}>
                        {done ? <Icon name="check" /> : order.get(lesson.id)}
                      </span>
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
            </section>
          ))}
        </section>
        <div className="grid min-w-0 gap-5 max-lg:order-first">
          <dl className="tq-khung tq-dac-diem">
            {facts.map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <section aria-labelledby="lam-duoc" className="tq-khung p-5">
            <h2 id="lam-duoc" className="text-lg">
              Học xong em làm được
            </h2>
            <ul className="mt-3 grid gap-2.5">
              {course.outcomes.map((o) => (
                <li key={o} className="flex gap-2.5">
                  <span className="mt-0.5 shrink-0 text-la">
                    <Icon name="check" />
                  </span>
                  <span className="min-w-0 wrap-anywhere">{o}</span>
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="gioi-thieu" className="tq-khung p-5">
            <h2 id="gioi-thieu" className="text-lg">
              Giới thiệu
            </h2>
            <p className="mt-2 whitespace-pre-line wrap-anywhere">{course.description}</p>
          </section>
        </div>
      </div>
    </article>
  );
}
