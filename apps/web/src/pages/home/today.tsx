import {
  DAILY_GOALS,
  type Enrollment,
  type Mission,
  type Progress,
  type Me,
} from "@thayquyt/contracts";
import { HealthBar, Icon, Quyt } from "@thayquyt/ui";
import { useState } from "react";
import { Link } from "react-router";
import { doneCount, learning, lessonUrl } from "../../lib/learning.ts";
import { progress } from "../../lib/progress.ts";
import { useLoad } from "../../lib/use-load.ts";
import { Panel } from "../../panel.tsx";
import { ActionLink, PrimaryLink } from "../../primary-link.tsx";
import { RatingMark } from "../../rating-mark.tsx";
import { TaskFailure, useTask } from "../../task.tsx";

// Trang chủ có phần mở đầu riêng, không dùng đầu trang chung. soi-bo-qua: h1

/** Đầu trang chủ của học sinh: bài kế tiếp, mục tiêu hôm nay và cành quýt 14 ngày. */
export function Today({ user, mine }: { user: Me; mine: Progress | null }) {
  const { student, displayName } = user;
  return (
    <section aria-label="Hôm nay" className="tq-hom-nay">
      <div className="flex flex-col">
        <div className="flex items-center gap-4">
          {student && <Quyt color={student.bugColor} size={64} />}
          <div className="min-w-0">
            <h1 className="text-2xl wrap-anywhere sm:text-3xl">
              Chào {displayName.trim().split(/\s+/).at(-1)}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              {student?.publicNickname && (
                <span className="text-muc-nhat wrap-anywhere">{student.publicNickname}</span>
              )}
              {mine && <RatingMark value={mine.ratings[0]?.after ?? null} named />}
            </p>
          </div>
        </div>
        <Study />
      </div>
      <div>{mine ? <Garden initial={mine} /> : <div className="min-h-60" />}</div>
    </section>
  );
}

function Study() {
  const { state } = useLoad(learning.enrollments);
  if (state.status === "loading") return <div className="min-h-40" />;
  if (state.status === "error") {
    return (
      <p className="mt-5">
        Chưa tải được bài đang học. <Link to="/hoc">Mở trang Đang học</Link>
      </p>
    );
  }
  const list = state.data;
  const current = list.find((e) => e.nextLessonId !== null);
  if (current) return <NextLesson course={current} />;
  return (
    <div className="mt-auto pt-6">
      <p className="mb-4 text-lg">
        {list.length === 0
          ? "Em chưa vào khoá nào. Chọn một khoá là bắt đầu được ngay."
          : "Em đã học hết bài trong các khoá của mình."}
      </p>
      <PrimaryLink to="/khoa-hoc">{list.length === 0 ? "Chọn khoá" : "Chọn khoá mới"}</PrimaryLink>
    </div>
  );
}

function NextLesson({ course }: { course: Enrollment }) {
  const { courseId, title, lessons, nextLessonId } = course;
  const next = lessons.find((l) => l.id === nextLessonId);
  if (!next) return null;
  const done = doneCount(course);
  return (
    <div className="mt-auto pt-6">
      <p className="text-sm text-muc-nhat">Bài tiếp theo của em</p>
      <p className="mt-0.5 text-xl font-semibold wrap-anywhere">{next.title}</p>
      <p className="mt-1 mb-3 text-sm text-muc-nhat wrap-anywhere">
        {title}, xong {done} trên {lessons.length} bài
      </p>
      <HealthBar done={done} total={lessons.length} />
      <p className="mt-5 flex flex-wrap items-center gap-3">
        <PrimaryLink to={lessonUrl(courseId, next.id)}>
          {done === 0 && next.status === "not_started" ? "Bắt đầu học" : "Học tiếp"}
        </PrimaryLink>
        <ActionLink icon="book" to={`/khoa-hoc/${course.slug}`}>
          Xem mục lục
        </ActionLink>
      </p>
    </div>
  );
}

/** Mục tiêu trong ngày, chuỗi ngày và cành quýt. Nghỉ một hôm thì chỉ đếm lại, kỷ lục vẫn giữ. */
function Garden({ initial }: { initial: Progress }) {
  const [mine, setMine] = useState(initial);
  const { busy, failure, run } = useTask();
  const { goal, streak, bestStreak, days } = mine;
  const today = days.at(-1)?.count ?? 0;
  const reached = today >= goal;
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <h2 className="text-lg">
            {reached ? "Xong mục tiêu hôm nay" : `Hôm nay: ${today} trên ${goal} việc`}
          </h2>
          <p className="text-sm text-muc-nhat">
            {reached
              ? `Em đã làm ${today} việc. Muốn làm thêm thì cứ làm.`
              : "Học xong một bài hay giải đúng một bài code là một việc."}
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          Mỗi ngày
          <select
            className="tq-o-nhap w-auto"
            value={goal}
            disabled={busy}
            onChange={(e) =>
              void run(async () => setMine(await progress.saveGoal(Number(e.target.value))))
            }
          >
            {DAILY_GOALS.map((n) => (
              <option key={n} value={n}>
                {n} việc
              </option>
            ))}
          </select>
        </label>
      </div>
      <TaskFailure failure={failure} />
      <Branch days={days} goal={goal} />
      <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-2">
        <Figure label="Chuỗi ngày" value={streak} />
        <Figure label="Dài nhất từng có" value={bestStreak} />
        <Figure
          label="Trong 14 ngày"
          value={days.reduce((sum, d) => sum + d.count, 0)}
          unit="việc"
        />
      </dl>
    </>
  );
}

