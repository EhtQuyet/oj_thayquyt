import {
  type Achievements,
  CODING_SUBJECT,
  type Enrollment,
  levelOf,
  type Me,
  type NextProblem,
  type Progress,
  tierOf,
  type TriedProblem,
  type XpEntry,
} from "@thayquyt/contracts";
import { Art, Button, HealthBar } from "@thayquyt/ui";
import { type ReactNode, useCallback, useState } from "react";
import { Link } from "react-router";
import { CourseCover } from "../../course-cover.tsx";
import { Face } from "../../face.tsx";
import { SOURCES, xpText } from "../../lib/achievements.ts";
import { doneCount, learning, lessonUrl } from "../../lib/learning.ts";
import { practice, TOPICS } from "../../lib/problems.ts";
import { ago } from "../../lib/time.ts";
import { type LoadState, useLoad } from "../../lib/use-load.ts";
import { Panel } from "../../panel.tsx";
import { ActionLink, PrimaryLink } from "../../primary-link.tsx";
import { DifficultyMark } from "../practice/difficulty.tsx";
import { nextReason } from "../practice/next-up.tsx";

// Trang chủ có phần mở đầu riêng, không dùng đầu trang chung. soi-bo-qua: h1

/** Một hàng gọn ở đầu trang: em là ai, cấp mấy và đang tới đâu. */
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
          <Face photo={user.avatar} color={student.bugColor} name={displayName} size={64} />
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl wrap-anywhere">Chào {displayName.trim().split(/\s+/).at(-1)}</h1>
          {points && <LevelBar xp={points.total} />}
        </div>
      </div>
      <dl>
        <Figure
          label="Chuỗi ngày"
          value={mine && `${mine.streak} ngày`}
          note={mine && `Dài nhất ${mine.bestStreak} ngày`}
        />
        <Figure
          label="XP tuần này"
          value={points?.week}
          note={points && `Tất cả ${xpText(points.total)}`}
        />
        <Figure label="Bài code đã giải" value={solved} note="trong kho luyện tập" />
        <Figure
          label="Rating"
          value={mine && (rating ?? "Chưa có")}
          note={mine && (rating === null ? "Thi một contest là có" : tierOf(rating).name)}
        />
      </dl>
    </section>
  );
}

/** Cấp của em, cùng cách tính với cấp trong Hành trình. */
function LevelBar({ xp }: { xp: number }) {
  const { level, from, to } = levelOf(xp);
  return (
    <div className="tq-cap-do">
      <p>
        <b>Cấp {level}</b>
        <span>
          còn {to - xp} XP lên cấp {level + 1}
        </span>
      </p>
      <span aria-hidden="true" className="tq-ti-le">
        <span style={{ width: `${Math.round(((xp - from) / (to - from)) * 100)}%` }} />
      </span>
    </div>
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
/** Các khoá đang học dở khác, hiện dưới bài học tiếp. */
const OTHERS = 2;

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
  const others = list.filter((e) => e !== course && e.nextLessonId !== null).slice(0, OTHERS);
  return (
    <section aria-label={STUDY} className="tq-khung tq-hoc-tiep">
      <div className="tq-hoc-tiep-chinh">
        <CourseCover
          image={course.cover}
          title={course.title}
          subject={course.subject}
          language={course.language}
        />
        <div className="flex min-w-0 flex-col justify-center">
          <p className="text-sm text-muc-nhat wrap-anywhere">{course.title}</p>
          <h2 className="mt-0.5 text-2xl wrap-anywhere">{lesson.title}</h2>
          <p className="mt-3 mb-1.5 text-sm tabular-nums">
            Xong {done} trên {total} bài
          </p>
          <HealthBar done={done} total={total} />
          <div className="flex flex-wrap items-center gap-3 pt-5">
            <PrimaryLink to={lessonUrl(course.courseId, lesson.id)}>
              {done === 0 && lesson.status === "not_started" ? "Bắt đầu học" : "Học tiếp"}
            </PrimaryLink>
            <ActionLink icon="book" to={`/khoa-hoc/${course.slug}`}>
              Xem mục lục
            </ActionLink>
          </div>
        </div>
      </div>
      {others.length > 0 && (
        <ul aria-label="Khoá khác đang học">
          {others.map((other) => (
            <CourseRow key={other.courseId} course={other} />
          ))}
        </ul>
      )}
    </section>
  );
}

function CourseRow({ course }: { course: Enrollment }) {
  const done = doneCount(course);
  const total = course.lessons.length;
  return (
    <li>
      <div className="min-w-0">
        <Link
          to={lessonUrl(course.courseId, course.nextLessonId ?? "")}
          className="tq-phu-dong font-semibold wrap-anywhere"
        >
          {course.title}
        </Link>
        <p className="truncate text-sm text-muc-nhat">
          Bài tới: {course.lessons.find((l) => l.id === course.nextLessonId)?.title}
        </p>
      </div>
      <div>
        <p className="mb-1 text-sm text-muc-nhat tabular-nums">
          {done} trên {total} bài
        </p>
        <HealthBar done={done} total={total} />
      </div>
    </li>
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
          <span className="ml-auto">
            <Art name="laptop" size={96} />
          </span>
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
