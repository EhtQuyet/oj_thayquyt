import type { Classroom, MyClassroom, OpenContest, TeacherClassroom } from "@thayquyt/contracts";
import { useCallback } from "react";
import { Link } from "react-router";
import { classes } from "../../lib/classes.ts";
import { contests } from "../../lib/contests.ts";
import { dayNumber, moment, monthNumber, period } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { Panel } from "../../panel.tsx";

/** Một việc có giờ: buổi học, kỳ thi, contest hoặc hạn nộp. */
interface Entry {
  key: string;
  /** Mốc để xếp và ghi ở ô ngày. */
  at: string;
  /** Qua mốc này thì không hiện nữa. */
  until: string;
  what: string;
  title: string;
  when: string;
  to: string;
}

const fromContest = (c: OpenContest & { joined?: boolean }): Entry => ({
  key: c.id,
  at: c.startsAt,
  until: c.endsAt,
  what: c.joined ? "Contest em đã ghi tên" : "Contest",
  title: c.title,
  when: period(c.startsAt, c.endsAt),
  to: `/tin-hoc/contest/${c.id}`,
});

type Session = Pick<Classroom["schedules"][number], "id" | "title" | "startsAt" | "endsAt">;
const fromSession = (s: Session, room: string, to: string): Entry => ({
  key: s.id,
  at: s.startsAt,
  until: s.endsAt,
  what: `Buổi học ${room}`,
  title: s.title,
  when: period(s.startsAt, s.endsAt),
  to,
});

/** Lịch của một lớp thầy cô đang dạy: buổi học, kỳ thi và hạn nộp. */
export const roomEntries = (room: TeacherClassroom): Entry[] => [
  ...room.schedules
    .filter((s) => !s.cancelled)
    .map((s) => fromSession(s, room.name, `/soan/lop/${room.id}`)),
  ...room.exams.flatMap(({ id, title, status, startsAt, endsAt }) =>
    status === "published" && startsAt && endsAt
      ? [
          {
            key: id,
            at: startsAt,
            until: endsAt,
            what: `Kỳ thi ${room.name}`,
            title,
            when: period(startsAt, endsAt),
            to: `/soan/lop/${room.id}`,
          },
        ]
      : [],
  ),
  ...room.assignments.flatMap(({ id, title, status, dueAt }) =>
    status === "published" && dueAt
      ? [
          {
            key: id,
            at: dueAt,
            until: dueAt,
            what: `Hạn nộp ${room.name}`,
            title,
            when: `Trước ${moment(dueAt)}`,
            to: `/soan/bai-giao/${id}`,
          },
        ]
      : [],
  ),
];

const NO_ROOMS: MyClassroom[] = [];
/** Lịch học hỏng thì vẫn hiện lịch thi. */
const myRooms = () => classes.mine().catch(() => NO_ROOMS);

/**
 * Lịch sắp tới, việc gần nhất đứng trước.
 * `rooms`: lịch các lớp đang dạy của thầy cô. `student`: lấy thêm buổi học tới của các lớp em học.
 */
export function Calendar({
  limit = 4,
  rooms,
  student = false,
  guest = false,
}: {
  limit?: number;
  rooms?: Entry[];
  student?: boolean;
  guest?: boolean;
}) {
  const load = useCallback(async () => {
    const [{ items, serverNow }, mine] = await Promise.all([
      guest ? contests.open() : contests.list(),
      student ? myRooms() : NO_ROOMS,
    ]);
    const lessons = mine.flatMap(({ id, name, nextSession }) =>
      nextSession && !nextSession.cancelled ? [fromSession(nextSession, name, `/lop/${id}`)] : [],
    );
    return { entries: [...items.map(fromContest), ...lessons], now: Date.parse(serverNow) };
  }, [guest, student]);
  const { state } = useLoad(load);
  if (state.status !== "ready") return null;
  const { entries, now } = state.data;
  const near = [...entries, ...(rooms ?? [])]
    .filter((e) => Date.parse(e.until) > now)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    .slice(0, limit);
  return (
    <Panel
      icon="clock"
      title={guest ? "Contest sắp tới" : "Lịch sắp tới"}
      more={guest ? undefined : { to: "/tin-hoc/contest", label: "Contest" }}
    >
      {near.length === 0 ? (
        <p className="text-muc-nhat">
          {guest ? "Chưa có contest nào sắp tới." : "Chưa có buổi học hay contest nào sắp tới."}
        </p>
      ) : (
        <ul>
          {near.map(({ key, at, until, what, title, when, to }) => {
            const on = Date.parse(at) <= now;
            return (
              <li key={key} className="flex items-center gap-4">
                <span aria-hidden="true" className="tq-o-ngay">
                  <span>{dayNumber(at)}</span>
                  <span>Th {monthNumber(at)}</span>
                </span>
                <div className="min-w-0">
                  <Link to={to} className="tq-phu-dong font-semibold wrap-anywhere">
                    {title}
                  </Link>
                  <p className="text-sm text-muc-nhat wrap-anywhere">{what}</p>
                  <p className={`text-sm ${on ? "font-semibold text-la" : "text-muc-nhat"}`}>
                    {on ? `Đang diễn ra, tới ${moment(until)}` : when}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