function Figure({ label, value, unit = "ngày" }: { label: string; value: number; unit?: string }) {
  return (
    <div>
      <dt className="text-sm text-muc-nhat">{label}</dt>
      <dd className="font-semibold">
        <span className="text-3xl tabular-nums">{value}</span> {unit}
      </dd>
    </div>
  );
}

const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const weekday = (day: string) => WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()];
const shortDay = (day: string) => `${Number(day.slice(8))}/${Number(day.slice(5, 7))}`;

function Branch({ days, goal }: Pick<Progress, "days" | "goal">) {
  return (
    <ol aria-label="14 ngày gần đây" className="tq-canh-quyt mt-5">
      {days.map(({ day, count }, i) => {
        const last = i === days.length - 1;
        return (
          <li key={day} title={`${weekday(day)} ${shortDay(day)}: ${count} việc`}>
            <Fruit state={count >= goal ? "ripe" : count > 0 ? "green" : "bud"} />
            <span aria-hidden="true">{last ? "Nay" : weekday(day)}</span>
            <span className="sr-only">
              {last ? "Hôm nay" : `${weekday(day)} ${shortDay(day)}`}: {count} việc
            </span>
          </li>
        );
      })}
    </ol>
  );
}

const SKINS = { ripe: ["#ff8a1f", "#c24e00"], green: ["#a8cf5a", "#5f8522"] } as const;

/** Quả chín: đủ mục tiêu. Quả xanh: có làm. Nụ: ngày nghỉ. */
function Fruit({ state }: { state: "ripe" | "green" | "bud" }) {
  if (state === "bud") {
    return (
      <svg viewBox="0 0 40 46" width="40" height="46" aria-hidden="true">
        <path d="M20 0v9" stroke="#8a6a45" strokeWidth="2.5" />
        <circle cx="20" cy="13" r="4.5" fill="#dfe8cf" stroke="#9aae7c" strokeWidth="1.5" />
      </svg>
    );
  }
  const [skin, edge] = SKINS[state];
  const r = state === "ripe" ? 14 : 10;
  return (
    <svg viewBox="0 0 40 46" width="40" height="46" aria-hidden="true">
      <path d="M20 0v14" stroke="#8a6a45" strokeWidth="2.5" />
      <ellipse cx="20" cy={13 + r} rx={r * 1.08} ry={r} fill={skin} stroke={edge} strokeWidth="2" />
      <path
        d="M20 13c3-6 9-7 13-5-2 5-8 7-13 5z"
        fill="#4e9a3a"
        stroke="#2f6b22"
        strokeWidth="1.5"
      />
    </svg>
  );
}

const PERIODS: Record<Mission["period"], { title: string; end: string }> = {
  week: { title: "Tuần này", end: "Chủ nhật" },
  month: { title: "Tháng này", end: "cuối tháng" },
};

/** Tới mốc là XP tự cộng, không phải bấm nhận. */
export function Missions({ list }: { list: Mission[] }) {
  return (
    <Panel title="Nhiệm vụ" more={{ to: "/thanh-tich", label: "Điểm của em" }}>
      <div className="grid gap-x-10 gap-y-6 p-5 md:grid-cols-2">
        {list.map((mission) => (
          <Track key={mission.period} mission={mission} />
        ))}
      </div>
    </Panel>
  );
}

function Track({ mission: { period, done, steps } }: { mission: Mission }) {
  const { title, end } = PERIODS[period];
  const next = steps.find((s) => s.need > done);
  return (
    <section aria-label={`Nhiệm vụ ${title.toLowerCase()}`}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
        <h3>{title}</h3>
        <p className="text-sm text-muc-nhat">
          {next
            ? `Thêm ${next.need - done} việc trước ${end} là được ${next.xp} XP`
            : `Đủ mọi mốc với ${done} việc`}
        </p>
      </div>
      <ol className="tq-chang">
        {steps.map(({ need, xp }, i) => {
          const from = steps[i - 1]?.need ?? 0;
          const part = Math.min(1, Math.max(0, (done - from) / (need - from)));
          return (
            <li key={need} data-xong={done >= need || undefined}>
              <i aria-hidden="true" style={{ width: `${part * 100}%` }} />
              <span className="tq-chang-moc">
                {done >= need ? <Icon name="check" /> : need}
                {done >= need && <span className="sr-only">Đã xong {need}</span>}
                <span className="sr-only"> việc</span>
              </span>
              <span className="tabular-nums text-muc-nhat">+{xp} XP</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
