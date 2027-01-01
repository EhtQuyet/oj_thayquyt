import { DAILY_GOALS, type Progress } from "@thayquyt/contracts";
import { GAME_ART } from "@thayquyt/ui";
import { useState } from "react";
import { progress } from "../../lib/progress.ts";
import { Panel } from "../../panel.tsx";
import { TaskFailure, useTask } from "../../task.tsx";

/** Cây lớn theo số ngày có học trong 14 ngày gần nhất. Nghỉ một hôm thì cây không chết, chỉ chậm lớn. */
const STAGES = [
  { from: 0, name: "Hạt đang chờ nảy mầm", image: GAME_ART.tree1 },
  { from: 1, name: "Mầm vừa nhú", image: GAME_ART.tree2 },
  { from: 3, name: "Cây non", image: GAME_ART.tree3 },
  { from: 5, name: "Cây xanh lá", image: GAME_ART.tree4 },
  { from: 7, name: "Cây ra hoa", image: GAME_ART.tree5 },
  { from: 10, name: "Cây có quả xanh", image: GAME_ART.tree6 },
  { from: 13, name: "Cây chín quả", image: GAME_ART.tree7 },
] as const;

/** Cây quýt của em: hai tuần gần đây và mục tiêu hôm nay. */
export function Tree({ initial }: { initial: Progress }) {
  const [mine, setMine] = useState(initial);
  const { busy, failure, run } = useTask();
  const { goal, days, streak } = mine;
  const today = days.at(-1)?.count ?? 0;
  const active = days.filter((d) => d.count > 0).length;
  const stage = STAGES.findLast((s) => active >= s.from) ?? STAGES[0];
  const next = STAGES.find((s) => s.from > active);
  return (
    <Panel title={today >= goal ? "Xong mục tiêu hôm nay" : `Hôm nay: ${today} trên ${goal} việc`}>
      <div className="tq-cay">
        <img src={stage.image} alt="" width={480} height={531} />
        <div className="min-w-0">
          <p className="text-lg font-bold">{stage.name}</p>
          <p className="text-sm">
            {streak > 0 ? `Chuỗi ${streak} ngày học liền. ` : ""}
            {next
              ? `Học ${active} trên 14 ngày, đủ ${next.from} ngày là cây lớn thêm.`
              : `Học ${active} trên 14 ngày, cây đã lớn hết cỡ.`}
          </p>
        </div>
      </div>
      <div className="px-5 pb-4">
        <Fortnight days={days} goal={goal} />
        <TaskFailure failure={failure} />
        <label className="mt-3 flex items-center justify-between gap-3 text-sm">
          Mục tiêu mỗi ngày
          <select
            className="tq-o-nhap w-auto"
            value={goal}
            disabled={busy}
            onChange={(e) =>
              void run(async () => setMine(await progress.saveGoal(Number(e.target.value))))
            }
          >
            {DAILY_GOALS.map((n) => (
              <option key={n} value={n}>
                {n} việc
              </option>
            ))}
          </select>
        </label>
      </div>
    </Panel>
  );
}

const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const weekday = (day: string) => WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()];
const shortDay = (day: string) => `${Number(day.slice(8))}/${Number(day.slice(5, 7))}`;

/** Hai hàng, mỗi hàng một tuần, nên cùng cột là cùng thứ. Ô có viền là hôm nay. Ô đậm: đủ mục tiêu; ô nhạt: có làm. */
function Fortnight({ days, goal }: Pick<Progress, "days" | "goal">) {
  return (
    <div className="tq-hai-tuan">
      <div aria-hidden="true">
        {days.slice(-7).map(({ day }) => (
          <span key={day}>{weekday(day)}</span>
        ))}
      </div>
      <ol aria-label="14 ngày gần đây">
        {days.map(({ day, count }, i) => {
          const today = i === days.length - 1;
          const name = `${today ? "Hôm nay, " : ""}${weekday(day)} ${shortDay(day)}`;
          return (
            <li
              key={day}
              title={`${name}: ${count} việc`}
              data-nay={today || undefined}
              data-muc={count >= goal ? "du" : count > 0 ? "co" : undefined}
            >
              <span className="sr-only">{name}: </span>
              {count}
              <span className="sr-only"> việc</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
