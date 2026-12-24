import type { Topic, TopicCount, TriedProblem } from "@thayquyt/contracts";
import { Icon } from "@thayquyt/ui";
import { Link } from "react-router";
import { practice, TOPICS } from "../../lib/problems.ts";
import { useLoad } from "../../lib/use-load.ts";

/** Các chủ đề theo thứ tự nên học, và em đã giải tới đâu. Không khoá chủ đề nào. */
export function TopicPath({
  current,
  tried,
}: {
  current: Topic | undefined;
  /** null khi chưa đăng nhập hoặc chưa tải xong. */
  tried: TriedProblem[] | null;
}) {
  const { state } = useLoad(practice.topics);
  // Không tải được thì danh sách bài vẫn dùng như thường.
  const topics = state.status === "ready" ? state.data : [];
  const list = <Steps topics={topics} current={current} tried={tried} />;
  return (
    <nav aria-label="Lộ trình chủ đề" className="tq-khung min-w-0">
      <details key={current} className="group lg:hidden">
        <summary className="flex min-h-12 cursor-pointer items-center gap-2 px-4 font-semibold">
          <Icon name="flag" />
          <span className="min-w-0 flex-1">Chủ đề: {current ? TOPICS[current] : "Tất cả"}</span>
          <span className="-rotate-90 group-open:rotate-90">
            <Icon name="left" />
          </span>
        </summary>
        <div className="border-t border-ke p-2">{list}</div>
      </details>
      <div className="p-3 max-lg:hidden">
        <h2 className="px-2 pt-1 pb-2 text-lg">Lộ trình</h2>
        {list}
      </div>
    </nav>
  );
}

function Steps({
  topics,
  current,
  tried,
}: {
  topics: TopicCount[];
  current: Topic | undefined;
  tried: TriedProblem[] | null;
}) {
  return (
    <ol className="tq-lo-trinh">
      <li>
        <Link to="/luyen-tap" aria-current={current ? undefined : "true"}>
          <span className="grid place-items-center">
            <Icon name="code" />
          </span>
          Tất cả bài
        </Link>
      </li>
      {topics.map(({ topic, total }) => {
        const solved = tried?.filter((p) => p.solved && p.topics.includes(topic)).length ?? 0;
        const done = solved >= total;
        return (
          <li key={topic}>
            <Link
              to={`/luyen-tap?topic=${topic}`}
              aria-current={current === topic ? "true" : undefined}
            >
              <span
                aria-hidden="true"
                className="tq-o-lam"
                data-lam={done ? "xong" : solved > 0 ? "thu" : undefined}
              >
                {done ? <Icon name="check" /> : solved > 0 ? solved : null}
              </span>
              <span className="min-w-0">
                {TOPICS[topic]}
                <span className="block text-sm font-normal text-muc-nhat">
                  {tried ? `Đã giải ${solved} trên ${total} bài` : `${total} bài`}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
