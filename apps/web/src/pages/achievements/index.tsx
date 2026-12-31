import {
  type Achievements,
  type Badge,
  type Progress,
  RATING_TIERS,
  SCRATCH_PASS,
  tierOf,
  XP,
  type XpEntry,
} from "@thayquyt/contracts";
import { Medal } from "@thayquyt/ui";
import { Link } from "react-router";
import { achievements, BADGE_TEXTS, SOURCES, xpText } from "../../lib/achievements.ts";
import { progress } from "../../lib/progress.ts";
import { dateOf, submittedAt } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { Panel } from "../../panel.tsx";
import { PageHead } from "../../page-head.tsx";
import { Figure } from "../home/today.tsx";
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
  const { state } = useLoad(progress.mine);
  const mine = state.status === "ready" ? state.data : null;
  const sorted = [...earned, ...badges.filter((b) => b.earnedAt === null)];
  return (
    <>
      <PageHead
        icon="medal"
        title="Thành tích"
        lead={
          week > 0
            ? `Tuần này được ${xpText(week)}.`
            : total > 0
              ? "Tuần này chưa có thêm điểm. Điểm cũ vẫn còn nguyên."
              : "Học xong một bài hoặc giải đúng một bài code là có điểm đầu tiên."
        }
        actions={<AchievementNav />}
      />
      <Figures total={total} earned={earned.length} mine={mine} />
      <div className="tq-hai-cot">
        <div>
          <Panel title="Huy hiệu">
            <p className="px-5 pt-4 text-muc-nhat">
              Đã có {earned.length} trên {badges.length}. Huy hiệu đã được thì không mất.
            </p>
            <ul className="tq-tu">
              {sorted.map((badge) => (
                <BadgeCell key={badge.code} badge={badge} />
              ))}
            </ul>
          </Panel>
          {recent.length > 0 && (
            <Panel title="Điểm gần đây">
              <ul>
                {recent.map((entry) => (
                  <EntryRow key={entry.id} entry={entry} />
                ))}
              </ul>
            </Panel>
          )}
        </div>
        <aside>
          {near && (
            <Panel title="Huy hiệu gần em nhất">
              <div className="flex items-center gap-4 px-5 py-4">
                <Medal code={near.code} earned />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{BADGE_TEXTS[near.code].name}</p>
                  <p className="mb-2 text-sm text-muc-nhat">
                    Còn {near.need - near.done} {BADGE_TEXTS[near.code].unit} nữa
                  </p>
                  <Bar {...near} />
                </div>
              </div>
            </Panel>
          )}
          {mine && <RatingHistory ratings={mine.ratings} />}
          <Rules />
        </aside>
      </div>
    </>
  );
}

function Figures({
  total,
  earned,
  mine,
}: {
  total: number;
  earned: number;
  mine: Progress | null;
}) {
  const rating = mine?.ratings[0]?.after ?? null;
  return (
    <section aria-label="Tóm tắt" className="tq-chao tq-chao-so">
      <dl>
        <Figure label="Tổng XP" value={total.toLocaleString("vi-VN")} note="từ trước tới nay" />
        <Figure label="Huy hiệu" value={earned} note="đã đạt được" />
        <Figure
          label="Chuỗi ngày"
          value={mine && `${mine.streak} ngày`}
          note={mine && `Dài nhất ${mine.bestStreak} ngày`}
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

function Bar({ done, need }: { done: number; need: number }) {
  return (
    <span aria-hidden="true" className="tq-ti-le">
      <span style={{ width: `${Math.round((done / need) * 100)}%` }} />
    </span>
  );
}

/** Còn bao xa tới bậc sau và từng contest đã làm rating đổi. */
function RatingHistory({ ratings }: { ratings: Progress["ratings"] }) {
  const now = ratings[0]?.after ?? null;
  const above = now === null ? undefined : RATING_TIERS.find((t) => t.from > now);
  return (
    <Panel title="Rating" more={{ to: "/tin-hoc/contest", label: "Contest" }}>
      <p className="px-5 py-4">
        {now === null
          ? "Nộp bài trong một contest thì em có rating đầu tiên, tính từ 1200."
          : above
            ? `Còn ${above.from - now} điểm nữa là lên bậc ${above.name}.`
            : "Em đang ở bậc cao nhất."}
      </p>
      {ratings.length > 0 && (
        <ul className="border-t border-ke">
          {ratings.map(({ contestId, title, endsAt, rank, players, before, after }) => (
            <li key={contestId} className="flex items-center justify-between gap-x-5">
              <div className="min-w-0">
                <Link
                  to={`/tin-hoc/contest/${contestId}?muc=bang-diem`}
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
  );
}

function BadgeCell({ badge: { code, done, need, earnedAt } }: { badge: Badge }) {
  const { name, how, unit } = BADGE_TEXTS[code];
  return (
    <li>
      <Medal code={code} earned={earnedAt !== null} />
      <div className="min-w-0 flex-1">
        <h3 className="text-base">{name}</h3>
        <p className="text-sm">{how}</p>
        {earnedAt === null && need > 1 && (
          <div className="mt-2">
            <Bar done={done} need={need} />
          </div>
        )}
        <p className="mt-1 text-sm text-muc-nhat">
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
    <li className="flex items-center justify-between gap-x-5">
      <div className="min-w-0">
        <p className="font-medium wrap-anywhere">{reason}</p>
        <p className="text-sm text-muc-nhat">
          <span>{SOURCES[source]}</span>, <time dateTime={createdAt}>{submittedAt(createdAt)}</time>
        </p>
      </div>
      <b className={`shrink-0 tabular-nums ${points < 0 ? "text-but-do" : "text-la"}`}>
        {points > 0 ? `+${points}` : `−${-points}`}
      </b>
    </li>
  );
}

const RULES = [
  { what: "Đúng một câu trắc nghiệm tự luyện, tính ở lần đầu làm đúng", points: `${XP.question}` },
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
    <Panel title="Cách tính XP">
      <dl className="tq-dac-diem py-1.5">
        {RULES.map(({ what, points }) => (
          <div key={what}>
            <dt>{what}</dt>
            <dd className="shrink-0 tabular-nums">{points}</dd>
          </div>
        ))}
      </dl>
      <p className="border-t border-ke px-5 py-4 text-sm text-muc-nhat">
        Tới mỗi mốc nhiệm vụ tuần và tháng cũng được cộng XP. Mỗi việc chỉ tính một lần, làm sai
        không bị trừ. Bài trong kỳ thi không cộng XP.
      </p>
    </Panel>
  );
}
