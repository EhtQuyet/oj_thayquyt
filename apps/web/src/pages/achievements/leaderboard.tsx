import { type Leaderboard, type Period, XP } from "@thayquyt/contracts";
import { Icon } from "@thayquyt/ui";
import { useCallback, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Face } from "../../face.tsx";
import { achievements, daysLeft, PERIODS, xpText } from "../../lib/achievements.ts";
import { api } from "../../lib/api.ts";
import { matches } from "../../lib/find.ts";
import { useSession } from "../../lib/session.ts";
import { moment } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { ListFrame } from "../../list-frame.tsx";
import { LoadView } from "../../load-view.tsx";
import { PageHead } from "../../page-head.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { RatingMark } from "../../rating-mark.tsx";
import { AchievementNav } from "./nav.tsx";
import { nameOf, Podium, type Row } from "./podium.tsx";

const isPeriod = (value: string | null): value is Period => value !== null && value in PERIODS;
type By = "xp" | "rating";

export function LeaderboardPage() {
  const [params] = useSearchParams();
  const asked = params.get("period");
  const period = isPeriod(asked) ? asked : "week";
  const level = params.get("level") ?? "";
  const by: By = params.get("by") === "rating" ? "rating" : "xp";
  const load = useCallback(() => {
    const query = new URLSearchParams(by === "rating" ? { by } : { period });
    if (level) query.set("level", level);
    return achievements.leaderboard(query);
  }, [by, period, level]);
  const { state, retry } = useLoad(load);
  const levels = useLoad(api.educationLevels).state;

  const item = (
    label: string,
    here: boolean,
    change: { period?: Period; level?: string; by?: By },
  ) => {
    const next = { period, level, by, ...change };
    const query = new URLSearchParams(
      next.by === "rating" ? { by: next.by } : { period: next.period },
    );
    if (next.level) query.set("level", next.level);
    return (
      <Link
        key={label}
        to={`?${query}`}
        preventScrollReset
        aria-current={here ? "true" : undefined}
        className="tq-muc-loc"
      >
        {label}
      </Link>
    );
  };
  return (
    <>
      <title>Bảng xếp hạng - ThayQuyt</title>
      <PageHead
        icon="trophy"
        title="Bảng xếp hạng"
        actions={<AchievementNav />}
        lead={
          by === "rating"
            ? "Rating đổi sau mỗi contest: thắng bạn mạnh hơn thì tăng nhiều."
            : "Học xong bài, giải đúng bài code, làm trắc nghiệm hay dự án Scratch là có XP."
        }
      />
      <div className="tq-khung-ds tq-thanh-ds justify-between">
        <nav aria-label="Xếp theo" className="tq-loc-nhanh">
          {(Object.keys(PERIODS) as Period[]).map((code) =>
            item(`XP ${PERIODS[code].toLowerCase()}`, by === "xp" && code === period, {
              by: "xp",
              period: code,
            }),
          )}
          {item("Rating", by === "rating", { by: "rating" })}
        </nav>
        {levels.status === "ready" && (
          <nav aria-label="Cấp học" className="tq-loc-nhanh">
            {item("Mọi cấp", level === "", { level: "" })}
            {levels.data.map((l) => item(l.name, l.code === level, { level: l.code }))}
          </nav>
        )}
      </div>
      <LoadView state={state} retry={retry} what="bảng xếp hạng">
        {(board) => <Board key={`${by}${period}${level}`} {...board} period={period} by={by} />}
      </LoadView>
    </>
  );
}

function Board({ since, rows, me, period, by }: Leaderboard & { period: Period; by: By }) {
  const [now] = useState(() => Date.now());
  const [text, setText] = useState("");
  const left = daysLeft(period, since, now);
  const found = rows.filter((row) => matches(row.nickname, text));
  if (rows.length === 0) {
    return (
      <div className="mt-5 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="tq-khung p-8">
          <p className="text-2xl font-semibold">Bục đang trống</p>
          <p className="mt-2">
            {by === "rating"
              ? "Chưa bạn nào ở đây có rating. Thi một contest là có."
              : "Chưa ai có trên bảng trong khoảng này."}
          </p>
        </div>
        <Me me={me} listed={false} by={by} />
      </div>
    );
  }
  return (
    <>
      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="tq-khung content-end px-4 pt-6">
          <Podium rows={rows} by={by} />
        </div>
        <div className="grid content-start gap-6">
          <Me me={me} listed={rows.some((r) => r.me)} by={by} />
          {by === "xp" && <Ways />}
        </div>
      </div>
      <ListFrame
        title="Thành viên"
        count={rows.length}
        tools={
          <>
            {by === "xp" && (
              <p role="status" className="text-sm text-muc-nhat">
                {since ? `Tính từ ${moment(since)}.` : "Tính từ ngày đầu."}
                {left && ` ${left}`}
              </p>
            )}
            <div className="tq-o-tim">
              <Icon name="search" />
              <input
                type="search"
                className="tq-o-nhap"
                aria-label="Tìm tên"
                placeholder="Tìm tên"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </div>
          </>
        }
      >
        {found.length === 0 ? <p>Không có tên nào khớp.</p> : <Members rows={found} by={by} />}
      </ListFrame>
    </>
  );
}

