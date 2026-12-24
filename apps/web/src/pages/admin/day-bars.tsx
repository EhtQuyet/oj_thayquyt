import type { DailyFigures } from "@thayquyt/contracts";
import { useState } from "react";
import type { Section } from "../../lib/khu.ts";

const short = (day: string) => `${day.slice(8)}/${day.slice(5, 7)}`;
const whole = (value: number) => value.toLocaleString("vi-VN");

/** Số tròn ngay trên giá trị lớn nhất, làm mốc trên của khung. */
function ceiling(max: number): number {
  if (max <= 5) return 5;
  const step = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 5, 10].map((m) => m * step).find((v) => v >= max) ?? max;
}

function DayBars({
  title,
  unit,
  section,
  values,
}: {
  title: string;
  unit: string;
  section: Section;
  values: { day: string; value: number }[];
}) {
  const [over, setOver] = useState<number | null>(null);
  const top = ceiling(Math.max(0, ...values.map((v) => v.value)));
  const shown = over === null ? null : values[over];
  const total = values.reduce((sum, v) => sum + v.value, 0);
  return (
    <figure data-khu={section} className="tq-khung min-w-0 p-4">
      <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3">
        <strong>{title}</strong>
        <span className="text-sm text-muc-nhat tabular-nums">
          {shown
            ? `${short(shown.day)}: ${whole(shown.value)} ${unit}`
            : total === 0
              ? "Chưa có"
              : `Hôm nay: ${whole(values.at(-1)?.value ?? 0)}`}
        </span>
      </figcaption>
      <div aria-hidden="true">
        <p className="text-xs text-muc-nhat tabular-nums">{whole(top)}</p>
        <ul className="tq-cot" onMouseLeave={() => setOver(null)}>
          {values.map(({ day, value }, i) => (
            <li key={day} onMouseEnter={() => setOver(i)}>
              {value > 0 && <span style={{ height: `max(3px, ${(value / top) * 100}%)` }} />}
            </li>
          ))}
        </ul>
        <p className="mt-1 flex justify-between text-xs text-muc-nhat tabular-nums">
          <span>{short(values[0]?.day ?? "")}</span>
          <span>Hôm nay</span>
        </p>
      </div>
    </figure>
  );
}

const CHARTS: {
  key: Exclude<keyof DailyFigures, "day">;
  title: string;
  unit: string;
  section: Section;
}[] = [
  { key: "submissions", title: "Bài code nộp mỗi ngày", unit: "bài", section: "luyen-tap" },
  { key: "activeStudents", title: "Học sinh có học mỗi ngày", unit: "em", section: "dang-hoc" },
  { key: "newStudents", title: "Học sinh mới mỗi ngày", unit: "em", section: "scratch" },
];

export function DailyCharts({ daily }: { daily: DailyFigures[] }) {
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {CHARTS.map(({ key, ...chart }) => (
          <DayBars
            key={key}
            {...chart}
            values={daily.map((d) => ({ day: d.day, value: d[key] }))}
          />
        ))}
      </div>
      <details className="mt-3">
        <summary className="min-h-11 cursor-pointer content-center">Xem dạng bảng</summary>
        <div className="tq-khung max-h-96 overflow-auto px-5 py-1">
          <table aria-label="Số liệu từng ngày" className="w-full text-right tabular-nums">
            <thead className="text-muc-nhat">
              <tr className="border-b border-ke">
                <th scope="col" className="py-2 text-left font-normal">
                  Ngày
                </th>
                <th scope="col" className="py-2 pl-3 font-normal">
                  Bài code
                </th>
                <th scope="col" className="py-2 pl-3 font-normal">
                  Em có học
                </th>
                <th scope="col" className="py-2 pl-3 font-normal">
                  Em mới
                </th>
              </tr>
            </thead>
            <tbody>
              {daily.toReversed().map((d) => (
                <tr key={d.day} className="border-b border-ke last:border-b-0">
                  <th scope="row" className="py-1.5 text-left font-normal">
                    {short(d.day)}
                  </th>
                  <td>{whole(d.submissions)}</td>
                  <td>{whole(d.activeStudents)}</td>
                  <td>{whole(d.newStudents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
