import { type ClassReport, HELP_RULES, type HelpReason } from "@thayquyt/contracts";
import { Button } from "@thayquyt/ui";
import { useCallback } from "react";
import { classDesk } from "../../../lib/classes.ts";
import { downloadSheet } from "../../../lib/sheet.ts";
import { submittedAt } from "../../../lib/time.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { ListFrame } from "../../../list-frame.tsx";
import { LoadView } from "../../../load-view.tsx";
import { ClassMasteryList } from "../../subjects/mastery.tsx";
import { ActionLink } from "../../../primary-link.tsx";
import { RowActions, RowLink } from "../../../row-actions.tsx";

type Student = ClassReport["students"][number];

export function Report({ id }: { id: string }) {
  const load = useCallback(() => classDesk.report(id), [id]);
  const { state, retry } = useLoad(load);
  const topics = useLoad(useCallback(() => classDesk.mastery(id), [id]));
  return (
    <>
      <LoadView state={state} retry={retry} what="báo cáo">
        {(report) => <View report={report} />}
      </LoadView>
      <LoadView state={topics.state} retry={topics.retry} what="kết quả theo chủ đề">
        {(map) => <ClassMasteryList map={map} />}
      </LoadView>
    </>
  );
}

const pct = (value: number | null) => (value === null ? "Chưa có" : `${value}%`);
const SHORT: Record<HelpReason, string> = {
  missing: "thiếu bài",
  low: "điểm thấp",
  quiet: "lâu chưa nộp",
};
const reason = (s: Student): Record<HelpReason, string> => ({
  missing: `Thiếu ${s.missing} bài đã quá hạn.`,
  low: `Điểm bài giao trung bình ${pct(s.assignmentPercent)}.`,
  quiet: s.lastWorkAt
    ? `Lần nộp gần nhất: ${submittedAt(s.lastWorkAt)}.`
    : "Chưa nộp bài nào trong lớp.",
});

function save({ classroom, createdAt, students }: ClassReport) {
  downloadSheet(`Báo cáo ${classroom.name} ${createdAt.slice(0, 10)}`, [
    [
      "Học sinh",
      "Bài được giao",
      "Đã nộp đủ",
      "Thiếu, quá hạn",
      "Nộp trễ",
      "Điểm bài giao (%)",
      "Điểm thi (%)",
      "Bỏ thi",
      "Buổi đã điểm danh",
      "Có mặt",
      "Vắng không phép",
      "Nộp gần nhất",
      "Cần giúp",
    ],
    ...students.map((s) => [
      s.displayName,
      s.assigned,
      s.done,
      s.missing,
      s.late,
      s.assignmentPercent,
      s.examPercent,
      s.examsMissed,
      s.sessions,
      s.attended,
      s.absent,
      s.lastWorkAt && submittedAt(s.lastWorkAt),
      s.help.map((h) => SHORT[h]).join(", "),
    ]),
  ]);
}

