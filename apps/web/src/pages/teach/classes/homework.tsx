import { ActionIcon } from "@thayquyt/ui";
import type {
  AssignmentStatus,
  ProgressCell,
  TeacherAssignmentSummary,
  TeacherClassroom,
} from "@thayquyt/contracts";
import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import { CreateButton } from "../../../create-button.tsx";
import { ListFrame } from "../../../list-frame.tsx";
import { Lamp } from "../../../lamp.tsx";
import { num } from "../../../lib/class-labels.ts";
import { moment } from "../../../lib/time.ts";
import { RowActions, RowLink } from "../../../row-actions.tsx";
import { dueText } from "../../classes/parts.tsx";
import { CopyToClass } from "../copy.tsx";
import { GiveForm } from "./give-form.tsx";
import type { PaneProps } from "./parts.tsx";

const ASSIGNMENT_STATUS: Record<AssignmentStatus, string> = {
  draft: "Đang soạn, học sinh chưa thấy",
  published: "Đang giao",
  archived: "Đã cất",
};

/** Thanh tiến độ ngắn, luôn có số ở trên. */
export function Bar({
  done,
  total,
  unit,
  children,
}: {
  done: number;
  total: number;
  unit: string;
  children?: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="mb-1 flex flex-wrap gap-x-2 text-sm">
        <span>
          {done}/{total} {unit}
        </span>
        {children}
      </p>
      <div aria-hidden="true" className="tq-thanh">
        <span style={{ width: `${total > 0 ? (done / total) * 100 : 0}%` }} />
      </div>
    </div>
  );
}

/** Bài hẹn giờ mà chưa tới lúc: học sinh chưa làm được nên không tính là thiếu bài. */
const notOpen = (a: TeacherAssignmentSummary, now: number) =>
  a.opensAt !== null && Date.parse(a.opensAt) > now;
const overdue = (a: TeacherAssignmentSummary, now: number) =>
  a.dueAt !== null && Date.parse(a.dueAt) < now;
const givenIn = (room: TeacherClassroom) =>
  room.assignments.filter((a) => a.status === "published");
const findCell = (room: TeacherClassroom, userId: string, assignmentId: string) =>
  room.cells.find((c) => c.userId === userId && c.assignmentId === assignmentId);

/** Một em đã nộp đủ mấy bài, và thiếu mấy bài đã quá hạn. */
export function memberProgress(room: TeacherClassroom, userId: string, now: number) {
  const open = givenIn(room).filter((a) => !notOpen(a, now));
  const lacking = open.filter((a) => (findCell(room, userId, a.id)?.done ?? 0) < a.itemCount);
  return {
    done: open.length - lacking.length,
    total: open.length,
    late: lacking.filter((a) => overdue(a, now)).length,
  };
}

