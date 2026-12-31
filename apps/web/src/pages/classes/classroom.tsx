import { ActionIcon } from "@thayquyt/ui";
import type { Classroom, MySession, Schedule } from "@thayquyt/contracts";
import { subjectLine } from "../../lib/subjects.ts";
import { useCallback, useState } from "react";
import { Link, useParams } from "react-router";
import { ATTENDANCE } from "../../lib/class-labels.ts";
import { classes } from "../../lib/classes.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { NotHere } from "../../not-here.tsx";
import { PageHead } from "../../page-head.tsx";
import { AssignmentList, ExamList, isOn, isTodo, MeetingLink, sessionTime } from "./parts.tsx";

export function ClassroomPage() {
  const { id = "" } = useParams();
  const load = useCallback(() => classes.get(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="lớp">
      {(room) =>
        room ? (
          <View room={room} />
        ) : (
          <NotHere title="Em không ở trong lớp này">
            Có thể lớp đã đóng hoặc đường dẫn bị gõ sai. <Link to="/lop">Xem các lớp của em</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

function View({ room }: { room: Classroom }) {
  const [now] = useState(() => Date.now());
  const { name, teacher, description, schedules, assignments, exams } = room;
  const ahead = schedules.filter((s) => Date.parse(s.endsAt) > now);
  const past = schedules.filter((s) => Date.parse(s.endsAt) <= now).toReversed();
  const next = ahead.find((s) => !s.cancelled);
  const todo = assignments.filter(isTodo);
  const others = assignments.filter((a) => !isTodo(a));
  return (
    <>
      <title>{`${name} - ThayQuyt`}</title>
      <PageHead
        icon="people"
        title={name}
        back={{ to: "/lop", label: "Lớp của em" }}
        lead={`${subjectLine(room)}, ${teacher} dạy.`}
      >
        {description && (
          <p className="mt-2 max-w-prose whitespace-pre-line wrap-anywhere">{description}</p>
        )}
      </PageHead>
      {next && <Next session={next} on={isOn(next, now)} />}
      <div className="mt-6 grid items-start gap-x-6 gap-y-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="bai-giao" className="min-w-0">
          <h2 id="bai-giao" className="mb-3 text-xl">
            Bài cần nộp
          </h2>
          {todo.length > 0 ? (
            <AssignmentList items={todo} now={now} />
          ) : (
            <p>{assignments.length === 0 ? "Thầy cô chưa giao bài nào." : "Không còn bài nào."}</p>
          )}
          {others.length > 0 && (
            <>
              <h3 className="mt-8 mb-3 text-xl">Bài khác</h3>
              <AssignmentList items={others} now={now} />
            </>
          )}
        </section>
        <div className="grid min-w-0 gap-8">
          {exams.length > 0 && (
            <section aria-labelledby="ky-thi" className="min-w-0">
              <h2 id="ky-thi" className="mb-3 text-xl">
                Kỳ thi
              </h2>
              <ExamList items={exams} now={now} />
            </section>
          )}
          <section aria-labelledby="lich-hoc" className="min-w-0">
            <h2 id="lich-hoc" className="mb-3 text-xl">
              Lịch học
            </h2>
            {ahead.length > 0 ? (
              <Sessions items={ahead.slice(0, SOON)} />
            ) : (
              <p>Chưa có buổi nào sắp tới.</p>
            )}
            {ahead.length > SOON && (
              <Older title={`${ahead.length - SOON} buổi sau nữa`} items={ahead.slice(SOON)} />
            )}
            {past.length > 0 && <Older title={`${past.length} buổi đã qua`} items={past} over />}
          </section>
        </div>
      </div>
    </>
  );
}

/** Lịch hằng tuần có thể dài cả học kỳ, nên chỉ mở sẵn mấy buổi gần nhất. */
const SOON = 4;

function Older({ title, ...list }: { title: string; items: MySession[]; over?: boolean }) {
  return (
    <details className="mt-3">
      <summary className="flex min-h-11 cursor-pointer items-center font-medium">{title}</summary>
      <Sessions {...list} />
    </details>
  );
}

function Next({ session, on }: { session: Schedule; on: boolean }) {
  return (
    <div className="tq-khung mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 p-5">
      <span className="tq-o-hinh">
        <ActionIcon name="clock" size={28} />
      </span>
      <div className="min-w-0 flex-1 basis-60">
        <p className="font-tieu text-lg font-bold wrap-anywhere">
          {on ? "Đang học: " : "Buổi tới: "}
          {session.title}
        </p>
        <p className="text-muc-nhat">{sessionTime(session)}</p>
      </div>
      <MeetingLink schedule={session} main={on} />
      {!session.meetingUrl && <p className="text-muc-nhat">Buổi này chưa có link.</p>}
    </div>
  );
}

function Sessions({ items, over = false }: { items: MySession[]; over?: boolean }) {
  return (
    <ul className="tq-ds">
      {items.map((s) => (
        <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-1">
          <div className="min-w-0">
            <p className="font-medium wrap-anywhere">{s.title}</p>
            <p className="text-sm text-muc-nhat">{sessionTime(s)}</p>
          </div>
          {s.cancelled ? (
            <span className="tq-nhan" data-mau="do">
              Nghỉ
            </span>
          ) : s.attendance ? (
            <span className="tq-nhan" data-mau={s.attendance === "absent" ? "do" : undefined}>
              {ATTENDANCE[s.attendance]}
            </span>
          ) : (
            !over && <MeetingLink schedule={s} />
          )}
        </li>
      ))}
    </ul>
  );
}