function View({ report }: { report: ClassReport }) {
  const { students, assignments, exams, createdAt } = report;
  const help = students.filter((s) => s.help.length > 0);
  if (students.length === 0) {
    return <p className="tq-khung mt-4 p-5">Lớp chưa có học sinh nên chưa có gì để báo cáo.</p>;
  }
  // Lớp chưa điểm danh buổi nào thì cột Đi học chỉ toàn ô trống.
  const attendance = students.some((s) => s.sessions > 0);
  const given = students.reduce((sum, s) => sum + s.assigned, 0);
  const done = students.reduce((sum, s) => sum + s.done, 0);
  const facts = [
    ["Học sinh", students.length],
    ["Lượt nộp đủ", given > 0 ? `${done} trên ${given}` : "Chưa giao bài"],
    ["Điểm bài giao", pct(mean(students.map((s) => s.assignmentPercent)))],
    ["Điểm thi", pct(mean(students.map((s) => s.examPercent)))],
    ["Cần giúp", help.length > 0 ? `${help.length} em` : "Chưa có em nào"],
  ];
  return (
    <>
      <section aria-label="Cả lớp">
        <dl className="tq-khung tq-o-nho mt-4">
          {facts.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <ListFrame title="Em cần giúp" count={help.length || undefined}>
        {help.length > 0 && (
          <ul className="tq-ds">
            {help.map((s) => (
              <li key={s.id} className="grid gap-x-6 gap-y-1 md:grid-cols-[16rem_minmax(0,1fr)]">
                <span className="font-semibold wrap-anywhere">{s.displayName}</span>
                <span>{s.help.map((h) => reason(s)[h]).join(" ")}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-sm text-muc-nhat">
          {help.length === 0 && "Hiện chưa có em nào. "}
          Một em có tên ở đây khi thiếu từ {HELP_RULES.missing} bài đã quá hạn, điểm trung bình dưới{" "}
          {HELP_RULES.lowPercent}% với ít nhất {HELP_RULES.lowNeeds} bài có điểm, hoặc còn bài phải
          làm mà {HELP_RULES.quietDays} ngày chưa nộp gì. Đây là gợi ý để hỏi thăm, không phải xếp
          loại.
        </p>
      </ListFrame>

      <ListFrame
        title="Từng em"
        count={students.length}
        tools={
          <>
            <ActionLink icon="file" to={`/soan/lop/${report.classroom.id}/phieu-thang`}>
              Phiếu gửi phụ huynh
            </ActionLink>
            <Button icon="download" variant="secondary" onClick={() => save(report)}>
              Tải bảng Excel
            </Button>
          </>
        }
      >
        <div className="tq-bang" tabIndex={0} role="region" aria-label="Bảng từng em">
          <table className="min-w-full tabular-nums">
            <thead>
              <tr>
                <th scope="col">Học sinh</th>
                <th scope="col">Điểm bài giao</th>
                <th scope="col">Điểm thi</th>
                <th scope="col">Nộp đủ</th>
                <th scope="col">Thiếu bài</th>
                <th scope="col">Nộp trễ</th>
                <th scope="col">Bỏ thi</th>
                {attendance && <th scope="col">Đi học</th>}
                <th scope="col">Nộp gần nhất</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id}>
                  <th
                    scope="row"
                    className="max-w-40 min-w-32 wrap-anywhere sm:max-w-56 sm:min-w-44"
                  >
                    {s.displayName}
                  </th>
                  <td>
                    <Level percent={s.assignmentPercent} />
                  </td>
                  <td>
                    <Level percent={s.examPercent} />
                  </td>
                  <td className="whitespace-nowrap">
                    {s.done} trên {s.assigned}
                  </td>
                  <Bad count={s.missing} />
                  <Bad count={s.late} />
                  <Bad count={s.examsMissed} />
                  {attendance && (
                    <td className="whitespace-nowrap">
                      {s.sessions > 0 ? `${s.attended} trên ${s.sessions} buổi` : NONE}
                    </td>
                  )}
                  <td className="whitespace-nowrap">
                    {s.lastWorkAt ? (
                      submittedAt(s.lastWorkAt)
                    ) : (
                      <span className="text-muc-nhat">Chưa nộp</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muc-nhat">
          Thanh đỏ là dưới {HELP_RULES.lowPercent}%, xanh lá là từ {GOOD}% trở lên. Điểm là phần
          trăm trên tổng điểm của bài; bài chờ chấm chưa được tính, bài thiếu (đã quá hạn mà chưa
          nộp đủ) nằm ở cột riêng chứ không tính là 0. Bài quá hạn từ trước khi em vào lớp thì bỏ
          qua. Số liệu lúc {submittedAt(createdAt)}.
        </p>
      </ListFrame>

      <ListFrame title="Từng bài" count={assignments.length + exams.length || undefined}>
        {assignments.length + exams.length === 0 ? (
          <p>Lớp chưa có bài giao hay kỳ thi nào.</p>
        ) : (
          <div className="tq-bang" tabIndex={0} role="region" aria-label="Bảng từng bài">
            <table className="min-w-full tabular-nums">
              <thead>
                <tr>
                  <th scope="col">Bài</th>
                  <th scope="col">Điểm trung bình</th>
                  <th scope="col">Đã làm</th>
                  <th scope="col">Hạn nộp hoặc giờ đóng</th>
                  <th scope="col">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {assignments.map((a) => (
                  <Row
                    key={a.id}
                    to={`/soan/bai-giao/${a.id}`}
                    kind="Bài giao"
                    {...a}
                    at={a.dueAt}
                    count={a.done}
                  />
                ))}
                {exams.map((e) => (
                  <Row
                    key={e.id}
                    to={`/soan/ky-thi/${e.id}`}
                    kind="Kỳ thi"
                    {...e}
                    at={e.endsAt}
                    count={e.taken}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ListFrame>
    </>
  );
}

/** Từ mức này trở lên thì thanh điểm màu xanh lá. */
const GOOD = 80;
const NONE = <span className="whitespace-nowrap text-muc-nhat">Chưa có</span>;

function mean(values: (number | null)[]): number | null {
  const known = values.filter((v) => v !== null);
  return known.length === 0 ? null : Math.round(known.reduce((a, b) => a + b, 0) / known.length);
}

/** Điểm phần trăm kèm thanh ngắn, để lướt dọc cột là thấy ai thấp. */
function Level({ percent }: { percent: number | null }) {
  if (percent === null) return NONE;
  const level = percent < HELP_RULES.lowPercent ? "thap" : percent >= GOOD ? "cao" : undefined;
  return (
    <span className="flex items-center gap-2.5">
      <span className="w-11 text-right font-semibold">{percent}%</span>
      <span aria-hidden="true" className="tq-thanh w-20" data-muc-diem={level}>
        <span style={{ width: `${percent}%` }} />
      </span>
    </span>
  );
}

/** Số việc chưa tốt: bằng 0 thì chìm đi, từ 1 thì đậm đỏ. */
function Bad({ count }: { count: number }) {
  return <td className={count > 0 ? "font-semibold text-but-do" : "text-muc-nhat"}>{count}</td>;
}

function Row({
  to,
  kind,
  title,
  at,
  count,
  expected,
  percent,
}: {
  to: string;
  kind: string;
  title: string;
  at: string | null;
  count: number;
  expected: number;
  percent: number | null;
}) {
  return (
    <tr>
      <th scope="row" className="max-w-48 min-w-32 wrap-anywhere sm:max-w-96 sm:min-w-64">
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-muc-nhat">{kind}</span>
      </th>
      <td>
        <Level percent={percent} />
      </td>
      <td className="whitespace-nowrap">
        {count} trên {expected} em
      </td>
      <td className="whitespace-nowrap">{at ? submittedAt(at) : "Không có hạn"}</td>
      <td>
        <RowActions>
          <RowLink to={to} icon="chart" about={title}>
            Theo dõi
          </RowLink>
        </RowActions>
      </td>
    </tr>
  );
}
