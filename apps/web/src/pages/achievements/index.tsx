import {
  type Achievements,
  type Badge,
  RATING_TIERS,
  SCRATCH_PASS,
  XP,
  type XpEntry,
} from "@thayquyt/contracts";
import { Medal } from "@thayquyt/ui";
import { Link } from "react-router";
import { Band } from "../../band.tsx";
import { achievements, BADGE_TEXTS, SOURCES, xpText } from "../../lib/achievements.ts";
import { progress } from "../../lib/progress.ts";
import { dateOf, submittedAt } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { Panel } from "../../panel.tsx";
import { RatingMark } from "../../rating-mark.tsx";
import { AchievementNav } from "./nav.tsx";

export function AchievementsPage() {
  const { state, retry } = useLoad(achievements.mine);
  return (
    <>
      <title>Thành tích - ThayQuyt</title>
      <LoadView page state={state} retry={retry} what="thành tích">
        {(data) => <View {...data} />}
      </LoadView>
    </>
  );
}

/** Huy hiệu chưa có mà em đã đi được xa nhất. Chưa làm gì thì không đoán. */
const nearest = (badges: Badge[]) =>
  badges
    .filter((b) => b.earnedAt === null && b.need > 1 && b.done > 0)
    .sort((a, b) => b.done / b.need - a.done / a.need)[0];

function View({ total, week, badges, recent }: Achievements) {
  const earned = badges.filter((b) => b.earnedAt !== null);
  const near = nearest(badges);
  const sorted = [...earned, ...badges.filter((b) => b.earnedAt === null)];
  return (
    <>
      <AchievementNav />
      <Band className="tq-dem py-8">
        <div className="grid items-center gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            <h1 className="text-4xl sm:text-5xl">Thành tích</h1>
            <p className="tq-bang-diem mt-4">
              <b>{total.toLocaleString("vi-VN")}</b> XP
            </p>
            <p className="mt-4 text-lg">
              {week > 0
                ? `Tuần này được ${xpText(week)}.`
                : total > 0
                  ? "Tuần này chưa có thêm điểm. Điểm cũ vẫn còn nguyên."
                  : "Học xong một bài hoặc giải đúng một bài code là có điểm đầu tiên."}
            </p>
          </div>
          {near && (
            <div className="flex min-w-0 items-center gap-5">
              <Medal code={near.code} earned />
              <div className="min-w-0 flex-1">
                <p className="text-muc-nhat">Huy hiệu gần em nhất</p>
                <p className="font-tieu text-xl font-bold">{BADGE_TEXTS[near.code].name}</p>
                <p className="mt-0.5 mb-2">
                  Còn {near.need - near.done} {BADGE_TEXTS[near.code].unit} nữa
                </p>
                <span aria-hidden="true" className="tq-ti-le block w-full lg:w-56">
                  <span style={{ width: `${Math.round((near.done / near.need) * 100)}%` }} />
                </span>
              </div>
            </div>
          )}
        </div>
      </Band>
      <RatingHistory />
      <section aria-labelledby="huy-hieu" className="mt-8">
        <h2 id="huy-hieu" className="text-2xl">
          Huy hiệu
        </h2>
        <p className="mt-1 mb-4 text-muc-nhat">
          Đã có {earned.length} trên {badges.length}. Huy hiệu đã được thì không mất.
        </p>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {sorted.map((badge) => (
            <BadgeCell key={badge.code} badge={badge} />
          ))}
        </ul>
      </section>
      <div className="mt-10 grid items-start gap-x-6 gap-y-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {recent.length > 0 && (
          <section aria-labelledby="gan-day" className="min-w-0">
            <h2 id="gan-day" className="mb-3 text-2xl">
              Điểm gần đây
            </h2>
            <ul className="tq-ds">
              {recent.map((entry) => (
                <EntryRow key={entry.id} entry={entry} />
              ))}
            </ul>
          </section>
        )}
        <Rules />
      </div>
    </>
  );
}