function Members({ rows, by }: { rows: Row[]; by: By }) {
  return (
    <div className="tq-bang tq-bang-hang" tabIndex={0} role="region" aria-label="Danh sách">
      <table>
        <thead>
          <tr>
            <th scope="col">Hạng</th>
            <th scope="col">Thành viên</th>
            <th scope="col">Rating</th>
            <th scope="col" data-so>
              {by === "xp" ? "XP" : "Tổng XP"}
            </th>
            <th scope="col" data-so>
              Bài code đúng
            </th>
            <th scope="col" data-so>
              Chuỗi ngày
            </th>
            <th scope="col" data-so>
              Dài nhất
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} data-minh={row.me || undefined}>
              <td className="font-semibold tabular-nums">{row.rank}</td>
              <th scope="row">
                <span className="flex min-w-44 items-center gap-3">
                  <Face photo={row.avatar} color={row.bugColor} name={row.nickname} />
                  <span className="min-w-0 font-semibold wrap-anywhere">
                    {nameOf(row)}
                    <span className="block text-sm font-normal text-muc-nhat">
                      {row.level.name}
                    </span>
                  </span>
                </span>
              </th>
              <td>
                <RatingMark value={row.rating} named />
              </td>
              <td data-so>{row.xp.toLocaleString("vi-VN")}</td>
              <td data-so>{row.solved}</td>
              <td data-so>{row.streak}</td>
              <td data-so>{row.bestStreak}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Nói rõ em đang ẩn hay hiện, và còn bao xa. */
function Me({ me, listed, by }: { me: Leaderboard["me"]; listed: boolean; by: By }) {
  const session = useSession();
  if (session.status !== "user" || !session.user.student) return null;
  const { avatar, displayName } = session.user;
  const { showOnLeaderboard, publicNickname, bugColor } = session.user.student;
  const gap = me?.next ? me.next.score - me.score : 0;
  const scoreText = (score: number) => (by === "xp" ? xpText(score) : `rating ${score}`);
  const tasks = Math.ceil(gap / XP.problem.intermediate);
  return (
    <section aria-label="Vị trí của em" className="tq-khung flex gap-4 p-5">
      <Face photo={avatar} color={bugColor} name={displayName} size={64} />
      <div className="min-w-0">
        {!showOnLeaderboard ? (
          <>
            <p>Em đang ẩn tên ở đây, điểm vẫn được tính như thường.</p>
            <p className="mt-1">
              <ActionLink icon="person" to="/ho-so">
                Hiện lại trong hồ sơ
              </ActionLink>
            </p>
          </>
        ) : (
          <>
            <p className="text-xl font-semibold wrap-anywhere">{publicNickname ?? displayName}</p>
            <p>
              {me
                ? `Em đang ở hạng ${me.rank} với ${scoreText(me.score)}${listed ? "" : ", ngoài danh sách này"}.`
                : by === "xp"
                  ? "Em chưa có điểm trong khoảng này."
                  : "Em chưa có rating. Thi một contest là có."}
            </p>
            {me?.next && (
              <p className="mt-2">
                {by === "xp"
                  ? `Thêm ${xpText(gap)} là lên hạng ${me.next.rank}, bằng khoảng ${tasks} bài code mức trung bình.`
                  : `Hạng ${me.next.rank} hơn em ${gap} điểm rating.`}
              </p>
            )}
            <p className="mt-1">
              <ActionLink icon="person" to="/ho-so">
                {publicNickname ? "Đổi biệt danh" : "Đặt biệt danh"}
              </ActionLink>
            </p>
          </>
        )}
      </div>
    </section>
  );
}

const range = ({ basic, advanced }: typeof XP.problem) => `${basic} tới ${advanced} XP`;
const WAYS = [
  { to: "/tin-hoc/luyen-tap", label: "Giải một bài code", points: range(XP.problem) },
  { to: "/tin-hoc/scratch", label: "Làm một dự án Scratch", points: range(XP.scratch) },
  {
    to: "/tin-hoc/trac-nghiem",
    label: "Đúng một câu trắc nghiệm",
    points: `${XP.question} XP`,
  },
  { to: "/khoa-hoc", label: "Học xong một bài", points: `${XP.lesson} XP` },
];

function Ways() {
  return (
    <section aria-labelledby="kiem-xp">
      <h2 id="kiem-xp" className="mb-2 text-xl">
        Kiếm XP ở đâu
      </h2>
      <ul className="tq-ds">
        {WAYS.map(({ to, label, points }) => (
          <li key={to} className="flex min-h-12 items-center justify-between gap-4">
            <Link to={to} className="tq-phu-dong">
              {label}
            </Link>
            <span className="text-right text-muc-nhat">{points}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
