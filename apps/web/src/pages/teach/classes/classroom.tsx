import {
  addMemberBodySchema,
  type AddScheduleBody,
  addScheduleBodySchema,
  ATTENDANCE_OPENS_MS,
  type AttendanceSheet,
  type AttendanceStatus,
  type CancelScope,
  MAX_REPEAT_WEEKS,
  type NewAccount,
  type TeacherSchedule,
  type Schedule,
  type TeacherClassroom,
  type Subject,
} from "@thayquyt/contracts";
import {
  ActionIcon,
  Button,
  Dialog,
  Icon,
  TextAreaField,
  TextField,
  useConfirm,
} from "@thayquyt/ui";
import { SubjectFields } from "../../../subject-fields.tsx";
import { type FormEvent, type ReactNode, useCallback, useState } from "react";
import { Link, useParams } from "react-router";
import { CreateButton } from "../../../create-button.tsx";
import { ListFrame } from "../../../list-frame.tsx";
import { DeskHead } from "../../../page-head.tsx";
import { Lamp } from "../../../lamp.tsx";
import { fieldErrors } from "../../../lib/api.ts";
import { ATTENDANCE, MEETINGS } from "../../../lib/class-labels.ts";
import { classDesk } from "../../../lib/classes.ts";
import { moment } from "../../../lib/time.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { useSubmit } from "../../../lib/use-submit.ts";
import { When } from "./when.tsx";
import { LoadView } from "../../../load-view.tsx";
import { NotHere } from "../../../not-here.tsx";
import { TaskFailure, useTask } from "../../../task.tsx";
import { FormFailure } from "../../account/parts.tsx";
import { examPhase } from "../../classes/parts.tsx";
import { initials } from "../../../lib/initials.ts";
import { RowActions, RowButton, RowLink } from "../../../row-actions.tsx";
import { Bar, Homework, memberProgress } from "./homework.tsx";
import { MomentField, NewForm, type PaneProps, useSection } from "./parts.tsx";
import { SlipActions } from "./slips.tsx";
import { ActionLink } from "../../../primary-link.tsx";
import { CopyToClass } from "../copy.tsx";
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

function View({ initial }: { initial: TeacherClassroom }) {
  const [room, setRoom] = useState(initial);
  // Lớp chưa có ai thì việc đầu tiên là đưa mã cho học sinh.
  const { here, tabs } = useSection(SECTIONS, room.members.length > 0 ? "bai-giao" : "lop", {
    counts: {
      "bai-giao": room.assignments.filter((a) => a.status === "published").length,
      "ky-thi": room.exams.length,
      lop: room.members.length,
    },
  });
  const [copied, copy] = useCopyLink(room.joinCode);
  const pane = { room, onChange: setRoom };
  return (
    <>
      <title>{`${room.name} - ThayQuyt`}</title>
      <DeskHead
        title={room.name}
        back={{ to: "/soan/lop", label: "Lớp" }}
        lead={
          <>
            Mã lớp <span className="font-ma font-medium text-muc">{room.joinCode}</span>
            {room.status === "archived" && (
              <span className="block text-but-do">Lớp đã cất. Học sinh không mở được.</span>
            )}
          </>
        }
        actions={
          <Button variant="secondary" className="gap-2" onClick={copy}>
            <ActionIcon name={copied ? "check" : "copy"} />
            {copied ? "Đã chép link" : "Chép link mời"}
          </Button>
        }
        tabs={tabs}
      />
      {here === "bai-giao" && <Homework {...pane} />}
      {here === "ky-thi" && <Exams {...pane} />}
      {here === "lich" && <Sessions {...pane} />}
      {here === "lop" && <Members {...pane} />}
      {here === "bao-cao" && (
        <div className="pt-4">
          <Report id={room.id} />
        </div>
      )}
    </>
  );
}

/** Chép link vào lớp, dùng ở đầu trang và phần Học sinh. */
function useCopyLink(joinCode: string) {
  /** Mã đã chép; đổi mã thì coi như chưa chép. */
  const [done, setDone] = useState<string | null>(null);
  const copy = () =>
    void navigator.clipboard.writeText(inviteLink(joinCode)).then(
      () => setDone(joinCode),
      () => setDone(null),
    );
  return [done === joinCode, copy] as const;
}
const inviteLink = (joinCode: string) => `${location.origin}/lop?ma=${joinCode}`;

// ---- Kỳ thi ----

const LAMPS = { unset: undefined, soon: "vang", open: "xanh", over: undefined } as const;
const PHASES = { unset: "Chưa đặt giờ", soon: "Chờ tới giờ", open: "Đang mở", over: "Đã đóng" };

const EXAM_COLUMNS =
  "lg:grid-cols-[minmax(0,1fr)_12rem_7rem_15rem] xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_minmax(0,0.7fr)_15rem]";