/** Rating hiện tại, còn bao xa tới bậc sau và từng contest đã làm nó đổi. */
function RatingHistory() {
  const { state } = useLoad(progress.mine);
  if (state.status !== "ready") return null;
  const { ratings, streak, bestStreak } = state.data;
  const now = ratings[0]?.after ?? null;
  const above = now === null ? undefined : RATING_TIERS.find((t) => t.from > now);
  return (
    <div className="mt-6">
      <Panel title="Rating và chuỗi ngày" more={{ to: "/contest", label: "Contest" }}>
        <div className="flex flex-wrap items-center gap-x-8 gap-y-2 px-5 py-4">
          <RatingMark value={now} named />
          <p>
            {now === null
              ? "Nộp bài trong một contest thì em có rating đầu tiên, tính từ 1200."
              : above
                ? `Còn ${above.from - now} điểm nữa là lên bậc ${above.name}.`
                : "Em đang ở bậc cao nhất."}
          </p>
          <p className="text-muc-nhat">
            Chuỗi {streak} ngày, dài nhất {bestStreak} ngày
          </p>
        </div>
        {ratings.length > 0 && (
          <ul className="border-t border-ke">
            {ratings.map(({ contestId, title, endsAt, rank, players, before, after }) => (
              <li key={contestId} className="flex items-center justify-between gap-x-5">
                <div className="min-w-0">
                  <Link
                    to={`/contest/${contestId}?muc=bang-diem`}
                    className="tq-phu-dong wrap-anywhere"
                  >
                    {title}
                  </Link>
                  <p className="text-sm text-muc-nhat">
                    Hạng {rank} trên {players} bạn nộp bài, {dateOf(endsAt)}
                  </p>
                </div>
                <p className="shrink-0 text-right tabular-nums">
                  <b className={after >= before ? "text-la" : "text-but-do"}>
                    {after >= before ? `+${after - before}` : `−${before - after}`}
                  </b>
                  <span className="block text-sm text-muc-nhat">thành {after}</span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function BadgeCell({ badge: { code, done, need, earnedAt } }: { badge: Badge }) {
  const { name, how, unit } = BADGE_TEXTS[code];
  return (
    <li className="tq-khung tq-the-huy-hieu" data-co={earnedAt !== null || undefined}>
      <Medal code={code} earned={earnedAt !== null} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h3 className="text-xl">{name}</h3>
        <p>{how}</p>
        <p className="mt-auto text-sm text-muc-nhat">
          {earnedAt ? (
            <>
              Được lúc <time dateTime={earnedAt}>{submittedAt(earnedAt)}</time>
            </>
          ) : need > 1 ? (
            `Chưa có, đang ${done} trên ${need} ${unit}`
          ) : (
            "Chưa có"
          )}
        </p>
      </div>
    </li>
  );
}

function EntryRow({ entry: { source, points, reason, createdAt } }: { entry: XpEntry }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5">
      <div className="min-w-0">
        <p className="font-medium wrap-anywhere">{reason}</p>
        <p className="text-sm text-muc-nhat">
          <span>{SOURCES[source]}</span>, <time dateTime={createdAt}>{submittedAt(createdAt)}</time>
        </p>
      </div>
      <span className="tq-nhan font-semibold tabular-nums" data-mau={points < 0 ? "do" : "la"}>
        {points > 0 ? `+${points}` : `−${-points}`}
      </span>
    </li>
  );
}

const RULES = [
  { what: "Học xong một bài trong khoá", points: `${XP.lesson}` },
  { what: "Học hết một khoá", points: `${XP.course}` },
  {
    what: "Giải đúng một bài code: cơ bản, trung bình, nâng cao",
    points: `${XP.problem.basic}, ${XP.problem.intermediate}, ${XP.problem.advanced}`,
  },
  {
    what: `Dự án Scratch được từ ${SCRATCH_PASS} điểm: cơ bản, trung bình, nâng cao`,
    points: `${XP.scratch.basic}, ${XP.scratch.intermediate}, ${XP.scratch.advanced}`,
  },
];

function Rules() {
  return (
    <section aria-labelledby="cach-tinh" className="min-w-0">
      <h2 id="cach-tinh" className="mb-3 text-2xl">
        Cách tính XP
      </h2>
      <dl className="tq-ds">
        {RULES.map(({ what, points }) => (
          <div key={what} className="flex items-baseline justify-between gap-x-6">
            <dt>{what}</dt>
            <dd className="shrink-0 font-semibold tabular-nums">{points}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 max-w-prose">
        Tới mỗi mốc nhiệm vụ tuần và tháng cũng được cộng XP. Mỗi việc chỉ tính một lần, làm sai
        không bị trừ. Bài trong kỳ thi không cộng XP.{" "}
        <Link to="/luyen-tap">Chọn một bài để làm</Link>
      </p>
    </section>
  );
}