export function Homework({ room, onChange }: PaneProps) {
  const [now] = useState(() => Date.now());
  const [justGiven, setGiven] = useState<string | null>(null);
  const given = givenIn(room).toSorted((a, b) => Number(notOpen(a, now)) - Number(notOpen(b, now)));
  const others = room.assignments.filter((a) => a.status !== "published");
  const notes = attention(room, given, now);
  return (
    <>
      <p role="status" className="empty:hidden mt-4 font-medium">
        {justGiven && `Đã giao "${justGiven}". Các em nhận được thông báo.`}
      </p>
      {notes.length > 0 && (
        <section aria-labelledby="can-chu-y" className="tq-bao mt-4">
          <h2 id="can-chu-y" className="flex items-center gap-2 text-base">
            <ActionIcon name="bell" />
            Cần chú ý
          </h2>
          <ul>
            {notes.map(({ key, link, title, text, waiting }) => (
              <li key={key}>
                <p className="font-semibold wrap-anywhere">{title}</p>
                <p className="wrap-anywhere">{text}</p>
                <RowActions>
                  <RowLink to={link} icon={waiting ? "grade" : "chart"} about={title}>
                    {waiting ? "Chấm bài" : "Xem bài"}
                  </RowLink>
                </RowActions>
              </li>
            ))}
          </ul>
        </section>
      )}
      <ListFrame
        title="Bài đang giao"
        count={given.length}
        tools={
          <CreateButton label="Giao bài mới" wide>
            {(close) => (
              <GiveForm
                room={room}
                onGiven={(next, title) => {
                  onChange(next);
                  setGiven(title);
                  close();
                }}
              />
            )}
          </CreateButton>
        }
      >
        {given.length > 0 ? (
          <Given room={room} given={given} now={now} />
        ) : (
          <p>
            Chưa có bài nào đang giao. Bài giao gồm bài code, Scratch, trắc nghiệm hoặc câu hỏi
            viết.
          </p>
        )}
      </ListFrame>
      {given.length > 0 && <Matrix room={room} given={given} now={now} />}
      {others.length > 0 && (
        <ListFrame title="Bài chưa giao và đã cất" count={others.length}>
          <ul className="tq-ds">
            {others.map((a) => (
              <li
                key={a.id}
                className="grid items-center gap-x-6 gap-y-1.5 md:grid-cols-[minmax(0,1fr)_15rem_14rem]"
              >
                <Link
                  to={`/soan/bai-giao/${a.id}`}
                  className="tq-phu-dong justify-self-start wrap-anywhere"
                >
                  {a.title}
                </Link>
                <span className="text-muc-nhat">{ASSIGNMENT_STATUS[a.status]}</span>
                <RowActions>
                  <RowLink to={`/soan/bai-giao/${a.id}`} icon="edit" about={a.title}>
                    {a.status === "draft" ? "Soạn" : "Mở"}
                  </RowLink>
                  <CopyToClass kind="assignment" id={a.id} title={a.title} classroomId={room.id} />
                </RowActions>
              </li>
            ))}
          </ul>
        </ListFrame>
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

/** Bài đã nộp đủ, chấm xong. */
const gradedCells = (room: TeacherClassroom, a: TeacherAssignmentSummary) =>
  room.cells.filter(
    (c) => c.assignmentId === a.id && c.score !== null && c.done === a.itemCount && !c.waiting,
  );

/** Việc giáo viên nên xem trước: bài chờ chấm, em chưa nộp khi đã quá hạn, bài nhiều em thấp điểm. */
function attention(room: TeacherClassroom, given: TeacherAssignmentSummary[], now: number) {
  return given.flatMap((a) => {
    const cells = room.cells.filter((c) => c.assignmentId === a.id);
    const waiting = cells.reduce((sum, c) => sum + c.waiting, 0);
    const missing = cells.filter((c) => c.done < a.itemCount).map((c) => c.userId);
    const graded = gradedCells(room, a);
    const low = graded.filter((c) => (c.score ?? 0) < a.points / 2);
    const notes: string[] = [];
    if (waiting > 0) notes.push(`${waiting} bài chờ chấm.`);
    if (overdue(a, now) && missing.length > 0) {
      const names = room.members.filter((m) => missing.includes(m.id)).map((m) => m.displayName);
      notes.push(`Quá hạn mà chưa nộp đủ: ${nameList(names)}.`);
    }
    if (graded.length >= ENOUGH && low.length * 2 >= graded.length) {
      notes.push(`${low.length} trên ${graded.length} em dưới nửa số điểm.`);
    }
    const link = `/soan/bai-giao/${a.id}`;
    return notes.length > 0
      ? [{ key: a.id, link, title: a.title, text: notes.join(" "), waiting: waiting > 0 }]
      : [];
  });
}

const DAY_MS = 86_400_000;
/** Trạng thái của bài theo giờ, nói bằng thời gian còn lại. */
function phase(a: TeacherAssignmentSummary, now: number) {
  if (notOpen(a, now)) return { den: undefined, text: `Mở ${moment(a.opensAt ?? "")}` };
  if (a.dueAt === null) return { den: "xanh" as const, text: "Đang mở" };
  const left = Date.parse(a.dueAt) - now;
  if (left < 0) return { den: "do" as const, text: "Đã hết hạn" };
  const days = Math.floor(left / DAY_MS);
  return days > 0
    ? { den: "xanh" as const, text: `Còn ${days} ngày` }
    : { den: "vang" as const, text: `Còn ${Math.max(1, Math.floor(left / 3_600_000))} giờ` };
}

const GIVEN_COLUMNS =
  "lg:grid-cols-[minmax(0,1fr)_9rem_9rem_15rem] 2xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_9rem_15rem]";

/** Mỗi bài đang giao một dòng: còn bao lâu, mấy em nộp đủ, điểm trung bình. */
function Given({
  room,
  given,
  now,
}: {
  room: TeacherClassroom;
  given: TeacherAssignmentSummary[];
  now: number;
}) {
  return (
    <ul className="tq-ds">
      <li aria-hidden="true" className={`tq-dau-bang grid gap-x-6 max-lg:hidden ${GIVEN_COLUMNS}`}>
        <span>Bài</span>
        <span>Thời hạn</span>
        <span>Nộp đủ</span>
        <span className="max-2xl:hidden">Điểm trung bình</span>
        <span>Thao tác</span>
      </li>
      {given.map((a) => {
        const { den, text } = phase(a, now);
        const cells = room.cells.filter((c) => c.assignmentId === a.id);
        const graded = gradedCells(room, a);
        const mean = graded.reduce((sum, c) => sum + (c.score ?? 0), 0) / graded.length;
        const to = `/soan/bai-giao/${a.id}`;
        return (
          <li key={a.id} className={`grid items-center gap-x-6 gap-y-2 ${GIVEN_COLUMNS}`}>
            <div className="min-w-0">
              <Link to={to} className="tq-phu-dong wrap-anywhere">
                {a.title}
              </Link>
              <p className="text-sm text-muc-nhat">
                {a.itemCount} mục, {a.points} điểm. {dueText(a.dueAt)}
              </p>
            </div>
            <Lamp den={den}>{text}</Lamp>
            <Bar
              done={cells.filter((c) => c.done >= a.itemCount).length}
              total={room.members.length}
              unit="em"
            />
            <span className="max-2xl:hidden">
              {graded.length > 0 ? `${num(mean)}/${a.points}` : "Chưa có"}
            </span>
            <RowActions>
              <RowLink to={to} icon="chart" about={a.title}>
                Theo dõi
              </RowLink>
              <CopyToClass kind="assignment" id={a.id} title={a.title} classroomId={room.id} />
            </RowActions>
          </li>
        );
      })}
    </ul>
  );
}

function Matrix({
  room,
  given,
  now,
}: {
  room: TeacherClassroom;
  given: TeacherAssignmentSummary[];
  now: number;
}) {
  const [behindOnly, setBehindOnly] = useState(false);
  const rows = room.members.map((m) => ({ ...m, ...memberProgress(room, m.id, now) }));
  const behind = rows.filter((m) => m.late > 0);
  const shown = behindOnly ? behind : rows;
  return (
    <ListFrame
      title="Theo dõi từng em"
      tools={
        behind.length > 0 && (
          <label className="tq-chip">
            <input
              type="checkbox"
              className="sr-only"
              checked={behindOnly}
              onChange={(e) => setBehindOnly(e.target.checked)}
            />
            Chỉ em thiếu bài quá hạn ({behind.length})
          </label>
        )
      }
    >
      <div className="tq-bang" tabIndex={0} role="region" aria-label="Bảng theo dõi từng em">
        <table className="min-w-full">
          <thead>
            <tr>
              <th scope="col">Học sinh</th>
              {given.map((a) => (
                <th key={a.id} scope="col" className="max-w-56 min-w-40">
                  <span className="line-clamp-2 wrap-anywhere" title={a.title}>
                    {a.title}
                  </span>
                </th>
              ))}
              <th scope="col">Nộp đủ</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((m) => (
              <tr key={m.id}>
                <th scope="row" className="max-w-40 min-w-32 wrap-anywhere sm:max-w-56 sm:min-w-44">
                  {m.displayName}
                </th>
                {given.map((a) => (
                  <td key={a.id} className="tq-o-bam">
                    <Link to={`/soan/bai-giao/${a.id}?em=${m.id}`}>
                      <span className="sr-only">{`${m.displayName}, ${a.title}: `}</span>
                      <Progress
                        cell={findCell(room, m.id, a.id)}
                        assignment={a}
                        closed={notOpen(a, now)}
                      />
                    </Link>
                  </td>
                ))}
                <td className="whitespace-nowrap">
                  {m.done}/{m.total} bài
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-muc-nhat">
        {room.members.length === 0
          ? "Lớp chưa có học sinh nào."
          : "Bấm vào một ô để mở bài của em đó."}
      </p>
    </ListFrame>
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