function Exams({ room }: PaneProps) {
  const [now] = useState(() => Date.now());
  return (
    <ListFrame
      title="Kỳ thi"
      count={room.exams.length}
      tools={
        <CreateButton label="Kỳ thi mới">
          {() => (
            <NewForm
              label="Tên kỳ thi"
              placeholder="Kiểm tra giữa kỳ"
              action="Tạo và soạn"
              create={async (title) =>
                `/soan/ky-thi/${(await classDesk.createExam(room.id, title)).id}`
              }
            />
          )}
        </CreateButton>
      }
    >
      {room.exams.length === 0 ? (
        <p>Chưa có kỳ thi nào. Kỳ thi có giờ mở, giờ đóng và đồng hồ riêng cho từng em.</p>
      ) : (
        <ul className="tq-ds">
          <li
            aria-hidden="true"
            className={`tq-dau-bang grid gap-x-6 max-lg:hidden ${EXAM_COLUMNS}`}
          >
            <span>Kỳ thi</span>
            <span>Thời gian</span>
            <span>Trạng thái</span>
            <span>Thao tác</span>
          </li>
          {room.exams.map((exam) => {
            const phase = examPhase(exam, now);
            const live = exam.status === "published";
            return (
              <li key={exam.id} className={`grid items-center gap-x-6 gap-y-1.5 ${EXAM_COLUMNS}`}>
                <Link
                  to={`/soan/ky-thi/${exam.id}`}
                  className="tq-phu-dong justify-self-start wrap-anywhere"
                >
                  {exam.title}
                </Link>
                <When startsAt={exam.startsAt} endsAt={exam.endsAt} />
                <Lamp den={!live ? undefined : LAMPS[phase]}>
                  {live ? PHASES[phase] : "Đang soạn"}
                </Lamp>
                <RowActions>
                  <RowLink
                    to={`/soan/ky-thi/${exam.id}`}
                    icon={live ? "chart" : "edit"}
                    about={exam.title}
                  >
                    {live ? "Theo dõi" : "Soạn"}
                  </RowLink>
                  <CopyToClass kind="exam" id={exam.id} title={exam.title} classroomId={room.id} />
                </RowActions>
              </li>
            );
          })}
        </ul>
      )}
    </ListFrame>
  );
}

// ---- Lịch học ----

/** Lịch cả năm học thì dài, nên chỉ mở sẵn chừng này buổi. */
const SOON = 6;

