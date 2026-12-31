import {
  assessCpp,
  cppCheckpoints,
  cppFoundationSlug,
  cppPath,
  type CppPlacement,
  type Enrollment,
  type Topic,
} from "@thayquyt/contracts";
import { ActionIcon, Button, CodeLines, HealthBar, MenuIcon } from "@thayquyt/ui";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { api } from "../../lib/api.ts";
import { cppProgress } from "../../lib/cpp-path.ts";
import { doneCount, learning, lessonUrl } from "../../lib/learning.ts";
import { TOPICS } from "../../lib/problems.ts";
import { useSession } from "../../lib/session.ts";
import { submittedAt } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { PageHead } from "../../page-head.tsx";
import { ActionLink, PrimaryLink } from "../../primary-link.tsx";
import { TaskFailure, useTask } from "../../task.tsx";

const courses = "/tin-hoc/khoa-hoc";
const loadFoundation = () => api.course(cppFoundationSlug);
const emptyEnrollments = () => Promise.resolve<Enrollment[]>([]);
const noProgress = () => Promise.resolve(null);
const practice = (topic: Topic) => "/tin-hoc/luyen-tap?topic=" + topic + "&language=cpp17";
const total = cppCheckpoints.length;

export function CppPathPage() {
  const session = useSession();
  const signedIn = session.status === "user" && !!session.user.student;
  return (
    <CppPathView
      key={session.status === "user" ? session.user.id : session.status}
      signedIn={signedIn}
    />
  );
}

