import type { TeacherClassroom } from "@thayquyt/contracts";
import { useState } from "react";
import { Link } from "react-router";
import { Lamp } from "../../lamp.tsx";
import { classDesk } from "../../lib/classes.ts";
import { subjectLine } from "../../lib/subjects.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { Panel } from "../../panel.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { sessionTime } from "../classes/parts.tsx";
import { Calendar, roomEntries } from "./calendar.tsx";

const SHOWN = 5;
/** Vài lớp đang dạy, kèm đủ lịch và bài của từng lớp. */
async function teachingRooms(): Promise<TeacherClassroom[]> {
  const active = (await classDesk.list()).filter((c) => c.status === "active").slice(0, SHOWN);
  const rooms = await Promise.all(active.map((c) => classDesk.get(c.id)));
  return rooms.filter((r) => r !== null);
}

/** Các lớp đang dạy và lịch của chính các lớp đó. */
export function Teaching() {
  const { state, retry } = useLoad(teachingRooms);
  return (
    <div className="tq-hang-doi">
      <Panel icon="people" title="Lớp đang dạy" more={{ to: "/soan/lop", label: "Tất cả lớp" }}>
        <LoadView state={state} retry={retry} what="các lớp đang dạy">
          {(rooms) =>
            rooms.length === 0 ? (
              <div className="p-5">
                <p className="mb-4">Chưa có lớp nào. Tạo lớp rồi đưa mã cho học sinh vào.</p>
                <ActionLink icon="people" to="/soan/lop">
                  Tạo lớp
                </ActionLink>
              </div>
            ) : (
              <ul className="tq-lop-day">
                {rooms.map((room) => (
                  <Room key={room.id} room={room} />
                ))}
              </ul>
            )
          }
        </LoadView>
      </Panel>
      {state.status !== "loading" && (
        <Calendar
          limit={4}
          rooms={state.status === "ready" ? state.data.flatMap(roomEntries) : []}
        />
      )}
    </div>
  );
}

function Room({ room }: { room: TeacherClassroom }) {
  const [now] = useState(() => Date.now());
  const waiting = room.cells.reduce((sum, c) => sum + c.waiting, 0);
  const running = room.assignments.filter(
    (a) => a.status === "published" && (a.dueAt === null || Date.parse(a.dueAt) > now),
  ).length;
  const next = room.schedules
    .filter((s) => !s.cancelled && Date.parse(s.endsAt) > now)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0];
  return (
    <li>
      <div className="min-w-0">
        <Link to={`/soan/lop/${room.id}`} className="tq-phu-dong font-bold wrap-anywhere">
          {room.name}
        </Link>
        <p className="text-sm text-muc-nhat">
          {subjectLine(room)}, {room.memberCount} học sinh
        </p>
      </div>
      <p className="text-sm">
        {running > 0 ? `${running} bài đang giao` : "Không có bài đang giao"}
        <span className="block text-muc-nhat">
          {next ? `Buổi tới: ${sessionTime(next)}` : "Chưa xếp buổi tới"}
        </span>
      </p>
      <Lamp den={waiting > 0 ? "vang" : "xanh"}>
        {waiting > 0 ? `${waiting} bài chờ chấm` : "Đã chấm hết"}
      </Lamp>
    </li>
  );
}
