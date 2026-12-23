import { type Leaderboard, type Period, XP } from "@thayquyt/contracts";
import { Bug } from "@thayquyt/ui";
import { useCallback, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Band } from "../../band.tsx";
import { achievements, daysLeft, PERIODS, xpText } from "../../lib/achievements.ts";
import { api } from "../../lib/api.ts";
import { useSession } from "../../lib/session.ts";
import { moment } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { AchievementNav } from "./nav.tsx";
import { Podium, Ranks } from "./podium.tsx";

const isPeriod = (value: string | null): value is Period => value !== null && value in PERIODS;

export function LeaderboardPage() {
  const [params] = useSearchParams();
  const asked = params.get("period");
  const period = isPeriod(asked) ? asked : "week";
  const level = params.get("level") ?? "";
  const load = useCallback(() => {
    const query = new URLSearchParams({ period });
    if (level) query.set("level", level);
    return achievements.leaderboard(query);
  }, [period, level]);
  const { state, retry } = useLoad(load);
  const levels = useLoad(api.educationLevels).state;

  const item = (label: string, here: boolean, change: { period?: Period; level?: string }) => {
    const query = new URLSearchParams({ period: change.period ?? period });
    const chosen = change.level ?? level;
    if (chosen) query.set("level", chosen);
    return (
      <Link
        key={label}
        to={`?${query}`}
        preventScrollReset
        aria-current={here ? "true" : undefined}
        className="tq-chip"
      >
        {label}
      </Link>
    );
  };
  return (
    <>
      <title>Bảng xếp hạng - ThayQuyt</title>
      <Band className="tq-dem pt-4">
        <AchievementNav />
        <div className="grid items-end gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="lg:self-center lg:pb-10">
            <h1 className="text-5xl xl:text-6xl">Bảng xếp hạng</h1>
            <p className="mt-4 max-w-prose text-lg">
              Học xong bài, giải đúng bài code, làm dự án Scratch là có XP. Ở đây chỉ có những bạn
              tự bật, và chỉ hiện biệt danh.
            </p>
            <nav aria-label="Thời gian" className="mt-6 flex flex-wrap gap-2">
              {(Object.keys(PERIODS) as Period[]).map((code) =>
                item(PERIODS[code], code === period, { period: code }),
              )}
            </nav>
            {levels.status === "ready" && (
              <nav aria-label="Cấp học" className="mt-3 flex flex-wrap gap-2">
                {item("Mọi cấp", level === "", { level: "" })}
                {levels.data.map((l) => item(l.name, l.code === level, { level: l.code }))}
              </nav>
            )}
          </div>
          <div className="min-h-80 content-end">
            {state.status === "ready" && state.data.rows.length > 0 && (
              <Podium key={`${period}${level}`} rows={state.data.rows} />
            )}
          </div>
        </div>
      </Band>
      <LoadView state={state} retry={retry} what="bảng xếp hạng">
        {(board) => <Board {...board} period={period} />}
      </LoadView>
    </>
  );
}

function Board({ since, rows, me, period }: Leaderboard & { period: Period }) {
  const [now] = useState(() => Date.now());
  const rest = rows.slice(3);
  const left = daysLeft(period, since, now);
  return (
    <div className="mt-8 grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="grid content-start gap-10 lg:order-last">
        <Me me={me} listed={rows.some((r) => r.me)} />
        <Ways />
      </div>
      <section aria-label="Danh sách" className="min-w-0">
        <p role="status" className="mb-3 text-muc-nhat">
          {since ? `Tính từ ${moment(since)}.` : "Tính từ ngày đầu."}
          {left && ` ${left}`}
        </p>
        {rows.length === 0 && (
          <div className="tq-khung o-ly p-8">
            <p className="font-tieu text-2xl font-semibold">Bục đang trống</p>
            <p className="mt-2">Chưa có ai trên bảng trong khoảng này.</p>
          </div>
        )}
        {rest.length > 0 && <Ranks rows={rest} top={rows[0]?.xp ?? 1} />}
        {rows.length > 0 && rest.length === 0 && <p>Chưa có ai đứng sau ba bạn trên bục.</p>}
      </section>
    </div>
  );
}

/** Nói rõ em đang ẩn hay hiện, và còn bao xa. Không thúc em bật. */
function Me({ me, listed }: { me: Leaderboard["me"]; listed: boolean }) {
  const session = useSession();
  if (session.status !== "user" || !session.user.student) return null;
  const { showOnLeaderboard, publicNickname, bugColor } = session.user.student;
  const gap = me?.next ? me.next.xp - me.xp : 0;
  const tasks = Math.ceil(gap / XP.problem.intermediate);
  return (
    <section aria-label="Vị trí của em" className="tq-khung flex gap-4 p-5">
      <Bug color={bugColor} size={64} />
      <div className="min-w-0">
        {!showOnLeaderboard ? (
          <>
            <p>Em đang không có tên ở đây, điểm vẫn được tính như thường.</p>
            <p className="mt-2">
              <Link to="/ho-so">Bật trong hồ sơ</Link>
            </p>
          </>
        ) : (
          <>
            <p className="font-tieu text-xl font-semibold wrap-anywhere">{publicNickname}</p>
            <p>
              {me
                ? `Em đang ở hạng ${me.rank} với ${xpText(me.xp)}${listed ? "" : ", ngoài danh sách này"}.`
                : "Em chưa có điểm trong khoảng này."}
            </p>
            {me?.next && (
              <p className="mt-2">
                Thêm {xpText(gap)} là lên hạng {me.next.rank}, bằng khoảng {tasks} bài code mức
                trung bình.
              </p>
            )}
            <p className="mt-2">
              <Link to="/ho-so">Đổi biệt danh, màu bọ hoặc ẩn tên</Link>
            </p>
          </>
        )}
      </div>
    </section>
  );
}

const range = ({ basic, advanced }: typeof XP.problem) => `${basic} tới ${advanced} XP`;
const WAYS = [
  { to: "/luyen-tap", label: "Giải một bài code", points: range(XP.problem) },
  { to: "/scratch", label: "Làm một dự án Scratch", points: range(XP.scratch) },
  { to: "/khoa-hoc", label: "Học xong một bài", points: `${XP.lesson} XP` },
];

function Ways() {
  return (
    <section aria-labelledby="kiem-xp">
      <h2 id="kiem-xp" className="mb-2 text-xl">
        Kiếm XP ở đâu
      </h2>
      <ul className="border-t border-muc">
        {WAYS.map(({ to, label, points }) => (
          <li
            key={to}
            className="flex min-h-12 items-center justify-between gap-4 border-b border-ke"
          >
            <Link to={to} className="inline-flex min-h-11 items-center">
              {label}
            </Link>
            <span className="text-right text-muc-nhat">{points}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
