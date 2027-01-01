import { DAILY_TASKS, type DailyTask, type Mission, type PetHome } from "@thayquyt/contracts";
import { Button, Icon, JOURNEY_ART } from "@thayquyt/ui";
import { pets } from "../../lib/library.ts";
import { WORLD_PATH } from "../../lib/subjects.ts";
import { Panel } from "../../panel.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { TaskFailure, useTask } from "../../task.tsx";

const PERIODS: Record<Mission["period"], { title: string; end: string }> = {
  week: { title: "Tuần này", end: "Chủ nhật" },
  month: { title: "Tháng này", end: "cuối tháng" },
};

/** Nhiệm vụ hôm nay lấy xu, nhiệm vụ tuần và tháng lấy XP. */
export function Quests({
  list,
  home,
  onHome,
}: {
  list: Mission[];
  /** null khi chưa tải được: chỉ bỏ phần hôm nay. */
  home: PetHome | null;
  onHome: (home: PetHome) => void;
}) {
  if (!home && list.length === 0) return null;
  return (
    <Panel
      icon="target"
      title="Nhiệm vụ"
      more={{ to: "/tin-hoc/thanh-tich", label: "Điểm của em" }}
    >
      <div className="tq-nhiem-vu">
        {home && <Today tasks={home.tasks} onHome={onHome} />}
        {list.length > 0 && (
          <div>
            {list.map((mission) => (
              <Track key={mission.period} mission={mission} />
            ))}
          </div>
        )}
      </div>
    </Panel>
  );
}

const TASKS: Record<DailyTask, string> = {
  study: "Học xong một bài hoặc chơi xong một ván",
  level: "Qua một ải trong Hành trình",
  clean: `Đúng ngay lần đầu ${DAILY_TASKS.clean.need} câu trong ải`,
};
const ORDER = Object.keys(TASKS) as DailyTask[];

function Today({ tasks, onHome }: Pick<PetHome, "tasks"> & { onHome: (home: PetHome) => void }) {
  const { busy, failure, run } = useTask();
  const sorted = [...tasks].sort((a, b) => ORDER.indexOf(a.task) - ORDER.indexOf(b.task));
  return (
    <section aria-label="Nhiệm vụ hôm nay">
      <h3>Hôm nay</h3>
      <ul>
        {sorted.map(({ task, done, claimed }) => {
          const { need, coins } = DAILY_TASKS[task];
          const reached = done >= need;
          return (
            <li key={task} data-xong={reached || undefined}>
              <span className="tq-viec-dau">
                {reached && <Icon name="check" />}
                <span className="sr-only">{reached ? "Đã xong: " : "Chưa xong: "}</span>
              </span>
              <p className="min-w-0 flex-1">
                {TASKS[task]}
                <span className="block text-sm text-muc-nhat tabular-nums">
                  {Math.min(done, need)} trên {need}
                </span>
              </p>
              {reached && !claimed ? (
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => void run(async () => onHome(await pets.claim(task)))}
                >
                  Nhận {coins} xu
                </Button>
              ) : claimed ? (
                <span className="text-sm font-semibold text-la">Đã nhận</span>
              ) : (
                <span className="tq-thuong">
                  <img src={JOURNEY_ART.coin} alt="" width={22} height={22} />
                  {coins} xu
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <TaskFailure failure={failure} />
      {tasks.some((t) => t.task !== "study" && t.done < DAILY_TASKS[t.task].need) && (
        <p className="mt-3">
          <ActionLink small icon="next" to={WORLD_PATH}>
            Đi vượt ải
          </ActionLink>
        </p>
      )}
    </section>
  );
}

/** Tới mốc là XP tự cộng, không phải bấm nhận. */
function Track({ mission: { period, done, steps } }: { mission: Mission }) {
  const { title, end } = PERIODS[period];
  const next = steps.find((s) => s.need > done);
  return (
    <section aria-label={`Nhiệm vụ ${title.toLowerCase()}`}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
        <h3>{title}</h3>
        <p className="text-sm text-muc-nhat">
          {next
            ? `Thêm ${next.need - done} việc trước ${end} là được ${next.xp} XP`
            : `Đủ mọi mốc với ${done} việc`}
        </p>
      </div>
      <ol className="tq-chang">
        {steps.map(({ need, xp }, i) => {
          const from = steps[i - 1]?.need ?? 0;
          const part = Math.min(1, Math.max(0, (done - from) / (need - from)));
          return (
            <li key={need} data-xong={done >= need || undefined}>
              <i aria-hidden="true" style={{ width: `${part * 100}%` }} />
              <span className="tq-chang-moc">
                {done >= need ? <Icon name="check" /> : need}
                {done >= need && <span className="sr-only">Đã xong {need}</span>}
                <span className="sr-only"> việc</span>
              </span>
              <span className="tabular-nums text-muc-nhat">+{xp} XP</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
