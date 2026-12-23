import type { Enrollment, RoleCode } from "@thayquyt/contracts";
import { HealthBar } from "@thayquyt/ui";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Band } from "../../band.tsx";
import { deskHome, deskTasks } from "../../desk-nav.tsx";
import { achievements } from "../../lib/achievements.ts";
import { doneCount, learning, lessonUrl } from "../../lib/learning.ts";
import { useDesk } from "../../lib/desk.ts";
import { isAuthor } from "../../lib/teaching.ts";
import { useLoad } from "../../lib/use-load.ts";
import { PrimaryLink } from "../../primary-link.tsx";
import { Podium } from "../achievements/podium.tsx";
import { JudgeMachine } from "./judge-machine.tsx";

const SPLIT = "grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]";

export function GuestHero() {
  return (
    <Band className="tq-dem">
      <div className={`${SPLIT} pt-10 lg:pt-14`}>
        <div className="lg:self-center lg:pb-14">
          <h1 className="text-5xl sm:text-6xl 2xl:text-7xl">
            <span className="block">Viết code,</span> <span className="block">nộp thử,</span>{" "}
            <span className="inline-block rounded-md bg-nang px-3 text-(--tren-quyt)">bắt bọ</span>
          </h1>
          <p className="mt-6 max-w-prose text-lg">
            ThayQuyt là chỗ học Scratch, C++ và Python miễn phí cho học sinh từ tiểu học tới THPT.
            Code sai thì có một con bọ ló ra và chỉ chỗ để em sửa.
          </p>
          <p className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <PrimaryLink to="/dang-ky">Tạo tài khoản</PrimaryLink>
            <Link to="/khoa-hoc" className="inline-flex min-h-11 items-center">
              Xem các khoá học
            </Link>
          </p>
        </div>
        <JudgeMachine />
      </div>
    </Band>
  );
}

/** Người đã đăng nhập: bên trái là việc của mình, bên phải là bục xếp hạng tuần này. */
function OwnHero({ children }: { children: ReactNode }) {
  return (
    <Band className="tq-dem">
      <div className={`${SPLIT} min-h-104 pt-10`}>
        <div className="min-w-0 lg:self-center lg:pb-10">{children}</div>
        <TopThree />
      </div>
    </Band>
  );
}

const thisWeek = () => achievements.leaderboard(new URLSearchParams());

function TopThree() {
  const { state } = useLoad(thisWeek);
  const board = state.status === "ready" ? state.data : null;
  return (
    <section aria-labelledby="dan-dau" className="flex min-w-0 flex-col">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6">
        <h2 id="dan-dau" className="text-2xl">
          Dẫn đầu tuần này
        </h2>
        <Link to="/thanh-tich/bang-xep-hang" className="inline-flex min-h-11 items-center">
          {board?.me ? `Em đang ở hạng ${board.me.rank}, xem cả bảng` : "Xem cả bảng"}
        </Link>
      </div>
      <div className="mt-auto">
        {board && board.rows.length > 0 && <Podium rows={board.rows} />}
        {board?.rows.length === 0 && (
          <p className="pb-10">Tuần này bục còn trống. Có XP trước là đứng trước.</p>
        )}
      </div>
    </section>
  );
}

export function StudentHero({ name }: { name: string }) {
  const { state } = useLoad(learning.enrollments);
  const list = state.status === "ready" ? state.data : null;
  const current = list?.find((e) => e.nextLessonId !== null);
  return (
    <OwnHero>
      <h1 className="text-5xl wrap-anywhere xl:text-6xl">Chào {name.trim().split(/\s+/).at(-1)}</h1>
      {current && <NextLesson course={current} />}
      {list && !current && (
        <>
          <p className="mt-4 mb-6 text-lg">
            {list.length === 0
              ? "Em chưa vào khoá nào. Chọn một khoá là bắt đầu được ngay."
              : "Em đã học hết bài trong các khoá của mình."}
          </p>
          <PrimaryLink to="/khoa-hoc">
            {list.length === 0 ? "Chọn khoá" : "Chọn khoá mới"}
          </PrimaryLink>
        </>
      )}
      {state.status === "error" && (
        <p className="mt-4">
          Chưa tải được bài đang học. <Link to="/hoc">Mở trang Đang học</Link>
        </p>
      )}
    </OwnHero>
  );
}

function NextLesson({ course }: { course: Enrollment }) {
  const { courseId, title, lessons, nextLessonId } = course;
  const next = lessons.find((l) => l.id === nextLessonId);
  if (!next) return null;
  const done = doneCount(course);
  return (
    <>
      <p className="mt-6 text-muc-nhat">Bài tiếp theo của em</p>
      <p className="mt-1 font-tieu text-2xl font-semibold wrap-anywhere">{next.title}</p>
      <p className="mt-1 mb-4 wrap-anywhere">
        {title}, xong {done} trên {lessons.length} bài
      </p>
      <div className="max-w-md">
        <HealthBar done={done} total={lessons.length} />
      </div>
      <p className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
        <PrimaryLink to={lessonUrl(courseId, next.id)}>
          {done === 0 && next.status === "not_started" ? "Bắt đầu học" : "Học tiếp"}
        </PrimaryLink>
        <Link to="/luyen-tap" className="inline-flex min-h-11 items-center">
          Giải một bài code
        </Link>
      </p>
    </>
  );
}

export function StaffHero({ name, roles }: { name: string; roles: RoleCode[] }) {
  const author = isAuthor(roles);
  const desk = useDesk(author ? "/" : null);
  const tasks = desk ? deskTasks(roles, desk) : [];
  return (
    <OwnHero>
      <h1 className="text-4xl wrap-anywhere sm:text-5xl">Chào {name}</h1>
      {author && (
        <div className="mt-6 min-h-20">
          {tasks.length > 0 && (
            <ul className="max-w-md border-t border-ke">
              {tasks.map(({ to, count, waiting }) => (
                <li key={to} className="border-b border-ke">
                  <Link to={to} className="flex min-h-12 items-center gap-4">
                    <b className="w-10 text-right font-tieu text-2xl font-semibold text-nang">
                      {count}
                    </b>
                    {waiting}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {desk && tasks.length === 0 && (
            <p className="text-lg">Không có bài nào chờ chấm hay chờ duyệt.</p>
          )}
        </div>
      )}
      <p className="mt-7">
        <PrimaryLink to={deskHome(roles) ?? "/"}>Vào khu quản lý</PrimaryLink>
      </p>
    </OwnHero>
  );
}
