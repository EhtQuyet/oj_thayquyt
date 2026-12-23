import { type Achievements, type Badge, SCRATCH_PASS, XP, type XpEntry } from "@thayquyt/contracts";
import { Medal } from "@thayquyt/ui";
import { Link } from "react-router";
import { Band } from "../../band.tsx";
import { achievements, BADGE_TEXTS, SOURCES, xpText } from "../../lib/achievements.ts";
import { submittedAt } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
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

function View({ total, week, badges, recent }: Achievements) {
  const earned = badges.filter((b) => b.earnedAt !== null).length;
  return (
    <>
      <Band className="pt-4 pb-10">
        <AchievementNav />
        <h1 className="text-4xl sm:text-5xl">Thành tích</h1>
        <p className="tq-dem tq-khung tq-bang-diem mt-6">
          <b>{total.toLocaleString("vi-VN")}</b> XP
        </p>
        <p className="mt-4 text-lg">
          {week > 0
            ? `Tuần này được ${xpText(week)}.`
            : total > 0
              ? "Tuần này chưa có thêm điểm. Điểm cũ vẫn còn nguyên."
              : "Học xong một bài hoặc giải đúng một bài code là có điểm đầu tiên."}
        </p>
      </Band>
      <div className="mt-10 grid gap-12">
        <section aria-labelledby="huy-hieu">
          <h2 id="huy-hieu" className="text-2xl">
            Huy hiệu
          </h2>
          <p className="mt-1 mb-4 text-muc-nhat">
            Đã có {earned} trên {badges.length}. Huy hiệu đã được thì không mất.
          </p>
          <ul className="tq-khung tq-tu">
            {badges.map((badge) => (
              <BadgeCell key={badge.code} badge={badge} />
            ))}
          </ul>
        </section>
        {recent.length > 0 && (
          <section aria-labelledby="gan-day">
            <h2 id="gan-day" className="mb-3 text-2xl">
              Điểm gần đây
            </h2>
            <ul className="border-t border-muc">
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

function BadgeCell({ badge: { code, done, need, earnedAt } }: { badge: Badge }) {
  const { name, how, unit } = BADGE_TEXTS[code];
  return (
    <li>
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
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 border-b border-ke py-2 sm:grid-cols-[minmax(0,1fr)_14rem_5rem_11rem]">
      <span className="wrap-anywhere">{reason}</span>
      <span className="text-muc-nhat max-sm:order-1">{SOURCES[source]}</span>
      <span className={`text-right tabular-nums ${points < 0 ? "text-but-do" : ""}`}>
        {points > 0 ? `+${points}` : `−${-points}`}
      </span>
      <time dateTime={createdAt} className="text-right text-muc-nhat max-sm:order-2 max-sm:text-sm">
        {submittedAt(createdAt)}
      </time>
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
    <section aria-labelledby="cach-tinh">
      <h2 id="cach-tinh" className="mb-3 text-2xl">
        Cách tính XP
      </h2>
      <dl className="max-w-3xl border-t border-muc">
        {RULES.map(({ what, points }) => (
          <div
            key={what}
            className="flex items-baseline justify-between gap-x-6 border-b border-ke py-2"
          >
            <dt>{what}</dt>
            <dd className="shrink-0 tabular-nums">{points}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 max-w-prose">
        Mỗi việc chỉ tính một lần, làm sai không bị trừ. Bài trong kỳ thi không cộng XP.{" "}
        <Link to="/luyen-tap">Chọn một bài để làm</Link>
      </p>
    </section>
  );
}
