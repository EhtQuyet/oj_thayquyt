import {
  type Achievements,
  CODING_SUBJECT,
  DAILY_GOALS,
  type Me,
  type Mission,
  type NextProblem,
  type Progress,
  tierOf,
  type TriedProblem,
  type XpEntry,
} from "@thayquyt/contracts";
import { Button, HealthBar, Icon } from "@thayquyt/ui";
import { type ReactNode, useCallback, useState } from "react";
import { Link } from "react-router";
import { Face } from "../../face.tsx";
import { SOURCES, xpText } from "../../lib/achievements.ts";
import { doneCount, learning, lessonUrl } from "../../lib/learning.ts";
import { practice, TOPICS } from "../../lib/problems.ts";
import { progress } from "../../lib/progress.ts";
import { ago } from "../../lib/time.ts";
import { type LoadState, useLoad } from "../../lib/use-load.ts";
import { Panel } from "../../panel.tsx";
import { ActionLink, PrimaryLink } from "../../primary-link.tsx";
import { TaskFailure, useTask } from "../../task.tsx";
import { DifficultyMark } from "../practice/difficulty.tsx";
import { nextReason } from "../practice/next-up.tsx";

// Trang chủ có phần mở đầu riêng, không dùng đầu trang chung. soi-bo-qua: h1

/** Một hàng gọn ở đầu trang: em là ai và đang tới đâu. */
export function Welcome({
  user,
  mine,
  points,
  solved,
}: {
  user: Me;
  mine: Progress | null;
  points: Achievements | null;
  /** Số bài code đã giải; null khi chưa tải xong. */
  solved: number | null;
}) {
  const { student, displayName } = user;
  const rating = mine?.ratings[0]?.after ?? null;
  return (
    <section aria-label="Em đang tới đâu" className="tq-chao">
      <div className="flex min-w-0 items-center gap-3.5">
        {student && (
          <Face photo={user.avatar} color={student.bugColor} name={displayName} size={48} />
        )}
        <div className="min-w-0">
          <h1 className="text-2xl wrap-anywhere">Chào {displayName.trim().split(/\s+/).at(-1)}</h1>
          {student?.publicNickname && (
            <p className="text-sm text-muc-nhat wrap-anywhere">{student.publicNickname}</p>
          )}
        </div>
      </div>
      <dl>
        <Figure
          label="Chuỗi ngày"
          value={mine && `${mine.streak} ngày`}
          note={mine && `Dài nhất ${mine.bestStreak} ngày`}
        />
        <Figure label="Bài code đã giải" value={solved} note="trong kho luyện tập" />
        <Figure
          label="XP tuần này"
          value={points?.week}
          note={points && `Tất cả ${xpText(points.total)}`}
        />
        <Figure
          label="Rating"
          value={mine && (rating ?? "Chưa có")}
          note={mine && (rating === null ? "Thi một contest là có" : tierOf(rating).name)}
        />
      </dl>
    </section>
  );
}

/** Một con số của `.tq-chao`. */
export function Figure({
  label,
  value,
  note,
}: {
  label: string;
  value: ReactNode;
  note: ReactNode;
}) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value ?? "…"}</dd>
      <dd>{note ?? "\u00a0"}</dd>
    </div>
  );
}

function Door({
  label,
  title,
  children,
  action,
}: {
  label: string;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section aria-label={label} className="tq-khung flex min-h-44 min-w-0 flex-col p-5">
      <p className="text-sm text-muc-nhat">{label}</p>
      {title && <h2 className="mt-0.5 text-xl wrap-anywhere">{title}</h2>}
      {children}
      {action && <div className="mt-auto flex flex-wrap items-center gap-3 pt-4">{action}</div>}
    </section>
  );
}

const STUDY = "Học tiếp trong khoá";

