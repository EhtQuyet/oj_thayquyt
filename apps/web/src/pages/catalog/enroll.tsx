import type { CourseDetail, LearningCourse } from "@thayquyt/contracts";
import { Button, HealthBar } from "@thayquyt/ui";
import { Link, useLocation, useNavigate } from "react-router";
import { learning, lessonUrl } from "../../lib/learning.ts";
import { restoreSession, useSession } from "../../lib/session.ts";
import type { LoadState } from "../../lib/use-load.ts";
import { PrimaryLink } from "../../primary-link.tsx";
import { TaskFailure, useTask } from "../../task.tsx";

/** Lối vào học. Khách đăng nhập xong sẽ quay lại đúng khoá này. */
export function Enroll({
  course,
  learningState,
  retry,
}: {
  course: CourseDetail;
  learningState: LoadState<LearningCourse | null>;
  retry: () => void;
}) {
  const session = useSession();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { busy, failure, run } = useTask();

  if (session.status === "guest") {
    const state = { from: pathname };
    return (
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <PrimaryLink to="/dang-nhap" state={state}>
          Đăng nhập để học
        </PrimaryLink>
        <span>
          Chưa có tài khoản?{" "}
          <Link to="/dang-ky" state={state}>
            Tạo tài khoản
          </Link>
        </span>
      </div>
    );
  }
  if (session.status === "error" || learningState.status === "error") {
    return (
      <div role="alert">
        <p className="mb-3">Chưa xem được em đã học tới đâu. Kiểm tra mạng rồi thử lại.</p>
        <Button
          variant="secondary"
          onClick={() => (session.status === "error" ? void restoreSession() : retry())}
        >
          Tải lại
        </Button>
      </div>
    );
  }
  if (session.status === "loading" || learningState.status === "loading") {
    return (
      <p role="status" className="flex min-h-11 items-center text-muc-nhat">
        Đang xem em học tới đâu
      </p>
    );
  }

  const mine = learningState.data;
  if (!mine) {
    return (
      <div>
        <Button
          disabled={busy}
          onClick={() =>
            void run(async () => {
              const { nextLessonId } = await learning.enroll(course.id);
              await navigate(nextLessonId ? lessonUrl(course.id, nextLessonId) : "/hoc");
            })
          }
        >
          {busy ? "Đang vào" : "Vào học miễn phí"}
        </Button>
        <TaskFailure failure={failure} />
      </div>
    );
  }
  const all = mine.modules.flatMap((m) => m.lessons);
  const done = all.filter((l) => l.status === "completed").length;
  return (
    <div className="grid max-w-md gap-4">
      <HealthBar done={done} total={all.length} />
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {mine.nextLessonId && (
          <PrimaryLink to={lessonUrl(course.id, mine.nextLessonId)}>Học tiếp</PrimaryLink>
        )}
        <span>
          {mine.nextLessonId
            ? `Xong ${done} trên ${all.length} bài`
            : `Em đã xong cả ${all.length} bài. Bấm vào tên bài để xem lại.`}
        </span>
      </div>
    </div>
  );
}
