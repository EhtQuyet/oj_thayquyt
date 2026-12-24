import { type PlatformFigures, type PlatformReport, REPORT_DAYS } from "@thayquyt/contracts";
import { useCallback } from "react";
import { Link, useSearchParams } from "react-router";
import { DeskHead } from "../../page-head.tsx";
import { platformReport } from "../../lib/admin.ts";
import { submittedAt } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { DailyCharts } from "./day-bars.tsx";
import { LoadView } from "../../load-view.tsx";

export function FiguresPage() {
  const wanted = Number(useSearchParams()[0].get("ngay"));
  const days = REPORT_DAYS.find((d) => d === wanted) ?? 30;
  return (
    <>
      <title>Số liệu - ThayQuyt</title>
      <DeskHead
        icon="chart"
        title="Số liệu"
        lead="Chỉ có số đếm, không có tên ai. Tài khoản giáo viên và quản trị không tính vào số học sinh."
        actions={
          <nav aria-label="Khoảng thời gian" className="flex flex-wrap gap-1.5">
            {REPORT_DAYS.map((d) => (
              <Link
                key={d}
                to={`?ngay=${d}`}
                preventScrollReset
                aria-current={d === days ? "true" : undefined}
                className="tq-muc-loc"
              >
                {d} ngày qua
              </Link>
            ))}
          </nav>
        }
      />
      <div className="pt-5">
        <Figures key={days} days={days} />
      </div>
    </>
  );
}

function Figures({ days }: { days: number }) {
  const load = useCallback(() => platformReport(days), [days]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView state={state} retry={retry} what="số liệu">
      {(report) => <View report={report} days={days} />}
    </LoadView>
  );
}

const share = (part: number, whole: number) =>
  whole === 0 ? "Chưa có" : `${Math.round((part / whole) * 100)}%`;
const seconds = (value: number | null) =>
  value === null
    ? "Chưa có"
    : value < 90
      ? `${value.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} giây`
      : `${Math.round(value / 60).toLocaleString("vi-VN")} phút`;
const whole = (value: number) => value.toLocaleString("vi-VN");

type Line = { name: string; note?: string; read: (f: PlatformFigures) => string };
const GROUPS: { name: string; lines: Line[] }[] = [
  {
    name: "Học sinh",
    lines: [
      { name: "Tài khoản mới", read: (f) => whole(f.newStudents) },
      {
        name: "Em mới đã bắt đầu học",
        note: "Đã mở bài học đầu tiên hoặc nộp bài đầu tiên.",
        read: (f) => share(f.startedStudents, f.newStudents),
      },
      {
        name: "Em có học",
        note: "Mở bài, nộp bài hoặc làm trắc nghiệm. Chỉ đăng nhập thì không tính.",
        read: (f) => whole(f.activeStudents),
      },
      {
        name: "Em học cả kỳ này lẫn kỳ liền trước",
        read: (f) => whole(f.returningStudents),
      },
    ],
  },
  {
    name: "Khoá học",
    lines: [
      { name: "Lượt ghi danh", read: (f) => whole(f.enrollments) },
      { name: "Bài học xong", read: (f) => whole(f.lessonsCompleted) },
      { name: "Khoá học xong", read: (f) => whole(f.coursesCompleted) },
    ],
  },
  {
    name: "Chấm bài",
    lines: [
      { name: "Bài code nộp", read: (f) => whole(f.submissions) },
      {
        name: "Bài code có kết quả",
        note: "Phần còn lại đang chờ hoặc bị máy chấm báo hỏng.",
        read: (f) => share(f.judged, f.submissions),
      },
      { name: "Máy chấm báo hỏng", read: (f) => whole(f.broken) },
      { name: "Chờ kết quả, trung vị", read: (f) => seconds(f.typicalSeconds) },
      {
        name: "Chờ kết quả, p95",
        note: "95 trên 100 bài có kết quả nhanh hơn mức này.",
        read: (f) => seconds(f.slowSeconds),
      },
      { name: "Dự án Scratch nộp", read: (f) => whole(f.scratchSubmissions) },
    ],
  },
  {
    name: "Lớp và kỳ thi",
    lines: [
      {
        name: "Lớp có học sinh làm bài",
        read: (f) => whole(f.activeClassrooms),
      },
      {
        name: "Em vào thi",
        note: "Trên tổng số em của các lớp có kỳ thi đóng trong khoảng này.",
        read: (f) => share(f.examsTaken, f.examSeats),
      },
    ],
  },
];

function View({ report, days }: { report: PlatformReport; days: number }) {
  return (
    <>
      <p className="mb-5 text-muc-nhat">
        Kỳ này tính từ {submittedAt(report.from)} tới {submittedAt(report.to)}. Kỳ trước là {days}{" "}
        ngày liền trước đó.
      </p>
      <DailyCharts daily={report.daily} />
      <div className="mt-8 grid gap-x-6 gap-y-8 xl:grid-cols-2">
        {GROUPS.map(({ name, lines }) => (
          <section key={name}>
            <h2 className="mb-3 text-2xl">{name}</h2>
            <div className="tq-khung px-5 py-1">
              <table aria-label={name} className="w-full tabular-nums">
                <thead className="text-muc-nhat">
                  <tr className="border-b border-ke">
                    <th scope="col" className="py-2 text-left font-normal">
                      Chỉ số
                    </th>
                    <th scope="col" className="w-24 py-2 pl-3 text-right font-normal sm:w-32">
                      Kỳ này
                    </th>
                    <th scope="col" className="w-24 py-2 pl-3 text-right font-normal sm:w-32">
                      Kỳ trước
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line) => (
                    <tr key={line.name} className="border-b border-ke align-top last:border-b-0">
                      <th scope="row" className="py-2 text-left font-normal">
                        {line.name}
                        {line.note && (
                          <span className="block text-sm text-muc-nhat">{line.note}</span>
                        )}
                      </th>
                      <td className="py-2 pl-3 text-right font-medium">
                        {line.read(report.current)}
                      </td>
                      <td className="py-2 pl-3 text-right text-muc-nhat">
                        {line.read(report.previous)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