function Sessions({ room, onChange }: PaneProps) {
  const [now] = useState(() => Date.now());
  const [open, setOpen] = useState<{ id: string; what: "edit" | "roll" } | null>(null);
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
        <div
          className={`grid items-center gap-x-6 gap-y-1.5 ${over ? PAST_COLUMNS : AHEAD_COLUMNS}`}
        >
          <When startsAt={s.startsAt} endsAt={s.endsAt} />
          <div className="min-w-0">
            <p className="font-semibold wrap-anywhere">{s.title}</p>
            {!over && s.marked > 0 && <p className="text-sm text-muc-nhat">{present(s)}</p>}
          </div>
          {s.cancelled ? (
            <Lamp den="do">Đã báo nghỉ</Lamp>
          ) : (
            over &&
            (s.marked > 0 ? <span>{present(s)}</span> : <Lamp den="vang">Chưa điểm danh</Lamp>)
          )}
          {!s.cancelled && (
            <RowActions>
              {!over && s.meetingUrl && (
                <a href={s.meetingUrl} target="_blank" rel="noreferrer">
                  <Icon name="play" />
                  Vào {MEETINGS[s.meetingProvider ?? "other"]}
                </a>
              )}
              {ready && (
                <RowButton
                  icon="check"
                  about={s.title}
                  expanded={rolling}
                  disabled={room.members.length === 0}
                  onClick={() => toggle(s.id, "roll")}
                >
                  {rolling ? "Đóng" : s.marked > 0 ? "Sửa điểm danh" : "Điểm danh"}
                </RowButton>
              )}
              {!over && (
                <>
                  <RowButton
                    icon="edit"
                    about={s.title}
                    expanded={editing}
                    onClick={() => toggle(s.id, "edit")}
                  >
                    {editing ? "Thôi" : "Sửa"}
                  </RowButton>
                  <RowButton
                    icon="close"
                    about={s.title}
                    danger
                    disabled={busy}
                    onClick={() => void cancel(s, "one")}
                  >
                    Báo nghỉ
                  </RowButton>
                  {s.weekly && (
                    <RowButton
                      icon="trash"
                      about={s.title}
                      danger
                      disabled={busy}
                      onClick={() => void cancel(s, "following")}
                    >
                      Huỷ từ buổi này
                    </RowButton>
                  )}
                </>
              )}
            </RowActions>
          )}
        </div>
        {editing && (
          <div className="mt-3 max-w-3xl border-t border-ke py-4">
            <SessionForm
              initial={s}
              action="Lưu và báo cho lớp"
              send={async (body) => {
                onChange(await classDesk.saveSchedule(s.id, body));
                setOpen(null);
              }}
            />
          </div>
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
      <ListFrame
        title="Buổi học sắp tới"
        count={ahead.length}
        tools={
          <CreateButton label="Thêm buổi học">
            {(close) => (
              <SessionForm
                repeatable
                action="Thêm và báo cho lớp"
                send={async (body) => {
                  onChange(await classDesk.addSchedule(room.id, body));
                  close();
                }}
              />
            )}
          </CreateButton>
        }
      >
        <TaskFailure failure={failure} />
        {ahead.length === 0 ? (
          <p>Chưa có buổi nào sắp tới.</p>
        ) : (
          <Few items={ahead} columns={AHEAD_COLUMNS} heads={["Thời gian", "Buổi học", "Thao tác"]}>
            {(s) => row(s, false)}
          </Few>
        )}
      </ListFrame>
      {past.length > 0 && (
        <ListFrame
          title="Buổi đã qua"
          count={past.length}
          tools={
            unmarked > 0 && <p className="text-sm text-muc-nhat">{unmarked} buổi chưa điểm danh</p>
          }
        >
          <Few
            items={past}
            columns={PAST_COLUMNS}
            heads={["Thời gian", "Buổi học", "Điểm danh", "Thao tác"]}
          >
            {(s) => row(s, true)}
          </Few>
        </ListFrame>
      )}
    </>
  );
}

const AHEAD_COLUMNS = "xl:grid-cols-[11rem_minmax(0,1fr)_auto]";
const PAST_COLUMNS = "md:grid-cols-[11rem_minmax(0,1fr)_11rem_9.5rem]";
const present = (s: TeacherSchedule) => `Có mặt ${s.attended} trên ${s.marked} em`;

/** Mấy buổi gần nhất, bấm mới hiện hết. */
function Few({
  items,
  columns,
  heads,
  children,
}: {
  items: TeacherSchedule[];
  columns: string;
  heads: string[];
  children: (item: TeacherSchedule) => ReactNode;
}) {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className="tq-ds">
        <li aria-hidden="true" className={`tq-dau-bang grid gap-x-6 max-xl:hidden ${columns}`}>
          {heads.map((head) => (
            <span key={head}>{head}</span>
          ))}
        </li>
        {(all ? items : items.slice(0, SOON)).map(children)}
      </ul>
      {items.length > SOON && (
        <p>
          <Button variant="secondary" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? "Thu gọn" : `Xem thêm ${items.length - SOON} buổi`}
          </Button>
        </p>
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
      className="grid gap-5 sm:grid-cols-2"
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
  const [now] = useState(() => Date.now());
  const [copied, copy] = useCopyLink(room.joinCode);
  /** Mật khẩu vừa cấp lại, chỉ có trong bộ nhớ của trang này. */
  const [issued, setIssued] = useState<NewAccount | null>(null);
  async function change() {
    const yes = await ask({
      title: "Đổi mã lớp?",
      text: "Mã và link cũ hết dùng ngay. Học sinh đã vào lớp thì vẫn ở lại.",
      action: "Đổi mã",
    });
    if (!yes) return;
    await run(async () => onChange(await classDesk.changeCode(room.id)));
  }
  async function reissue(id: string, name: string) {
    const yes = await ask({
      title: `Cấp lại mật khẩu cho ${name}?`,
      text: "Mật khẩu cũ hết dùng ngay và em bị đăng xuất khỏi mọi máy. Bài đã làm vẫn còn.",
      action: "Cấp lại",
    });
    if (yes) await run(async () => setIssued(await classDesk.resetPassword(room.id, id)));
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
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
      {dialog}
      {issued && (
        <Dialog title={`Mật khẩu mới của ${issued.displayName}`} onClose={() => setIssued(null)}>
          <dl className="mb-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-1">
            <dt>Tên tài khoản</dt>
            <dd className="font-ma">{issued.username}</dd>
            <dt>Mật khẩu</dt>
            <dd className="font-ma">{issued.password}</dd>
          </dl>
          <p className="mb-5 text-muc-nhat">
            Mật khẩu chỉ hiện một lần này. Em đăng nhập xong sẽ tự đặt mật khẩu mới.
          </p>
          <SlipActions className={room.name} accounts={[issued]} />
        </Dialog>
      )}
      <ListFrame
        title="Học sinh"
        count={room.members.length}
        tools={
          room.status === "active" && (
            <ActionLink icon="plus" small to={`/soan/lop/${room.id}/tai-khoan`}>
              Tạo tài khoản cho cả lớp
            </ActionLink>
          )
        }
      >
        <TaskFailure failure={failure} />
        {room.members.length === 0 ? (
          <p>
            Chưa có ai vào lớp. Gửi mã hoặc link mời cho các em, hoặc tạo tài khoản cho cả lớp từ
            danh sách Excel.
          </p>
        ) : (
          <ul className="tq-ds">
            <li
              aria-hidden="true"
              className={`tq-dau-bang grid gap-x-6 max-md:hidden ${MEMBER_COLUMNS}`}
            >
              <span>Họ tên</span>
              <span>Bài giao đã nộp đủ</span>
              <span>Thao tác</span>
            </li>
            {room.members.map((m) => {
              const { done, total, late } = memberProgress(room, m.id, now);
              return (
                <li key={m.id} className={`grid items-center gap-x-6 gap-y-1.5 ${MEMBER_COLUMNS}`}>
                  <span className="flex min-w-0 items-center gap-3">
                    <span aria-hidden="true" className="tq-chu-dau">
                      {initials(m.displayName)}
                    </span>
                    <span className="min-w-0 font-medium wrap-anywhere">
                      {m.displayName}
                      {m.username && (
                        <span className="block font-ma text-sm font-normal text-muc-nhat">
                          {m.username}
                        </span>
                      )}
                    </span>
                  </span>
                  <Bar done={done} total={total} unit="bài">
                    {late > 0 && <span className="text-but-do">thiếu {late} bài quá hạn</span>}
                  </Bar>
                  <RowActions>
                    {m.username && (
                      <RowButton
                        icon="edit"
                        disabled={busy}
                        about={m.displayName}
                        onClick={() => void reissue(m.id, m.displayName)}
                      >
                        Mật khẩu
                      </RowButton>
                    )}
                    <RowButton
                      icon="leave"
                      danger
                      disabled={busy}
                      about={m.displayName}
                      onClick={() => void remove(m.id, m.displayName)}
                    >
                      Đưa ra
                    </RowButton>
                  </RowActions>
                </li>
              );
            })}
          </ul>
        )}
      </ListFrame>
      <div className="grid min-w-0 gap-4 xl:mt-4 md:max-xl:grid-cols-2">
        <section aria-labelledby="ma-lop" className="tq-khung min-w-0 p-5">
          <h2 id="ma-lop" className="text-xl">
            Mời học sinh
          </h2>
          <p className="my-3 rounded-md bg-chinh-nhat py-3 text-center font-ma text-2xl tracking-wider">
            {room.joinCode}
          </p>
          <p>Học sinh mở mục Lớp rồi gõ mã này, hoặc bấm thẳng vào link:</p>
          <p className="text-sm text-muc-nhat wrap-anywhere">{inviteLink(room.joinCode)}</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button variant={room.members.length === 0 ? "primary" : "secondary"} onClick={copy}>
              Chép link
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => void change()}>
              Đổi mã
            </Button>
            <span role="status">{copied && "Đã chép"}</span>
          </div>
          <AddMember room={room} onChange={onChange} />
        </section>
        <ClassForm room={room} onChange={onChange} />
      </div>
    </div>
  );
}

const MEMBER_COLUMNS = "md:grid-cols-[minmax(0,1fr)_13rem_14rem]";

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
      className="mt-5 grid gap-3 border-t border-ke pt-4"
      onSubmit={(e) => void onSubmit(e)}
    >
      <TextField
        name="email"
        label="Thêm bằng email hoặc tên tài khoản"
        hint="Học sinh phải có tài khoản ThayQuyt trước."
        autoComplete="off"
        error={errors.email}
      />
      <Button
        icon="plus"
        type="submit"
        variant="secondary"
        disabled={pending}
        className="justify-self-start"
      >
        {pending ? "Đang thêm" : "Thêm vào lớp"}
      </Button>
      {failure && <FormFailure>{failure.message}</FormFailure>}
    </form>
  );
}

function ClassForm({ room, onChange }: PaneProps) {
  const [name, setName] = useState(room.name);
  const [description, setDescription] = useState(room.description);
  const [about, setAbout] = useState<{ subject: Subject; grade: string | number | null }>(room);
  const { busy, failure, run } = useTask();
  const [ask, dialog] = useConfirm();
  const same =
    name === room.name &&
    description === room.description &&
    about.subject === room.subject &&
    String(about.grade) === String(room.grade);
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
      className="tq-khung grid min-w-0 content-start gap-5 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () =>
          onChange(
            await classDesk.update(room.id, {
              name,
              description,
              subject: about.subject,
              grade: about.grade,
            }),
          ),
        );
      }}
    >
      {dialog}
      <h2 className="text-xl">Thông tin lớp</h2>
      <TextField
        name="name"
        label="Tên lớp"
        maxLength={80}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <SubjectFields {...about} onChange={(change) => setAbout((now) => ({ ...now, ...change }))} />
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
