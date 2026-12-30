import type { Topic, TopicCount, TriedProblem } from "@thayquyt/contracts";
import { Icon } from "@thayquyt/ui";
import { useState } from "react";
import { Link } from "react-router";
import { practice, TOPICS } from "../../lib/problems.ts";
import { useLoad } from "../../lib/use-load.ts";
import { Ring } from "../../ring.tsx";

const KEY = "tq-lo-trinh";

/** Cột lộ trình đang mở hay thu, nhớ trên máy này. Màn hẹp luôn thu, em tự mở khi cần. */
export function useTopicPath() {
  const [open, setOpen] = useState(() => localStorage.getItem(KEY) !== "thu");
  const toggle = () => {
    localStorage.setItem(KEY, open ? "thu" : "mo");
    setOpen(!open);
  };
  return { open, toggle };
}

interface Props {
  current: Topic | undefined;
  /** null khi chưa đăng nhập hoặc chưa tải xong. */
  tried: TriedProblem[] | null;
  /** Số bài của cả kho, null khi chưa biết. */
  total: number | null;
}

/** Các chủ đề theo thứ tự nên học, và em đã giải tới đâu. Không khoá chủ đề nào. */
export function TopicPath({
  open,
  toggle,
  ...of
}: Props & { /** Chỉ tính ở màn rộng. */ open: boolean; toggle: () => void }) {
  const { state } = useLoad(practice.topics);
  // Không tải được thì danh sách bài vẫn dùng như thường.
  const topics = state.status === "ready" ? state.data : [];
  const name = of.current ? TOPICS[of.current] : "tất cả chủ đề";
  const steps = <Steps topics={topics} {...of} />;
  return (
    <nav aria-label="Lộ trình chủ đề" className="tq-khung min-w-0">
      <details key={of.current} className="group lg:hidden">
        <summary className="flex min-h-12 cursor-pointer items-center gap-2 px-4">
          <span className="min-w-0 flex-1">
            <b className="font-semibold">Lộ trình:</b> {name}
          </span>
          <span className="group-open:rotate-180">
            <Icon name="open" />
          </span>
        </summary>
        <div className="border-t border-ke p-2">{steps}</div>
      </details>
      <div className="max-lg:hidden">
        <button type="button" className="tq-lo-trinh-nut" aria-expanded={open} onClick={toggle}>
          <span className="min-w-0 flex-1">
            <b className="font-semibold">Lộ trình</b>
            {!open && `: ${name}`}
          </span>
          <span className="text-sm text-muc-nhat">{open ? "Thu gọn" : "Mở ra"}</span>
          <span className={`text-muc-nhat ${open ? "rotate-180" : ""}`}>
            <Icon name="open" />
          </span>
        </button>
        {open && <div className="border-t border-ke p-2">{steps}</div>}
      </div>
    </nav>
  );
}

function Steps({ topics, current, tried, total }: Props & { topics: TopicCount[] }) {
  return (
    <ol className="tq-lo-trinh">
      <li>
        <Step
          to="/tin-hoc/luyen-tap"
          name="Tất cả bài"
          here={!current}
          total={total}
          solved={tried && tried.filter((p) => p.solved).length}
        />
      </li>
      {topics.map((t) => (
        <li key={t.topic}>
          <Step
            to={`/tin-hoc/luyen-tap?topic=${t.topic}`}
            name={TOPICS[t.topic]}
            here={current === t.topic}
            total={t.total}
            solved={tried && tried.filter((p) => p.solved && p.topics.includes(t.topic)).length}
          />
        </li>
      ))}
    </ol>
  );
}

function Step({
  to,
  name,
  here,
  solved,
  total,
}: {
  to: string;
  name: string;
  here: boolean;
  /** null: không biết em đã giải bài nào chưa. */
  solved: number | null;
  total: number | null;
}) {
  return (
    <Link to={to} aria-current={here ? "true" : undefined}>
      {solved !== null && (
        <Ring part={solved === 0 || total === null ? undefined : solved / total} />
      )}
      <span className="min-w-0 flex-1">{name}</span>
      {total !== null && (
        <span className="text-sm font-normal text-muc-nhat tabular-nums">
          <span aria-hidden="true">{solved === null ? total : `${solved}/${total}`}</span>
          <span className="sr-only">
            {solved === null ? `${total} bài` : `Đã giải ${solved} trên ${total} bài`}
          </span>
        </span>
      )}
    </Link>
  );
}
