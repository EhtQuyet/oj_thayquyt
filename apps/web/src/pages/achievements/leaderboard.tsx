import type { Leaderboard, Period } from "@thayquyt/contracts";
import { useCallback } from "react";
import { Link, useSearchParams } from "react-router";
import { Band } from "../../band.tsx";
import { achievements, PERIODS, xpText } from "../../lib/achievements.ts";
import { api } from "../../lib/api.ts";
import { useSession } from "../../lib/session.ts";
import { moment } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { AchievementNav } from "./nav.tsx";

export function LeaderboardPage() {
  const [params] = useSearchParams();
  const period = params.get("period") ?? "week";
  const level = params.get("level") ?? "";
  const load = useCallback(() => {
    const query = new URLSearchParams({ period });
    if (level) query.set("level", level);
    return achievements.leaderboard(query);
  }, [period, level]);
  const { state, retry } = useLoad(load);
  const levels = useLoad(api.educationLevels).state;

  const to = (change: { period?: string; level?: string }) => {
    const next = new URLSearchParams({ period: change.period ?? period });
    const chosen = change.level ?? level;
    if (chosen) next.set("level", chosen);
    return `?${next}`;
  };
  const item = (label: string, here: boolean, href: string) => (
    <Link
      key={label}
      to={href}
      preventScrollReset
      aria-current={here ? "true" : undefined}
      className="tq-muc-loc"
    >
      {label}
    </Link>
  );
  return (
    <>
      <title>Bảng xếp hạng - ThayQuyt</title>
      <Band className="pt-4 pb-8">
        <AchievementNav />
        <h1 className="text-4xl sm:text-5xl">Bảng xếp hạng</h1>
        <p className="mt-3 text-lg">
          Xếp theo XP. Ở đây chỉ có những bạn tự bật, và chỉ hiện biệt danh.
        </p>
        <Me />
      </Band>
      <div className="mt-6 grid gap-x-6 sm:grid-cols-[6rem_1fr]">
        <span id="loc-luc" className="self-center text-muc-nhat max-sm:mt-2">
          Thời gian
        </span>
        <nav aria-labelledby="loc-luc" className="flex flex-wrap gap-x-6">
          {(Object.keys(PERIODS) as Period[]).map((code) =>
            item(PERIODS[code], code === period, to({ period: code })),
          )}
        </nav>
        {levels.status === "ready" && (
          <>
            <span id="loc-cap" className="self-center text-muc-nhat max-sm:mt-2">
              Cấp học
            </span>
            <nav aria-labelledby="loc-cap" className="flex flex-wrap gap-x-6">
              {item("Tất cả", level === "", `?${new URLSearchParams({ period })}`)}
              {levels.data.map((l) => item(l.name, l.code === level, to({ level: l.code })))}
            </nav>
          </>
        )}
      </div>
      <LoadView state={state} retry={retry} what="bảng xếp hạng">
        {(board) => <Board {...board} />}
      </LoadView>
    </>
  );
}

/** Nói rõ em đang ẩn hay hiện, và người khác thấy những gì. Không thúc em bật. */
function Me() {
  const session = useSession();
  if (session.status !== "user" || !session.user.student) return null;
  const { showOnLeaderboard, publicNickname } = session.user.student;
  return (
    <p className="mt-2 max-w-prose">
      {showOnLeaderboard ? (
        <>
          Em đang hiện tên là <strong className="wrap-anywhere">{publicNickname}</strong>.{" "}
          <Link to="/ho-so">Đổi biệt danh hoặc ẩn tên</Link>
        </>
      ) : (
        <>
          Em đang không có tên ở đây, điểm vẫn được tính như thường.{" "}
          <Link to="/ho-so">Bật trong hồ sơ</Link>
        </>
      )}
    </p>
  );
}

function Board({ since, rows, me }: Leaderboard) {
  const listed = rows.some((r) => r.me);
  return (
    <>
      <p role="status" className="mt-6 mb-3 text-muc-nhat">
        {since ? `Tính từ ${moment(since)}.` : "Tính từ ngày đầu."}
        {me && !listed && ` Em đang ở hạng ${me.rank} với ${xpText(me.xp)}.`}
      </p>
      {rows.length === 0 ? (
        <p>Chưa có ai trên bảng trong khoảng này.</p>
      ) : (
        <table className="w-full max-w-3xl border-t border-muc">
          <thead className="text-left text-muc-nhat">
            <tr className="border-b border-ke">
              <th scope="col" className="w-16 py-2 pl-2 font-normal">
                Hạng
              </th>
              <th scope="col" className="py-2 pr-3 font-normal">
                Biệt danh
              </th>
              <th scope="col" className="py-2 pr-3 font-normal max-sm:hidden">
                Cấp học
              </th>
              <th scope="col" className="py-2 pr-2 text-right font-normal">
                XP
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className={`border-b border-ke ${row.me ? "tq-dong-minh" : ""}`}>
                <td className="font-ma py-3 pl-2 text-sm">{row.rank}</td>
                <td className="py-2 pr-3 wrap-anywhere">
                  {row.nickname}
                  {row.me && " (em)"}
                </td>
                <td className="py-2 pr-3 max-sm:hidden">{row.level.name}</td>
                <td className="py-2 pr-2 text-right tabular-nums">
                  {row.xp.toLocaleString("vi-VN")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