export function Study() {
  const { state, retry } = useLoad(learning.enrollments);
  if (state.status === "loading") return <Door label={STUDY} />;
  if (state.status === "error") {
    return (
      <Door
        label={STUDY}
        action={
          <Button variant="secondary" onClick={retry}>
            Thử lại
          </Button>
        }
      >
        <p className="mt-2" role="alert">
          Chưa tải được bài đang học.
        </p>
      </Door>
    );
  }
  const list = state.data.filter((e) => e.subject === CODING_SUBJECT);
  const course = list.find((e) => e.nextLessonId !== null);
  const lesson = course?.lessons.find((l) => l.id === course.nextLessonId);
  if (!course || !lesson) {
    const none = list.length === 0;
    return (
      <Door
        label={STUDY}
        title={none ? "Em chưa vào khoá nào" : "Em đã học hết bài"}
        action={
          <>
            <PrimaryLink to="/tin-hoc/khoa-hoc">{none ? "Chọn khoá" : "Chọn khoá mới"}</PrimaryLink>
            <ActionLink icon="signpost" to="/tin-hoc/lo-trinh-cpp">
              Lộ trình C++
            </ActionLink>
          </>
        }
      >
        <p className="mt-1 text-muc-nhat">
          {none ? "Chọn một khoá là bắt đầu được ngay." : "Các khoá của em không còn bài nào dở."}
        </p>
      </Door>
    );
  }
  const done = doneCount(course);
  const total = course.lessons.length;
  return (
    <Door
      label={STUDY}
      title={lesson.title}
      action={
        <>
          <PrimaryLink to={lessonUrl(course.courseId, lesson.id)}>
            {done === 0 && lesson.status === "not_started" ? "Bắt đầu học" : "Học tiếp"}
          </PrimaryLink>
          <ActionLink icon="book" to={`/khoa-hoc/${course.slug}`}>
            Xem mục lục
          </ActionLink>
        </>
      }
    >
      <p className="mt-1 mb-2.5 flex justify-between gap-4 text-sm text-muc-nhat">
        <span className="min-w-0 wrap-anywhere">{course.title}</span>
        <span className="shrink-0 tabular-nums">
          Xong {done} trên {total} bài
        </span>
      </p>
      <HealthBar done={done} total={total} />
    </Door>
  );
}

const SOLVE = "Luyện code tiếp";

/** Một bài code hợp sức: bài đang dở trước, rồi tới bài kế trong lộ trình. */
export function Solve({ next }: { next: LoadState<NextProblem | null> }) {
  if (next.status === "loading") return <Door label={SOLVE} />;
  const problem = next.status === "ready" ? next.data : null;
  if (!problem) {
    return (
      <Door
        label={SOLVE}
        title={next.status === "ready" ? "Em đã giải hết các bài đang mở" : "Kho bài luyện tập"}
        action={
          <ActionLink icon="code" to="/tin-hoc/luyen-tap">
            Mở kho bài
          </ActionLink>
        }
      />
    );
  }
  return (
    <Door
      label={SOLVE}
      title={problem.title}
      action={
        <>
          <ActionLink icon="code" to={`/tin-hoc/luyen-tap/${problem.slug}`}>
            {problem.why === "unfinished" ? "Làm tiếp" : "Làm bài này"}
          </ActionLink>
        </>
      }
    >
      <p className="mt-1 text-sm text-muc-nhat">{nextReason(problem)}</p>
      <p className="mt-2">
        <DifficultyMark difficulty={problem.difficulty} />
      </p>
    </Door>
  );
}

/** Mục tiêu trong ngày và hai tuần gần đây. Nghỉ một hôm thì chỉ đếm lại, kỷ lục vẫn giữ. */
export function Goal({ initial }: { initial: Progress }) {
  const [mine, setMine] = useState(initial);
  const { busy, failure, run } = useTask();
  const { goal, days } = mine;
  const today = days.at(-1)?.count ?? 0;
  const reached = today >= goal;
  return (
    <Panel title={reached ? "Xong mục tiêu hôm nay" : `Hôm nay: ${today} trên ${goal} việc`}>
      <div className="p-5">
        <p className="text-sm text-muc-nhat">
          {reached
            ? `Em đã làm ${today} việc. Muốn làm thêm thì cứ làm.`
            : "Học xong một bài, giải đúng một bài code hay đúng từ nửa bộ trắc nghiệm là một việc."}
        </p>
        <Fortnight days={days} goal={goal} />
        <TaskFailure failure={failure} />
        <label className="mt-4 flex items-center justify-between gap-3 text-sm">
          Mục tiêu mỗi ngày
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
    </Panel>
  );
}

const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const weekday = (day: string) => WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()];
const shortDay = (day: string) => `${Number(day.slice(8))}/${Number(day.slice(5, 7))}`;