function CppPathView({ signedIn }: { signedIn: boolean }) {
  const foundation = useLoad(loadFoundation);
  const enrollments = useLoad(signedIn ? learning.enrollments : emptyEnrollments);
  const progress = useLoad(signedIn ? cppProgress.mine : noProgress);
  const mine =
    enrollments.state.status === "ready"
      ? enrollments.state.data.find(({ slug }) => slug === cppFoundationSlug)
      : undefined;
  const stats = progress.state.status === "ready" ? progress.state.data : null;

  return (
    <>
      <title>Lộ trình C++ - ThayQuyt</title>
      <PageHead
        icon="signpost"
        title="Lộ trình C++"
        lead="Học nền tảng, luyện thuật toán rồi làm đề có tính giờ."
        back={{ to: courses, label: "Khoá học Tin học" }}
        actions={
          <a className="tq-nut gap-2" href="#danh-gia-cpp">
            <ActionIcon name="quiz" />
            Đến bài đánh giá
          </a>
        }
      />
      {signedIn && (
        <section aria-labelledby="tien-do-cpp" className="tq-khung my-5 overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 bg-chinh-nhat px-5 py-4">
            <MenuIcon name="code" />
            <h2 id="tien-do-cpp" className="text-lg">
              Tiến độ C++ của em
            </h2>
          </div>
          <div className="px-5 py-4">
            <LoadView state={progress.state} retry={progress.retry} what="tiến độ C++">
              {(data) =>
                data && (
                  <dl className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <dt className="text-sm text-muc-nhat">Bài nền tảng đã học</dt>
                      <dd className="font-semibold">
                        {mine ? (
                          doneCount(mine) + "/" + mine.lessons.length
                        ) : enrollments.state.status === "ready" ? (
                          "Chưa vào khoá"
                        ) : enrollments.state.status === "error" ? (
                          <button
                            className="cursor-pointer text-chinh-dam underline"
                            type="button"
                            onClick={enrollments.retry}
                          >
                            Tải lại tiến độ học
                          </button>
                        ) : (
                          "Đang tải"
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-sm text-muc-nhat">Bài sắp xếp và tìm kiếm đã giải</dt>
                      <dd className="font-semibold">{data.solved} bài bằng C++</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-muc-nhat">Lượt thi thử C++ đã kết thúc</dt>
                      <dd className="font-semibold">{data.finishedTrials} lượt</dd>
                    </div>
                  </dl>
                )
              }
            </LoadView>
          </div>
        </section>
      )}
      <div className="mt-5 grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <ol aria-label="Các chặng học C++" className="grid min-w-0 gap-4">
          <li className="tq-khung p-5">
            <h2 className="flex items-center gap-2 text-xl">
              <MenuIcon name="book" />
              Nền tảng C++
            </h2>
            <p className="mt-2 text-muc-nhat">Từ chương trình đầu tiên đến mảng một chiều.</p>
            <div className="mt-3">
              <LoadView state={foundation.state} retry={foundation.retry} what="khoá C++ nền tảng">
                {(course) => {
                  if (!course)
                    return (
                      <Link to={courses + "?language=cpp&difficulty=basic"}>
                        Xem các khoá C++ cơ bản
                      </Link>
                    );
                  return (
                    <div className="grid gap-3">
                      {mine && <HealthBar done={doneCount(mine)} total={mine.lessons.length} />}
                      <div className="flex flex-wrap gap-2">
                        {mine?.nextLessonId && (
                          <PrimaryLink to={lessonUrl(mine.courseId, mine.nextLessonId)}>
                            Học tiếp
                          </PrimaryLink>
                        )}
                        <ActionLink icon="book" to={"/khoa-hoc/" + course.slug}>
                          Xem khoá học
                        </ActionLink>
                      </div>
                    </div>
                  );
                }}
              </LoadView>
            </div>
          </li>
          <li className="tq-khung p-5">
            <h2 className="flex items-center gap-2 text-xl">
              <MenuIcon name="code" />
              Luyện thuật toán
            </h2>
            <p className="mt-2 text-muc-nhat">
              Sau mảng, luyện sắp xếp và tìm kiếm trước khi chuyển sang các chủ đề nâng cao.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <ActionLink icon="book" to={courses + "?language=cpp&difficulty=intermediate"}>
                Khoá thuật toán
              </ActionLink>
              <ActionLink icon="code" to={practice("sort")}>
                Bài sắp xếp và tìm kiếm
              </ActionLink>
            </div>
          </li>
          <li className="tq-khung p-5">
            <h2 className="flex items-center gap-2 text-xl">
              <MenuIcon name="paper" />
              Luyện đề
            </h2>
            <p className="mt-2 text-muc-nhat">
              Chọn đề thi thử để tập phân bổ thời gian và xem lại bài đã nộp.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <ActionLink icon="code" to="/tin-hoc/luyen-tap?language=cpp17&difficulty=advanced">
                Bài C++ nâng cao
              </ActionLink>
              <ActionLink icon="paper" to="/tin-hoc/de-thi">
                Đề thi và thi thử
              </ActionLink>
            </div>
          </li>
        </ol>
        <Placement signedIn={signedIn} saved={stats?.placement ?? null} onSaved={progress.retry} />
      </div>
    </>
  );
}

export function SavedPlacement({ placement }: { placement: CppPlacement }) {
  return (
    <div className="grid gap-1">
      <p className="font-semibold">
        {placement.score}/{total} câu đúng
      </p>
      <p className="text-sm text-muc-nhat">
        {placement.reviewTopic
          ? "Nên ôn " + TOPICS[placement.reviewTopic].toLowerCase()
          : "Có thể luyện sắp xếp và tìm kiếm"}
      </p>
      <p className="text-sm text-muc-nhat">Lần gần nhất {submittedAt(placement.assessedAt)}</p>
    </div>
  );
}

function Placement({
  signedIn,
  saved,
  onSaved,
}: {
  signedIn: boolean;
  saved: CppPlacement | null;
  onSaved: () => void;
}) {
  const [answers, setAnswers] = useState<number[]>([]);
  const [step, setStep] = useState<number | null>(null);
  const [review, setReview] = useState<CppPlacement | null>(null);
  const result = useRef<HTMLDivElement>(null);
  const question = useRef<HTMLHeadingElement>(null);
  const { busy, failure, run } = useTask();
  const item = step === null ? undefined : cppCheckpoints[step];

  useEffect(() => {
    if (review) result.current?.focus();
    else if (step !== null) question.current?.focus();
  }, [review, step]);

  const start = () => {
    setAnswers([]);
    setReview(null);
    setStep(0);
  };
  const finish = () => {
    if (!signedIn) {
      setReview({ ...assessCpp(answers), assessedAt: new Date().toISOString() });
      return;
    }
    void run(async () => {
      setReview(await cppProgress.save(answers));
      onSaved();
    });
  };

  return (
    <section
      id="danh-gia-cpp"
      aria-labelledby="thu-suc-cpp"
      className="tq-khung min-w-0 scroll-mt-24 overflow-hidden"
    >
      <div className="flex items-center gap-2 bg-nang px-5 py-4">
        <MenuIcon name="quiz" />
        <h2 id="thu-suc-cpp" className="text-xl">
          Đánh giá đầu vào
        </h2>
      </div>
      <div className="p-5">
        {review ? (
          <div ref={result} tabIndex={-1} className="grid gap-4">
            <div className="rounded-md bg-chinh-nhat p-4">
              <SavedPlacement placement={review} />
              {signedIn && <p className="mt-2 text-sm text-la">Đã lưu vào hồ sơ</p>}
            </div>
            <div>
              <ActionLink icon="code" to={practice(review.reviewTopic ?? "sort")}>
                Luyện chủ đề được gợi ý
              </ActionLink>
            </div>
            <details>
              <summary className="min-h-11 cursor-pointer py-2.5 font-semibold">
                Xem giải thích từng câu
              </summary>
              <ul className="grid gap-3">
                {cppCheckpoints.map(({ topic, title, answer, why }, index) => (
                  <li key={topic} className="border-t border-ke pt-2">
                    <p className="font-semibold">{title}</p>
                    <p className="text-sm text-muc-nhat">
                      {answers[index] === answer ? "Đúng. " : "Cần ôn lại. "}
                      {why}
                    </p>
                  </li>
                ))}
              </ul>
            </details>
            <Button variant="secondary" onClick={start}>
              Làm lại
            </Button>
          </div>
        ) : item && step !== null ? (
          <form
            className="grid min-w-0 gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (answers[step] === undefined || busy) return;
              if (step < total - 1) setStep(step + 1);
              else finish();
            }}
          >
            <div>
              <p className="mb-2 text-sm text-muc-nhat">
                Câu {step + 1} trên {total}
              </p>
              <HealthBar done={step + 1} total={total} />
            </div>
            <h3 ref={question} tabIndex={-1} className="text-lg">
              {item.title}
            </h3>
            {item.code ? (
              <>
                <p className="text-sm">Đoạn code in ra gì?</p>
                <div className="tq-dem tq-khung min-w-0 overflow-x-auto">
                  <CodeLines code={item.code} />
                </div>
              </>
            ) : (
              <p>{item.question}</p>
            )}
            <fieldset
              aria-label={item.title}
              disabled={busy}
              className="grid min-w-0 gap-2 sm:grid-cols-2"
            >
              {item.options.map((option, value) => (
                <label
                  key={option}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-ke px-3 has-checked:border-chinh has-checked:bg-chinh-nhat"
                >
                  <input
                    type="radio"
                    name={item.topic}
                    checked={answers[step] === value}
                    onChange={() =>
                      setAnswers((previous) => {
                        const next = [...previous];
                        next[step] = value;
                        return next;
                      })
                    }
                  />
                  {option}
                </label>
              ))}
            </fieldset>
            <TaskFailure failure={failure} />
            <div className="flex flex-wrap justify-between gap-2">
              {step > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => setStep(step - 1)}
                >
                  Quay lại
                </Button>
              )}
              <Button
                type="submit"
                className="ml-auto"
                disabled={busy || answers[step] === undefined}
              >
                {busy
                  ? "Đang lưu"
                  : step < total - 1
                    ? "Câu tiếp"
                    : signedIn
                      ? "Lưu kết quả"
                      : "Xem kết quả"}
              </Button>
            </div>
          </form>
        ) : (
          <div className="grid gap-4">
            {saved ? (
              <SavedPlacement placement={saved} />
            ) : (
              <p className="text-muc-nhat">Trả lời 5 câu để biết chủ đề nên học hoặc ôn trước.</p>
            )}
            {!signedIn && (
              <p className="text-sm text-muc-nhat">
                Làm thử ngay, hoặc{" "}
                <Link to="/dang-nhap" state={{ from: cppPath }}>
                  đăng nhập
                </Link>{" "}
                để lưu kết quả vào hồ sơ.
              </p>
            )}
            <Button className="justify-self-start" onClick={start}>
              {saved ? "Làm lại bài đánh giá" : "Bắt đầu đánh giá"}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
