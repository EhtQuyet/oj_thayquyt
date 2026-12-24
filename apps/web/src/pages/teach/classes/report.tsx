import { type ClassReport, HELP_RULES, type HelpReason } from "@thayquyt/contracts";
import { Button } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link } from "react-router";
import { classDesk } from "../../../lib/classes.ts";
import { downloadSheet } from "../../../lib/sheet.ts";
import { submittedAt } from "../../../lib/time.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { LoadView } from "../../../load-view.tsx";

type Student = ClassReport["students"][number];

export function Report({ id }: { id: string }) {
  const load = useCallback(() => classDesk.report(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView state={state} retry={retry} what="báo cáo">
      {(report) => <View report={report} />}
    </LoadView>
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
    return <p>Lớp chưa có học sinh nên chưa có gì để báo cáo.</p>;
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-12">
      <section aria-labelledby="can-giup">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-4">
          <h2 id="can-giup" className="text-3xl">
            Em cần giúp
          </h2>
          <Button onClick={() => save(report)}>Tải bảng Excel</Button>
        </div>
        {help.length === 0 ? (
          <p>Hiện chưa có em nào.</p>
        ) : (
          <ul className="tq-ds">
            {help.map((s) => (
              <li key={s.id} className="grid gap-x-6 gap-y-1 md:grid-cols-[16rem_minmax(0,1fr)]">
                <span className="font-medium wrap-anywhere">{s.displayName}</span>
                <span>{s.help.map((h) => reason(s)[h]).join(" ")}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 max-w-prose text-sm text-muc-nhat">
          Một em có tên ở đây khi thiếu từ {HELP_RULES.missing} bài đã quá hạn, điểm trung bình dưới{" "}
          {HELP_RULES.lowPercent}% với ít nhất {HELP_RULES.lowNeeds} bài có điểm, hoặc còn bài phải
          làm mà {HELP_RULES.quietDays} ngày chưa nộp gì. Đây là gợi ý để hỏi thăm, không phải xếp
          loại.
        </p>
      </section>

      <section>
        <h2 id="tung-em" className="mb-3 text-2xl">
          Từng em
        </h2>
        <div className="tq-bang" tabIndex={0} role="region" aria-labelledby="tung-em">
          <table className="min-w-full tabular-nums">
            <thead>
              <tr>
                <th scope="col">Học sinh</th>
                <th scope="col">Nộp đủ</th>
                <th scope="col">Thiếu, quá hạn</th>
                <th scope="col">Nộp trễ</th>
                <th scope="col">Điểm bài giao</th>
                <th scope="col">Điểm thi</th>
                <th scope="col">Bỏ thi</th>
                <th scope="col">Đi học</th>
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
                  <td className="whitespace-nowrap">
                    {s.done} trên {s.assigned}
                  </td>
                  <td className={s.missing > 0 ? "text-but-do" : undefined}>{s.missing}</td>
                  <td>{s.late}</td>
                  <td>{pct(s.assignmentPercent)}</td>
                  <td>{pct(s.examPercent)}</td>
                  <td>{s.examsMissed}</td>
                  <td className="whitespace-nowrap">
                    {s.sessions > 0 ? `${s.attended} trên ${s.sessions} buổi` : "Chưa có"}
                  </td>
                  <td className="whitespace-nowrap">
                    {s.lastWorkAt ? submittedAt(s.lastWorkAt) : "Chưa nộp"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 max-w-prose text-sm text-muc-nhat">
          Điểm là phần trăm trên tổng điểm của bài. Bài đang chờ chấm chưa được tính, bài thiếu nằm
          ở cột riêng chứ không tính là 0. Bài quá hạn từ trước khi em vào lớp thì bỏ qua. Số liệu
          lúc {submittedAt(createdAt)}.
        </p>
      </section>

      <section>
        <h2 id="tung-bai" className="mb-3 text-2xl">
          Từng bài
        </h2>
        {assignments.length + exams.length === 0 ? (
          <p>Lớp chưa có bài giao hay kỳ thi nào.</p>
        ) : (
          <div className="tq-bang" tabIndex={0} role="region" aria-labelledby="tung-bai">
            <table className="min-w-full tabular-nums">
              <thead>
                <tr>
                  <th scope="col">Bài</th>
                  <th scope="col">Loại</th>
                  <th scope="col">Hạn nộp hoặc giờ đóng</th>
                  <th scope="col">Đã làm</th>
                  <th scope="col">Điểm trung bình</th>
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
      </section>
    </div>
  );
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
      <th scope="row" className="max-w-40 min-w-32 wrap-anywhere sm:max-w-96 sm:min-w-64">
        <Link to={to} className="inline-flex min-h-11 items-center">
          {title}
        </Link>
      </th>
      <td>{kind}</td>
      <td className="whitespace-nowrap">{at ? submittedAt(at) : "Không có hạn"}</td>
      <td className="whitespace-nowrap">
        {count} trên {expected} em
      </td>
      <td>{pct(percent)}</td>
    </tr>
  );
}
