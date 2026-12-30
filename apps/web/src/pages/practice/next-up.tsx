import type { NextProblem } from "@thayquyt/contracts";
import { useCallback } from "react";
import { judging } from "../../lib/judging.ts";
import { TOPICS } from "../../lib/problems.ts";
import { useLoad } from "../../lib/use-load.ts";
import { PrimaryLink } from "../../primary-link.tsx";
import { DifficultyMark } from "./difficulty.tsx";

export function nextReason({ why, topic }: NextProblem): string {
  if (why === "unfinished") return "Em đang làm dở bài này.";
  if (!topic) return "Bài em chưa giải.";
  const name = TOPICS[topic].toLowerCase();
  if (why === "same") return `Cùng chủ đề ${name}.`;
  return why === "next" ? `Sang chủ đề ${name}.` : `Bắt đầu từ chủ đề ${name}.`;
}

/** Bài nên làm tiếp. Chỉ là gợi ý nên lỗi mạng thì im lặng, danh sách vẫn dùng được. */
export function NextUp({ after }: { after?: string }) {
  const load = useCallback(() => judging.next(after), [after]);
  const { state } = useLoad(load);
  if (state.status !== "ready") return null;
  const next = state.data;
  if (!next) {
    return after === undefined ? null : <p>Em đã giải hết các bài đang mở. Giỏi lắm!</p>;
  }
  const unfinished = next.why === "unfinished";
  return (
    <section
      aria-label="Bài tiếp theo"
      className="tq-khung flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-3.5"
    >
      <div className="min-w-0 flex-1 basis-60">
        <p className="text-sm text-muc-nhat">
          {unfinished ? "Làm nốt bài đang dở" : "Bài tiếp theo của em"}
        </p>
        <h2 className="text-lg wrap-anywhere">{next.title}</h2>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 text-sm text-muc-nhat">
        {!unfinished && <span>{nextReason(next)}</span>}
        <DifficultyMark difficulty={next.difficulty} />
      </div>
      <PrimaryLink to={`/tin-hoc/luyen-tap/${next.slug}`}>
        {unfinished ? "Làm tiếp" : "Làm bài này"}
      </PrimaryLink>
    </section>
  );
}
