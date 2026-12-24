import {
  addMemberBodySchema,
  type AddScheduleBody,
  addScheduleBodySchema,
  ATTENDANCE_OPENS_MS,
  type AttendanceSheet,
  type AttendanceStatus,
  type CancelScope,
  MAX_REPEAT_WEEKS,
  type TeacherSchedule,
  type AssignmentStatus,
  type ProgressCell,
  type Schedule,
  type TeacherAssignmentSummary,
  type TeacherClassroom,
} from "@thayquyt/contracts";
import { Button, TextAreaField, TextField, useConfirm } from "@thayquyt/ui";
import { type FormEvent, type ReactNode, useCallback, useState } from "react";
import { Link, useParams } from "react-router";
import { DeskHead } from "../../../page-head.tsx";
import { Lamp } from "../../../lamp.tsx";
import { fieldErrors } from "../../../lib/api.ts";
import { ATTENDANCE, num } from "../../../lib/class-labels.ts";
import { classDesk } from "../../../lib/classes.ts";
import { moment, period } from "../../../lib/time.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { useSubmit } from "../../../lib/use-submit.ts";
import { LoadView } from "../../../load-view.tsx";
import { NotHere } from "../../../not-here.tsx";
import { TaskFailure, useTask } from "../../../task.tsx";
import { FormFailure } from "../../account/parts.tsx";
import { dueText, examPhase, MeetingLink, sessionTime } from "../../classes/parts.tsx";
import { MomentField, NewForm, useSection } from "./parts.tsx";
import { Report } from "./report.tsx";