/** Hai hàng, mỗi hàng một tuần, nên cùng cột là cùng thứ. Ô có viền là hôm nay. Ô đậm: đủ mục tiêu; ô nhạt: có làm. */
function Fortnight({ days, goal }: Pick<Progress, "days" | "goal">) {
  return (
    <div className="tq-hai-tuan">
      <div aria-hidden="true">
        {days.slice(-7).map(({ day }) => (
          <span key={day}>{weekday(day)}</span>
        ))}
      </div>
      <ol aria-label="14 ngày gần đây">
        {days.map(({ day, count }, i) => {
          const today = i === days.length - 1;
          const name = `${today ? "Hôm nay, " : ""}${weekday(day)} ${shortDay(day)}`;
          return (
            <li
              key={day}
              title={`${name}: ${count} việc`}
              data-nay={today || undefined}
              data-muc={count >= goal ? "du" : count > 0 ? "co" : undefined}
            >
              <span className="sr-only">{name}: </span>
              {count}
              <span className="sr-only"> việc</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const SUGGESTED = 4;
const LEVELS = ["basic", "intermediate", "advanced"];

/** Bài em chưa đụng tới: cùng chủ đề với bài kế tiếp trước, thiếu thì lấy bài dễ trong kho. */
async function suggest(next: NextProblem, tried: TriedProblem[]) {
  const known = new Set([next.slug, ...tried.map((p) => p.slug)]);
  const fresh = async (query: Record<string, string>) => {
    const { data } = await practice.list(new URLSearchParams(query));
    return data
      .filter((p) => !known.has(p.slug))
      .sort((a, b) => LEVELS.indexOf(a.difficulty) - LEVELS.indexOf(b.difficulty));
  };
  const found = next.topic ? await fresh({ topic: next.topic }) : [];
  for (const { slug } of found) known.add(slug);
  if (found.length < SUGGESTED) found.push(...(await fresh({})));
  return found.slice(0, SUGGESTED);
}

export function Suggested({ next, tried }: { next: NextProblem; tried: TriedProblem[] }) {
  const load = useCallback(() => suggest(next, tried), [next, tried]);
  const { state } = useLoad(load);
  if (state.status !== "ready" || state.data.length === 0) return null;
  return (
    <Panel title="Bài nên thử" more={{ to: "/tin-hoc/luyen-tap", label: "Cả kho bài" }}>
      <ul>
        {state.data.map(({ slug, title, topics, difficulty }) => (
          <li key={slug} className="flex flex-wrap items-center justify-between gap-x-5">
            <div className="min-w-0">
              <Link to={`/tin-hoc/luyen-tap/${slug}`} className="tq-phu-dong wrap-anywhere">
                {title}
              </Link>
              <p className="text-sm text-muc-nhat">{topics.map((t) => TOPICS[t]).join(", ")}</p>
            </div>
            <span className="sm:w-28">
              <DifficultyMark difficulty={difficulty} />
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const ENTRIES = 5;

/** Những việc vừa được tính điểm, lấy từ sổ XP. */
export function Activity({ entries }: { entries: XpEntry[] }) {
  const [now] = useState(() => Date.now());
  if (entries.length === 0) return null;
  return (
    <Panel title="Em vừa làm" more={{ to: "/tin-hoc/thanh-tich", label: "Điểm và huy hiệu" }}>
      <ul>
        {entries.slice(0, ENTRIES).map(({ id, source, points, reason, createdAt }) => (
          <li key={id} className="flex items-center justify-between gap-5">
            <div className="min-w-0">
              <p className="font-medium wrap-anywhere">{reason}</p>
              <p className="text-sm text-muc-nhat">
                {SOURCES[source]}, {ago(createdAt, now)}
              </p>
            </div>
            <span
              className={`shrink-0 text-sm font-semibold tabular-nums ${points < 0 ? "text-but-do" : "text-la"}`}
            >
              {points > 0 ? `+${points}` : `−${-points}`} XP
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const PERIODS: Record<Mission["period"], { title: string; end: string }> = {
  week: { title: "Tuần này", end: "Chủ nhật" },
  month: { title: "Tháng này", end: "cuối tháng" },
};

/** Tới mốc là XP tự cộng, không phải bấm nhận. */
export function Missions({ list }: { list: Mission[] }) {
  return (
    <Panel title="Nhiệm vụ" more={{ to: "/tin-hoc/thanh-tich", label: "Điểm của em" }}>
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
