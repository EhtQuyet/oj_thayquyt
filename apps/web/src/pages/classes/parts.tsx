import type { AssignmentSummary, ExamSummary, Schedule } from "@thayquyt/contracts";
import { Link } from "react-router";
import { Lamp } from "../../lamp.tsx";
import { MEETINGS, num } from "../../lib/class-labels.ts";
import { moment, period } from "../../lib/time.ts";

/** Vào phòng học sớm chừng này là vừa. */
const EARLY_MS = 15 * 60_000;
export const isOn = ({ startsAt, endsAt, cancelled }: Schedule, now: number) =>
  !cancelled && Date.parse(startsAt) - EARLY_MS <= now && now <= Date.parse(endsAt);

export function MeetingLink({ schedule, main = false }: { schedule: Schedule; main?: boolean }) {
  const { meetingUrl, meetingProvider } = schedule;
  if (!meetingUrl || schedule.cancelled) return null;
  return (
    <a
      href={meetingUrl}
      target="_blank"
      rel="noreferrer"
      className={main ? "tq-nut" : "inline-flex min-h-11 items-center"}
      data-kieu={main ? "primary" : undefined}
    >
      Vào {MEETINGS[meetingProvider ?? "other"]}
    </a>
  );
}

export const sessionTime = ({ startsAt, endsAt }: Schedule) => period(startsAt, endsAt);

function assignmentState({ doneCount, itemCount, open, score, points }: AssignmentSummary) {
  if (itemCount > 0 && doneCount === itemCount) {
    const text = score === null ? "Đã nộp đủ" : `${num(score)} trên ${points} điểm`;
    return { den: "xanh" as const, text };
  }
  if (!open) return { den: "do" as const, text: doneCount ? "Hết hạn, nộp thiếu" : "Hết hạn" };
  if (doneCount > 0) return { den: "vang" as const, text: `Xong ${doneCount} trên ${itemCount}` };
  return { den: undefined, text: "Chưa làm" };
}
export const isTodo = (a: AssignmentSummary) => a.open && a.doneCount < a.itemCount;

export const dueText = (dueAt: string | null) =>
  dueAt === null ? "Không có hạn" : `Hạn ${moment(dueAt)}`;

export function AssignmentList({
  items,
  now,
  showClass = false,
}: {
  items: AssignmentSummary[];
  now: number;
  showClass?: boolean;
}) {
  return (
    <ul className="border-t-3 border-ke">
      {items.map((a) => {
        const soon = !a.open && a.opensAt !== null && now < Date.parse(a.opensAt);
        const { den, text } = soon
          ? { den: undefined, text: `Mở lúc ${moment(a.opensAt ?? "")}` }
          : assignmentState(a);
        return (
          <li
            key={a.id}
            className="grid items-center gap-x-6 border-b-3 border-ke py-2 md:grid-cols-[minmax(0,1fr)_15rem_14rem]"
          >
            <div className="min-w-0">
              <Link
                to={`/bai-giao/${a.id}`}
                className="inline-flex min-h-11 items-center wrap-anywhere"
              >
                {a.title}
              </Link>
              {showClass && <p className="text-sm text-muc-nhat">{a.classroom.name}</p>}
            </div>
            <span className="text-muc-nhat">{dueText(a.dueAt)}</span>
            <Lamp den={den}>{text}</Lamp>
          </li>
        );
      })}
    </ul>
  );
}

/** Kỳ thi đang ở đâu so với giờ này. */
export function examPhase(
  { startsAt, endsAt }: Pick<ExamSummary, "startsAt" | "endsAt">,
  now: number,
) {
  if (!startsAt || !endsAt) return "unset";
  if (now < Date.parse(startsAt)) return "soon";
  return now < Date.parse(endsAt) ? "open" : "over";
}

export function ExamList({ items, now }: { items: ExamSummary[]; now: number }) {
  return (
    <ul className="border-t-3 border-ke">
      {items.map((exam) => {
        const phase = examPhase(exam, now);
        const lamp =
          exam.attempt?.status === "SUBMITTED"
            ? { den: "xanh" as const, text: "Đã nộp" }
            : exam.attempt
              ? { den: "vang" as const, text: "Đang làm bài" }
              : phase === "open"
                ? { den: "vang" as const, text: "Đang mở" }
                : { den: undefined, text: phase === "over" ? "Đã đóng" : "Chưa tới giờ" };
        return (
          <li
            key={exam.id}
            className="grid items-center gap-x-6 border-b-3 border-ke py-2 md:grid-cols-[minmax(0,1fr)_19rem_10rem]"
          >
            <Link
              to={`/thi/${exam.id}`}
              className="inline-flex min-h-11 items-center justify-self-start wrap-anywhere"
            >
              {exam.title}
            </Link>
            <span className="text-muc-nhat">
              {exam.startsAt && exam.endsAt && period(exam.startsAt, exam.endsAt)}
            </span>
            <Lamp den={lamp.den}>{lamp.text}</Lamp>
          </li>
        );
      })}
    </ul>
  );
}