export function TeachClassroomPage() {
  const { id = "" } = useParams();
  const load = useCallback(() => classDesk.get(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="lớp">
      {(room) =>
        room ? (
          <View key={room.id} initial={room} />
        ) : (
          <NotHere title="Không có lớp này">
            Có thể đây là lớp của giáo viên khác. <Link to="/soan/lop">Về danh sách lớp</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

const SECTIONS = {
  "bai-giao": "Bài giao",
  "ky-thi": "Kỳ thi",
  lich: "Lịch học",
  lop: "Học sinh",
  "bao-cao": "Báo cáo",
};

interface PaneProps {
  room: TeacherClassroom;
  onChange: (room: TeacherClassroom) => void;
}

function View({ initial }: { initial: TeacherClassroom }) {
  const [room, setRoom] = useState(initial);
  // Lớp chưa có ai thì việc đầu tiên là đưa mã cho học sinh.
  const { here, tabs } = useSection(SECTIONS, room.members.length > 0 ? "bai-giao" : "lop");
  const pane = { room, onChange: setRoom };
  return (
    <>
      <title>{`${room.name} - ThayQuyt`}</title>
      <DeskHead
        title={room.name}
        back={{ to: "/soan/lop", label: "Lớp" }}
        lead={
          <>
            {room.memberCount} học sinh. Mã lớp{" "}
            <span className="font-ma font-medium text-muc">{room.joinCode}</span>
            {room.status === "archived" && (
              <span className="block text-but-do">Lớp đã cất. Học sinh không mở được.</span>
            )}
          </>
        }
      />
      {tabs}
      <div className="pt-6">
        {here === "bai-giao" && <Homework {...pane} />}
        {here === "ky-thi" && <Exams {...pane} />}
        {here === "lich" && <Sessions {...pane} />}
        {here === "lop" && <Members {...pane} />}
        {here === "bao-cao" && <Report id={room.id} />}
      </div>
    </>
  );
}

/** Tiêu đề của một phần kèm nút tạo mới; bấm thì mở ô đặt tên. */
function Head({
  title,
  action,
  form,
  start = false,
}: {
  title: string;
  action: string;
  form: (close: () => void) => ReactNode;
  start?: boolean;
}) {
  const [open, setOpen] = useState(start);
  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl">{title}</h2>
        <Button
          variant={open ? "secondary" : "primary"}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Để sau" : action}
        </Button>
      </div>
      {open && form(() => setOpen(false))}
    </div>
  );
}

// ---- Bài giao ----

const ASSIGNMENT_STATUS: Record<AssignmentStatus, string> = {
  draft: "Đang soạn, học sinh chưa thấy",
  published: "Đang giao",
  archived: "Đã cất",
};

function Homework({ room }: PaneProps) {
  const [now] = useState(() => Date.now());
  const given = room.assignments.filter((a) => a.status === "published");
  const others = room.assignments.filter((a) => a.status !== "published");
  const notes = attention(room, given, now);
  return (
    <>
      <Head
        title={notes.length > 0 ? "Cần chú ý" : "Bài giao"}
        action="Giao bài mới"
        form={() => (
          <NewForm
            label="Tên bài giao"
            placeholder="Tuần 3: vòng lặp for"
            action="Tạo và soạn"
            create={async (title) =>
              `/soan/bai-giao/${(await classDesk.createAssignment(room.id, title)).id}`
            }
          />
        )}
      />
      {notes.length > 0 && (
        <ul className="mb-10 tq-ds">
          {notes.map(({ key, link, title, text }) => (
            <li key={key}>
              <Link to={link} className="tq-phu-dong wrap-anywhere">
                {title}
              </Link>
              <p className="wrap-anywhere">{text}</p>
            </li>
          ))}
        </ul>
      )}
      {given.length === 0 && others.length === 0 && (
        <p>Chưa giao bài nào. Bài giao gồm bài code, Scratch, trắc nghiệm hoặc câu hỏi viết.</p>
      )}
      {given.length > 0 && <Matrix room={room} given={given} />}
      {others.length > 0 && (
        <section aria-labelledby="bai-khac" className="mt-10">
          <h2 id="bai-khac" className="mb-3 text-2xl">
            Bài chưa giao và đã cất
          </h2>
          <ul className="tq-ds">
            {others.map((a) => (
              <li
                key={a.id}
                className="grid items-center gap-x-6 md:grid-cols-[minmax(0,1fr)_19rem]"
              >
                <Link
                  to={`/soan/bai-giao/${a.id}`}
                  className="tq-phu-dong justify-self-start wrap-anywhere"
                >
                  {a.title}
                </Link>
                <span className="text-muc-nhat">{ASSIGNMENT_STATUS[a.status]}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

const NAMES_SHOWN = 6;
const nameList = (names: string[]) =>
  names.length <= NAMES_SHOWN
    ? names.join(", ")
    : `${names.slice(0, NAMES_SHOWN).join(", ")} và ${names.length - NAMES_SHOWN} em nữa`;
/** Dưới chừng này em có điểm thì chưa kết luận được là bài khó. */
const ENOUGH = 3;

/** Việc giáo viên nên xem trước: bài chờ chấm, em chưa nộp khi đã quá hạn, bài nhiều em thấp điểm. */
function attention(room: TeacherClassroom, given: TeacherAssignmentSummary[], now: number) {
  return given.flatMap((a) => {
    const link = `/soan/bai-giao/${a.id}`;
    const cells = room.cells.filter((c) => c.assignmentId === a.id);
    const waiting = cells.reduce((sum, c) => sum + c.waiting, 0);
    const missing = cells.filter((c) => c.done < a.itemCount).map((c) => c.userId);
    const graded = cells.filter((c) => c.score !== null && c.done === a.itemCount && !c.waiting);
    const low = graded.filter((c) => (c.score ?? 0) < a.points / 2);
    const notes: string[] = [];
    if (waiting > 0) notes.push(`${waiting} bài chờ chấm.`);
    if (a.dueAt && Date.parse(a.dueAt) < now && missing.length > 0) {
      const names = room.members.filter((m) => missing.includes(m.id)).map((m) => m.displayName);
      notes.push(`Quá hạn mà chưa nộp đủ: ${nameList(names)}.`);
    }
    if (graded.length >= ENOUGH && low.length * 2 >= graded.length) {
      notes.push(`${low.length} trên ${graded.length} em dưới nửa số điểm.`);
    }
    return notes.length > 0 ? [{ key: a.id, link, title: a.title, text: notes.join(" ") }] : [];
  });
}

/** Bài hẹn giờ mà chưa tới lúc: học sinh chưa làm được nên không tính là thiếu bài. */
const notOpen = (a: TeacherAssignmentSummary, now: number) =>
  a.opensAt !== null && Date.parse(a.opensAt) > now;

function Matrix({ room, given }: { room: TeacherClassroom; given: TeacherAssignmentSummary[] }) {
  const [now] = useState(() => Date.now());
  const columns = given.toSorted((a, b) => Number(notOpen(a, now)) - Number(notOpen(b, now)));
  const cellOf = (userId: string, assignmentId: string) =>
    room.cells.find((c) => c.userId === userId && c.assignmentId === assignmentId);
  return (
    <section>
      <h2 id="theo-doi" className="mb-3 text-2xl">
        Theo dõi
      </h2>
      <div className="tq-bang" tabIndex={0} role="region" aria-labelledby="theo-doi">
        <table className="min-w-full">
          <thead>
            <tr>
              <th scope="col">Học sinh</th>
              {columns.map((a) => (
                <th key={a.id} scope="col" className="min-w-44 max-w-64">
                  <Link
                    to={`/soan/bai-giao/${a.id}`}
                    title={a.title}
                    className="inline-flex min-h-11 items-end"
                  >
                    <span className="line-clamp-3 wrap-anywhere">{a.title}</span>
                  </Link>
                  <span className="block text-sm text-muc-nhat">{dueText(a.dueAt)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {room.members.map((m) => (
              <tr key={m.id}>
                <th scope="row" className="max-w-40 min-w-32 wrap-anywhere sm:max-w-56 sm:min-w-44">
                  {m.displayName}
                </th>
                {columns.map((a) => (
                  <td key={a.id}>
                    <Progress cell={cellOf(m.id, a.id)} assignment={a} closed={notOpen(a, now)} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {room.members.length === 0 && <p className="mt-3">Lớp chưa có học sinh nào.</p>}
    </section>
  );
}

function Progress({
  cell,
  assignment: { itemCount, points },
  closed,
}: {
  cell: ProgressCell | undefined;
  assignment: TeacherAssignmentSummary;
  closed: boolean;
}) {
  if (!cell || (cell.done === 0 && cell.score === null)) {
    return <span className="text-muc-nhat">{closed ? "Chưa mở" : "Chưa nộp"}</span>;
  }
  const full = cell.done >= itemCount;
  return (
    <Lamp den={cell.waiting > 0 || !full ? "vang" : "xanh"}>
      {cell.score === null ? `${cell.done} trên ${itemCount} mục` : `${num(cell.score)}/${points}`}
      {cell.waiting > 0 && ", chờ chấm"}
      {cell.score !== null && !full && ", nộp thiếu"}
      {cell.late && <span className="text-but-do">, trễ</span>}
    </Lamp>
  );
}

// ---- Kỳ thi ----

const LAMPS = { unset: undefined, soon: undefined, open: "vang", over: "xanh" } as const;
const PHASES = { unset: "Chưa đặt giờ", soon: "Chờ tới giờ", open: "Đang mở", over: "Đã đóng" };

function Exams({ room }: PaneProps) {
  const [now] = useState(() => Date.now());
  return (
    <>
      <Head
        title="Kỳ thi"
        action="Kỳ thi mới"
        form={() => (
          <NewForm
            label="Tên kỳ thi"
            placeholder="Kiểm tra giữa kỳ"
            action="Tạo và soạn"
            create={async (title) =>
              `/soan/ky-thi/${(await classDesk.createExam(room.id, title)).id}`
            }
          />
        )}
      />
      {room.exams.length === 0 ? (
        <p>Chưa có kỳ thi nào. Kỳ thi có giờ mở, giờ đóng và đồng hồ riêng cho từng em.</p>
      ) : (
        <ul className="tq-ds">
          {room.exams.map((exam) => {
            const phase = examPhase(exam, now);
            const live = exam.status === "published";
            return (
              <li
                key={exam.id}
                className="grid items-center gap-x-6 md:grid-cols-[minmax(0,1fr)_19rem_12rem]"
              >
                <Link
                  to={`/soan/ky-thi/${exam.id}`}
                  className="tq-phu-dong justify-self-start wrap-anywhere"
                >
                  {exam.title}
                </Link>
                <span className="text-muc-nhat">
                  {exam.startsAt && exam.endsAt ? period(exam.startsAt, exam.endsAt) : PHASES.unset}
                </span>
                <Lamp den={!live ? undefined : LAMPS[phase]}>
                  {live ? PHASES[phase] : "Đang soạn"}
                </Lamp>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

// ---- Lịch học ----

/** Lịch cả năm học thì dài, nên chỉ mở sẵn chừng này buổi. */
const SOON = 6;

function Sessions({ room, onChange }: PaneProps) {
  const [now] = useState(() => Date.now());
  const [open, setOpen] = useState<{ id: string; what: "edit" | "roll" } | null>(null);
  const [all, setAll] = useState(false);
  const { busy, failure, run } = useTask();
  const [ask, dialog] = useConfirm();
  const ahead = room.schedules.filter((s) => Date.parse(s.endsAt) > now);
  const past = room.schedules.filter((s) => Date.parse(s.endsAt) <= now).toReversed();
  const unmarked = past.filter((s) => !s.cancelled && s.marked === 0).length;
  const toggle = (id: string, what: "edit" | "roll") =>
    setOpen(open?.id === id && open.what === what ? null : { id, what });

  async function cancel(s: TeacherSchedule, scope: CancelScope) {
    const rest = scope === "following";
    const yes = await ask({
      title: rest ? `Huỷ lịch "${s.title}" từ buổi này?` : `Báo nghỉ buổi "${s.title}"?`,
      text: rest
        ? `Buổi ${moment(s.startsAt)} và mọi buổi sau của lịch hằng tuần này đều huỷ. Cả lớp nhận một thông báo.`
        : `Cả lớp nhận thông báo nghỉ buổi ${moment(s.startsAt)}.`,
      action: rest ? "Huỷ các buổi này" : "Báo nghỉ",
    });
    if (yes) await run(async () => onChange(await classDesk.cancelSchedule(s.id, scope)));
  }
  const row = (s: TeacherSchedule, over: boolean) => {
    const ready = Date.parse(s.startsAt) - now <= ATTENDANCE_OPENS_MS;
    const editing = open?.id === s.id && open.what === "edit";
    const rolling = open?.id === s.id && open.what === "roll";
    return (
      <li key={s.id}>
        <div className="grid items-center gap-x-6 gap-y-1 xl:grid-cols-[minmax(0,1fr)_17rem_auto]">
          <div className="min-w-0">
            <p className="wrap-anywhere">{s.title}</p>
            {s.marked > 0 && (
              <p className="text-sm text-muc-nhat">
                Có mặt {s.attended} trên {s.marked} em
              </p>
            )}
          </div>
          <span className="text-muc-nhat">{sessionTime(s)}</span>
          {s.cancelled ? (
            <span className="text-but-do">Đã báo nghỉ</span>
          ) : (
            <span className="flex flex-wrap items-center gap-2 py-1 xl:justify-end">
              {!over && <MeetingLink schedule={s} />}
              {ready && (
                <Button
                  variant="secondary"
                  aria-expanded={rolling}
                  disabled={room.members.length === 0}
                  onClick={() => toggle(s.id, "roll")}
                >
                  {rolling ? "Đóng" : s.marked > 0 ? "Sửa điểm danh" : "Điểm danh"}
                </Button>
              )}
              {!over && (
                <>
                  <Button
                    variant="secondary"
                    aria-expanded={editing}
                    onClick={() => toggle(s.id, "edit")}
                  >
                    {editing ? "Thôi" : "Sửa"}
                  </Button>
                  <Button variant="danger" disabled={busy} onClick={() => void cancel(s, "one")}>
                    Báo nghỉ
                  </Button>
                  {s.weekly && (
                    <Button
                      variant="danger"
                      disabled={busy}
                      onClick={() => void cancel(s, "following")}
                    >
                      Huỷ từ buổi này
                    </Button>
                  )}
                </>
              )}
            </span>
          )}
        </div>
        {editing && (
          <SessionForm
            initial={s}
            action="Lưu và báo cho lớp"
            send={async (body) => {
              onChange(await classDesk.saveSchedule(s.id, body));
              setOpen(null);
            }}
          />
        )}
        {rolling && (
          <RollCall
            id={s.id}
            title={s.title}
            onSaved={(next) => {
              onChange(next);
              setOpen(null);
            }}
          />
        )}
      </li>
    );
  };
  return (
    <>
      {dialog}
      <Head
        title="Lịch học"
        action="Thêm buổi học"
        form={(close) => (
          <SessionForm
            repeatable
            action="Thêm và báo cho lớp"
            send={async (body) => {
              onChange(await classDesk.addSchedule(room.id, body));
              close();
            }}
          />
        )}
      />
      <TaskFailure failure={failure} />
      {ahead.length === 0 && <p>Chưa có buổi nào sắp tới.</p>}
      <ul className={ahead.length > 0 ? "tq-ds" : ""}>
        {(all ? ahead : ahead.slice(0, SOON)).map((s) => row(s, false))}
      </ul>
      {ahead.length > SOON && (
        <Button variant="secondary" className="mt-4" onClick={() => setAll(!all)}>
          {all ? "Thu gọn" : `Xem thêm ${ahead.length - SOON} buổi`}
        </Button>
      )}
      {past.length > 0 && (
        <details className="mt-8">
          <summary className="min-h-11 cursor-pointer text-xl">
            {past.length} buổi đã qua
            {unmarked > 0 && `, ${unmarked} buổi chưa điểm danh`}
          </summary>
          <ul className="mt-2 tq-ds">{past.map((s) => row(s, true))}</ul>
        </details>
      )}
    </>
  );
}

const MARKS = Object.keys(ATTENDANCE) as AttendanceStatus[];

function RollCall({
  id,
  title,
  onSaved,
}: {
  id: string;
  title: string;
  onSaved: (room: TeacherClassroom) => void;
}) {
  const load = useCallback(() => classDesk.attendance(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView state={state} retry={retry} what="danh sách lớp">
      {({ students }) => <RollForm id={id} title={title} students={students} onSaved={onSaved} />}
    </LoadView>
  );
}

function RollForm({
  id,
  title,
  students,
  onSaved,
}: {
  id: string;
  title: string;
  students: AttendanceSheet["students"];
  onSaved: (room: TeacherClassroom) => void;
}) {
  // Phần lớn các em có mặt, nên chỉ cần bấm vào em trễ hoặc nghỉ.
  const [marks, setMarks] = useState<Record<string, AttendanceStatus>>(() =>
    Object.fromEntries(students.map((s) => [s.id, s.status ?? "present"])),
  );
  const { busy, failure, run } = useTask();
  const total = (status: AttendanceStatus) =>
    Object.values(marks).filter((m) => m === status).length;
  return (
    <form
      aria-label={`Điểm danh ${title}`}
      className="mt-4 mb-2"
      onSubmit={(e) => {
        e.preventDefault();
        const list = Object.entries(marks).map(([userId, status]) => ({ userId, status }));
        void run(async () => onSaved(await classDesk.saveAttendance(id, { marks: list })));
      }}
    >
      <p className="text-muc-nhat">
        Mọi em được chọn sẵn là có mặt. Bấm vào em đi trễ hoặc nghỉ rồi lưu.
      </p>
      <ul className="mt-3 grid gap-x-10 2xl:grid-cols-2">
        {students.map((s) => (
          <li key={s.id} className="border-t border-ke py-2">
            <fieldset className="grid items-center gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,1fr)_auto]">
              <legend className="float-left font-medium wrap-anywhere">{s.displayName}</legend>
              <div className="tq-diem-danh">
                {MARKS.map((status) => (
                  <label key={status} data-muc={status}>
                    <input
                      type="radio"
                      name={`em-${s.id}`}
                      className="sr-only"
                      checked={marks[s.id] === status}
                      onChange={() => setMarks({ ...marks, [s.id]: status })}
                    />
                    {ATTENDANCE[status]}
                  </label>
                ))}
              </div>
            </fieldset>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Button type="submit" disabled={busy}>
          {busy ? "Đang lưu" : "Lưu điểm danh"}
        </Button>
        <p role="status">
          {MARKS.filter((m) => total(m) > 0)
            .map((m) => `${ATTENDANCE[m]} ${total(m)}`)
            .join(", ")}
        </p>
        <TaskFailure failure={failure} />
      </div>
    </form>
  );
}

/** Cho thấy buổi cuối rơi vào ngày nào, để không lỡ tạo quá kỳ nghỉ. */
const lastSession = (startsAt: string | null, weeks: number) =>
  startsAt && Number.isInteger(weeks) && weeks >= 1 && weeks <= MAX_REPEAT_WEEKS
    ? `Buổi cuối: ${moment(new Date(Date.parse(startsAt) + (weeks - 1) * 7 * 86_400_000).toISOString())}. Trùng ngày nghỉ thì báo nghỉ riêng buổi đó.`
    : `Từ 1 tới ${MAX_REPEAT_WEEKS} buổi, cùng giờ mỗi tuần.`;

function SessionForm({
  initial,
  action,
  repeatable = false,
  send,
}: {
  initial?: Schedule;
  action: string;
  repeatable?: boolean;
  send: (body: AddScheduleBody) => Promise<void>;
}) {
  const [draft, setDraft] = useState({
    title: initial?.title ?? "",
    startsAt: initial?.startsAt ?? null,
    endsAt: initial?.endsAt ?? null,
    meetingUrl: initial?.meetingUrl ?? "",
  });
  const [weekly, setWeekly] = useState(false);
  const [weeks, setWeeks] = useState("12");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { busy, failure, run } = useTask();
  const edit = (change: Partial<typeof draft>) => setDraft({ ...draft, ...change });

  async function save(event: FormEvent) {
    event.preventDefault();
    const body = {
      ...draft,
      startsAt: draft.startsAt ?? "",
      endsAt: draft.endsAt ?? "",
      weeks: weekly ? weeks : 1,
    };
    const parsed = addScheduleBodySchema.safeParse(body);
    setErrors(
      parsed.success
        ? {}
        : fieldErrors(
            parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
          ),
    );
    if (parsed.success) await run(() => send(body));
  }
  return (
    <form
      noValidate
      aria-label="Buổi học"
      className="tq-khung mt-6 grid max-w-3xl gap-5 p-5 sm:grid-cols-2"
      onSubmit={(e) => void save(e)}
    >
      <div className="sm:col-span-2">
        <TextField
          name="title"
          label="Buổi học về gì"
          placeholder="Buổi 5: mảng một chiều"
          maxLength={120}
          value={draft.title}
          onChange={(e) => edit({ title: e.target.value })}
          error={errors.title}
        />
      </div>
      <MomentField
        name="startsAt"
        label="Bắt đầu"
        value={draft.startsAt}
        onChange={(startsAt) => edit({ startsAt })}
        error={errors.startsAt}
      />
      <MomentField
        name="endsAt"
        label="Kết thúc"
        value={draft.endsAt}
        onChange={(endsAt) => edit({ endsAt })}
        error={errors.endsAt}
      />
      <div className="sm:col-span-2">
        <TextField
          name="meetingUrl"
          label="Link Google Meet hoặc Zoom"
          hint="Chỉ học sinh trong lớp thấy link này. Học tại lớp thì bỏ trống."
          type="url"
          autoComplete="off"
          placeholder="https://meet.google.com/..."
          value={draft.meetingUrl}
          onChange={(e) => edit({ meetingUrl: e.target.value })}
          error={errors.meetingUrl}
        />
      </div>
      {repeatable && (
        <div className="grid items-start gap-x-6 gap-y-3 sm:col-span-2 sm:grid-cols-2">
          <label className="inline-flex min-h-11 items-center gap-3 font-semibold">
            <input
              type="checkbox"
              className="size-5 shrink-0"
              checked={weekly}
              onChange={(e) => setWeekly(e.target.checked)}
            />
            Lặp lại hằng tuần
          </label>
          {weekly && (
            <TextField
              name="weeks"
              type="number"
              min={1}
              max={MAX_REPEAT_WEEKS}
              label="Số buổi"
              value={weeks}
              onChange={(e) => setWeeks(e.target.value)}
              error={errors.weeks}
              hint={lastSession(draft.startsAt, Number(weeks))}
            />
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-5 sm:col-span-2">
        <Button type="submit" disabled={busy}>
          {busy ? "Đang lưu" : action}
        </Button>
        <TaskFailure failure={failure} />
      </div>
    </form>
  );
}

// ---- Học sinh và thông tin lớp ----

function Members({ room, onChange }: PaneProps) {
  const { busy, failure, run } = useTask();
  const [ask, dialog] = useConfirm();
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}/lop?ma=${room.joinCode}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  async function change() {
    const yes = await ask({
      title: "Đổi mã lớp?",
      text: "Mã và link cũ hết dùng ngay. Học sinh đã vào lớp thì vẫn ở lại.",
      action: "Đổi mã",
    });
    if (!yes) return;
    setCopied(false);
    await run(async () => onChange(await classDesk.changeCode(room.id)));
  }
  async function remove(id: string, name: string) {
    const yes = await ask({
      title: `Đưa ${name} ra khỏi lớp?`,
      text: "Em này không xem được bài và link học nữa, cũng không tự vào lại bằng mã được. Bài đã nộp vẫn còn.",
      action: "Đưa ra khỏi lớp",
    });
    if (yes) await run(async () => onChange(await classDesk.removeMember(room.id, id)));
  }
  return (
    <div className="grid items-start gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      {dialog}
      <div className="min-w-0">
        <section aria-labelledby="ma-lop" className="tq-khung mb-8 p-5">
          <h2 id="ma-lop">Mã lớp</h2>
          <p className="font-ma my-3 text-2xl sm:text-3xl">{room.joinCode}</p>
          <p>Học sinh mở mục Lớp rồi gõ mã này, hoặc bấm thẳng vào link:</p>
          <p className="wrap-anywhere">{link}</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              variant={room.members.length === 0 ? "primary" : "secondary"}
              onClick={() => void copy()}
            >
              Chép link
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => void change()}>
              Đổi mã
            </Button>
            <span role="status">{copied && "Đã chép"}</span>
          </div>
        </section>
        <h2 className="text-2xl">Học sinh ({room.members.length})</h2>
        <TaskFailure failure={failure} />
        <ul className="mt-3 tq-ds">
          {room.members.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-6">
              <span className="min-w-0 wrap-anywhere">{m.displayName}</span>
              <Button
                variant="secondary"
                className="shrink-0 whitespace-nowrap"
                disabled={busy}
                aria-label={`Đưa ${m.displayName} ra khỏi lớp`}
                onClick={() => void remove(m.id, m.displayName)}
              >
                Đưa ra
              </Button>
            </li>
          ))}
        </ul>
        {room.members.length === 0 && <p className="mt-3">Chưa có ai vào lớp.</p>}
        <AddMember room={room} onChange={onChange} />
      </div>
      <ClassForm room={room} onChange={onChange} />
    </div>
  );
}

function AddMember({ room, onChange }: PaneProps) {
  const [round, setRound] = useState(0);
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: addMemberBodySchema,
    async send({ email }) {
      onChange(await classDesk.addMember(room.id, email));
      setRound((n) => n + 1);
    },
  });
  return (
    <form
      key={round}
      noValidate
      aria-label="Thêm học sinh"
      className="mt-6 grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]"
      onSubmit={(e) => void onSubmit(e)}
    >
      <TextField
        name="email"
        type="email"
        label="Thêm bằng email"
        hint="Học sinh phải có tài khoản ThayQuyt trước."
        autoComplete="off"
        error={errors.email}
      />
      <Button type="submit" variant="secondary" disabled={pending} className="sm:mb-6">
        {pending ? "Đang thêm" : "Thêm"}
      </Button>
      {failure && <FormFailure>{failure.message}</FormFailure>}
    </form>
  );
}

function ClassForm({ room, onChange }: PaneProps) {
  const [name, setName] = useState(room.name);
  const [description, setDescription] = useState(room.description);
  const { busy, failure, run } = useTask();
  const [ask, dialog] = useConfirm();
  const same = name === room.name && description === room.description;
  const away = room.status === "archived";

  async function archive() {
    const yes =
      away ||
      (await ask({
        title: `Cất lớp "${room.name}"?`,
        text: "Học sinh không mở được lớp, bài giao và kỳ thi nữa. Bài đã nộp vẫn còn, thầy cô mở lại lúc nào cũng được.",
        action: "Cất lớp",
      }));
    if (!yes) return;
    const status = away ? "active" : "archived";
    await run(async () => onChange(await classDesk.update(room.id, { status })));
  }
  return (
    <form
      noValidate
      aria-label="Thông tin lớp"
      className="grid min-w-0 gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => onChange(await classDesk.update(room.id, { name, description })));
      }}
    >
      {dialog}
      <h2 className="text-2xl">Thông tin lớp</h2>
      <TextField
        name="name"
        label="Tên lớp"
        maxLength={80}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <TextAreaField
        name="description"
        label="Lời nhắn cho cả lớp"
        hint="Hiện ngay dưới tên lớp. Có thể bỏ trống."
        rows={3}
        maxLength={500}
        className="tq-tu-gian"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="secondary" disabled={busy || same}>
          Lưu
        </Button>
        <Button
          variant={away ? "secondary" : "danger"}
          disabled={busy}
          onClick={() => void archive()}
        >
          {away ? "Mở lại lớp" : "Cất lớp"}
        </Button>
      </div>
      <TaskFailure failure={failure} />
    </form>
  );
}
