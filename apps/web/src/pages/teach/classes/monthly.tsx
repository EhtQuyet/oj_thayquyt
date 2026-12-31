import {
  MAX_SLIP_COMMENT,
  type Slip,
  type Slips,
  type SlipWork,
  toLocalTime,
} from "@thayquyt/contracts";
import { ActionIcon, Button, SelectField, TextAreaField } from "@thayquyt/ui";
import { type ReactNode, useCallback, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { Link, useParams, useSearchParams } from "react-router";
import { num } from "../../../lib/class-labels.ts";
import { classDesk } from "../../../lib/classes.ts";
import { TOPICS } from "../../../lib/problems.ts";
import { dateOf } from "../../../lib/time.ts";
import { useLeaveGuard } from "../../../lib/use-leave-guard.tsx";
import { useLoad } from "../../../lib/use-load.ts";
import { ListFrame } from "../../../list-frame.tsx";
import { LoadView } from "../../../load-view.tsx";
import { NotHere } from "../../../not-here.tsx";
import { DeskHead } from "../../../page-head.tsx";
import { messageOf } from "../../../task.tsx";

const MONTHS_BACK = 12;
/** Tháng này và các tháng trước, theo giờ Việt Nam. */
function recentMonths() {
  const [year = 0, month = 0] = toLocalTime(new Date().toISOString())
    .slice(0, 7)
    .split("-")
    .map(Number);
  return Array.from({ length: MONTHS_BACK }, (_, i) => {
    const at = year * 12 + month - 1 - i;
    return `${Math.floor(at / 12)}-${String((at % 12) + 1).padStart(2, "0")}`;
  });
}
const monthName = (month: string) => {
  const [year, number] = month.split("-");
  return `tháng ${Number(number)}/${year}`;
};

export function MonthlySlipsPage() {
  const { id = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const [months] = useState(recentMonths);
  const month = months.find((m) => m === params.get("thang")) ?? months[0] ?? "";
  const load = useCallback(() => classDesk.slips(id, month), [id, month]);
  const { state, retry } = useLoad(load);
  const picker = (
    <SelectField
      name="thang"
      label="Tháng"
      hideLabel
      value={month}
      onChange={(e) => setParams({ thang: e.target.value }, { replace: true })}
    >
      {months.map((m) => (
        <option key={m} value={m}>
          {monthName(m).replace("t", "T")}
        </option>
      ))}
    </SelectField>
  );
  return (
    <LoadView page state={state} retry={retry} what="phiếu tháng">
      {(slips) =>
        slips ? (
          <View key={slips.month} slips={slips} picker={picker} />
        ) : (
          <NotHere title="Không có lớp này">
            Có thể đây là lớp của giáo viên khác. <Link to="/soan/lop">Về danh sách lớp</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

type Status = "saving" | "saved" | "failed";

function View({ slips, picker }: { slips: Slips; picker: ReactNode }) {
  const { classroom, month, students } = slips;
  const [chosen, setChosen] = useState(students[0]?.id);
  const [drafts, setDrafts] = useState(
    () => new Map(students.map((s) => [s.id, s.comment] as const)),
  );
  /** Nhận xét đang có trên máy chủ. */
  const [kept, setKept] = useState(drafts);
  const [status, setStatus] = useState<{ id: string; is: Status; text?: string } | null>(null);
  const [printing, setPrinting] = useState<Slip[]>([]);
  const dirty = students.some((s) => (drafts.get(s.id) ?? "").trim() !== kept.get(s.id));
  const leaveDialog = useLeaveGuard(dirty && status?.is !== "saving");

  async function save(id: string) {
    const comment = (drafts.get(id) ?? "").trim();
    if (comment === kept.get(id)) return;
    setStatus({ id, is: "saving" });
    try {
      await classDesk.saveSlipComment(classroom.id, id, { month, comment });
      setKept((old) => new Map(old).set(id, comment));
      setStatus({ id, is: "saved" });
    } catch (error) {
      setStatus({ id, is: "failed", text: messageOf(error) });
    }
  }
  function print(list: Slip[]) {
    // Phiếu phải có mặt trên trang trước khi trình duyệt chụp lại để in.
    flushSync(() => setPrinting(list));
    window.print();
  }

  const index = Math.max(
    0,
    students.findIndex((s) => s.id === chosen),
  );
  const student = students[index];
  const next = students[index + 1];
  const written = students.filter((s) => drafts.get(s.id)?.trim()).length;
  const paper = (slip: Slip) => (
    <SlipPaper slips={slips} slip={slip} comment={(drafts.get(slip.id) ?? "").trim()} />
  );
  const own = status?.id === student?.id ? status : null;
  return (
    <>
      <title>{`Phiếu ${monthName(month)} - ${classroom.name} - ThayQuyt`}</title>
      {leaveDialog}
      <DeskHead
        title="Phiếu kết quả gửi phụ huynh"
        back={{ to: `/soan/lop/${classroom.id}?muc=bao-cao`, label: classroom.name }}
        lead="Mỗi em một trang A4. Trong hộp in, chọn lưu thành PDF nếu muốn gửi qua Zalo."
        actions={
          <>
            {picker}
            {students.length > 0 && (
              <Button className="gap-2" onClick={() => print(students)}>
                <ActionIcon name="file" />
                In cả lớp
              </Button>
            )}
          </>
        }
      />
      {!student ? (
        <p className="tq-khung mt-4 p-5">Lớp chưa có học sinh nên chưa có phiếu nào.</p>
      ) : (
        <div className="grid items-start gap-x-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <ListFrame title="Học sinh" count={students.length}>
            <p className="text-sm text-muc-nhat">
              Đã nhận xét {written} trên {students.length} em.
            </p>
            <ul className="tq-chon-em">
              {students.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    aria-pressed={s.id === student.id}
                    onClick={() => setChosen(s.id)}
                  >
                    <span className="min-w-0 flex-1 wrap-anywhere">{s.displayName}</span>
                    {drafts.get(s.id)?.trim() && (
                      <>
                        <ActionIcon name="check" size={18} />
                        <span className="sr-only">đã nhận xét</span>
                      </>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </ListFrame>
          <div className="min-w-0">
            <section aria-label="Nhận xét" className="tq-khung mt-4 px-4 py-4 sm:px-5">
              <TextAreaField
                key={student.id}
                name="nhan-xet"
                label={`Nhận xét cho ${student.displayName}`}
                hint="Tự lưu khi bấm ra ngoài. Để trống thì phiếu chừa dòng kẻ để viết tay."
                rows={3}
                maxLength={MAX_SLIP_COMMENT}
                className="tq-tu-gian min-h-24"
                value={drafts.get(student.id) ?? ""}
                onChange={(e) => {
                  const text = e.target.value;
                  setDrafts((old) => new Map(old).set(student.id, text));
                }}
                onBlur={() => void save(student.id)}
              />
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {next && (
                  <Button variant="secondary" onClick={() => setChosen(next.id)}>
                    Em tiếp theo
                  </Button>
                )}
                <Button variant="secondary" className="gap-2" onClick={() => print([student])}>
                  <ActionIcon name="file" />
                  In phiếu này
                </Button>
                <p
                  role="status"
                  className={`text-sm ${own?.is === "failed" ? "text-but-do" : "text-muc-nhat"}`}
                >
                  {own?.is === "saving" && "Đang lưu"}
                  {own?.is === "saved" && "Đã lưu nhận xét"}
                  {own?.is === "failed" && `Chưa lưu được nhận xét. ${own.text ?? ""}`}
                </p>
                {own?.is === "failed" && (
                  <Button variant="secondary" onClick={() => void save(student.id)}>
                    Lưu lại
                  </Button>
                )}
              </div>
            </section>
            <div className="tq-khung tq-to-phieu mt-4">{paper(student)}</div>
            <p className="mt-3 text-sm text-muc-nhat">
              Phiếu có điểm riêng của từng em: gửi cho đúng gia đình em đó, không đăng lên nhóm
              chung. ThayQuyt không tự gửi phiếu cho ai.
            </p>
          </div>
        </div>
      )}
      {createPortal(
        <div className="tq-in tq-in-trang">
          {printing.map((s) => (
            <section key={s.id} className="tq-to-phieu">
              {paper(s)}
            </section>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}

const STATUS: Record<SlipWork["kind"], Record<SlipWork["status"], string>> = {
  assignment: {
    done: "Nộp đúng hạn",
    late: "Nộp trễ",
    partial: "Nộp chưa đủ",
    missing: "Chưa nộp",
    open: "Chưa tới hạn",
  },
  exam: {
    done: "Đã thi",
    late: "Đã thi",
    partial: "Đã thi",
    missing: "Không dự thi",
    open: "Chưa tới giờ đóng",
  },
};
const mark = (score: number | null) => (score === null ? "Chưa có" : num(score));

function attended({ sessions, present, late, excused, absent }: Slip["attendance"]) {
  if (sessions === 0) return "Chưa điểm danh";
  const notes = [
    late > 0 && `trễ ${late}`,
    excused > 0 && `nghỉ có phép ${excused}`,
    absent > 0 && `nghỉ không phép ${absent}`,
  ].filter(Boolean);
  return `${present + late} trên ${sessions} buổi${notes.length > 0 ? ` (${notes.join(", ")})` : ""}`;
}

/** Một phiếu, dùng cho cả bản xem trên màn hình và bản in. Viết cho phụ huynh đọc. */
function SlipPaper({
  slips: { classroom, month, createdAt },
  slip,
  comment,
}: {
  slips: Slips;
  slip: Slip;
  comment: string;
}) {
  const due = slip.work.filter((w) => w.kind === "assignment" && w.status !== "open");
  const sent = due.filter((w) => w.status === "done" || w.status === "late").length;
  const weak = [...slip.weak.questions, ...slip.weak.code.map((t) => TOPICS[t])];
  const facts = [
    ["Điểm bài giao", mark(slip.assignmentScore)],
    ["Điểm kiểm tra", mark(slip.examScore)],
    ["Nộp đủ bài", due.length > 0 ? `${sent} trên ${due.length} bài` : "Chưa có bài"],
    ["Đi học", attended(slip.attendance)],
  ];
  return (
    <>
      <h2>Phiếu kết quả học tập {monthName(month)}</h2>
      <p className="tq-to-phieu-ten">
        <strong>{slip.displayName}</strong>
        <span>
          Lớp {classroom.name}. Giáo viên: {classroom.teacher}
        </span>
      </p>
      <ul className="tq-to-phieu-so">
        {facts.map(([name, value]) => (
          <li key={name}>
            <span>{name}</span>
            <strong>{value}</strong>
          </li>
        ))}
      </ul>
      {slip.work.length === 0 ? (
        <p>Tháng này lớp không có bài giao hay bài kiểm tra nào tới hạn.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th scope="col">Bài trong tháng</th>
              <th scope="col">Hạn</th>
              <th scope="col">Tình trạng</th>
              <th scope="col">Điểm</th>
            </tr>
          </thead>
          <tbody>
            {slip.work.map((w) => (
              <tr key={w.id}>
                <td>
                  {w.kind === "exam" && "Kiểm tra: "}
                  {w.title}
                </td>
                <td>{w.dated ? dateOf(w.at).slice(0, 5) : "Không hạn"}</td>
                <td data-thieu={w.status === "missing" || w.status === "partial" || undefined}>
                  {w.dated ? STATUS[w.kind][w.status] : w.status === "open" ? "Chưa nộp" : "Đã nộp"}
                </td>
                <td>
                  {w.score !== null
                    ? num(w.score)
                    : w.status === "done" || w.status === "late"
                      ? "Chờ chấm"
                      : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p>
        <strong>Cần ôn thêm: </strong>
        {weak.length > 0 ? `${weak.join(", ")}.` : "chưa thấy phần nào yếu rõ trong tháng."}
      </p>
      <div className="tq-to-phieu-nhan-xet">
        <strong>Nhận xét của giáo viên</strong>
        {comment ? (
          <p className="whitespace-pre-line">{comment}</p>
        ) : (
          <i aria-hidden="true">
            <i />
            <i />
            <i />
          </i>
        )}
      </div>
      <div className="tq-to-phieu-ky">
        <span>Phụ huynh</span>
        <span>Giáo viên</span>
      </div>
      <p className="tq-to-phieu-cuoi">
        Điểm theo thang 10, bài chưa nộp không tính vào điểm trung bình. Số liệu tính tới ngày{" "}
        {dateOf(createdAt)}, chỉ gồm việc học trong lớp này.
      </p>
    </>
  );
}
