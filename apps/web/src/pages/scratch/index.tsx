import { type ActivitySummary, difficultySchema } from "@thayquyt/contracts";
import { VERDICTS } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link, useSearchParams } from "react-router";
import { SeedArt } from "../../course-cover.tsx";
import { Empty } from "../../empty.tsx";
import { DIFFICULTIES, options } from "../../lib/course-labels.ts";
import { scratch } from "../../lib/scratch.ts";
import { useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { ListFrame, Total } from "../../list-frame.tsx";
import { PageHead } from "../../page-head.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { Paged } from "../../paged.tsx";
import { DifficultyMark } from "../practice/difficulty.tsx";

export function ScratchPage() {
  const [params] = useSearchParams();
  const difficulty = difficultySchema.safeParse(params.get("difficulty")).data ?? "";
  const query = new URLSearchParams({
    ...(difficulty && { difficulty }),
    ...(params.get("page") && { page: params.get("page") ?? "" }),
  }).toString();
  const load = useCallback(
    (signal: AbortSignal) => scratch.list(new URLSearchParams(query), signal),
    [query],
  );
  const { state, retry } = useLoad(load);
  const signedIn = useSession().status === "user";

  return (
    <div data-khoi="tieu-hoc" className="text-(length:--co-chu)">
      <title>Làm dự án Scratch - ThayQuyt</title>
      <PageHead
        title="Làm dự án Scratch"
        lead="Trò chơi, truyện kể, phim hoạt hình của chính em."
        actions={
          signedIn && (
            <ActionLink icon="block" to="/du-an">
              Dự án em đã nộp
            </ActionLink>
          )
        }
      />
      <ListFrame
        cards
        tabs={
          <nav aria-label="Độ khó" className="tq-loc-nhanh">
            {[{ value: "", label: "Tất cả" }, ...options(DIFFICULTIES)].map(({ value, label }) => (
              <Link
                key={value}
                to={value ? `?difficulty=${value}` : "?"}
                aria-current={value === difficulty ? "true" : undefined}
                className="tq-muc-loc min-h-(--cham)"
              >
                {label}
                {value === difficulty && <Total of={state} />}
              </Link>
            ))}
          </nav>
        }
        tools={
          <ol className="tq-khoi tq-khoi-ngang" aria-label="Cách làm">
            <li className="bg-(--manh-mo-dau)">chọn một dự án</li>
            <li className="bg-(--manh-chu)">làm từng bước trong Scratch</li>
            <li className="bg-(--manh-video)">dán link để nộp</li>
          </ol>
        }
      >
        <LoadView state={state} retry={retry} what="các dự án">
          {({ data, meta }) => (
            <Paged meta={meta} unit="dự án">
              {data.length === 0 ? <Nothing filtered={difficulty !== ""} /> : <List items={data} />}
            </Paged>
          )}
        </LoadView>
      </ListFrame>
    </div>
  );
}

function List({ items }: { items: ActivitySummary[] }) {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(({ slug, title, difficulty, goal }) => (
        <li key={slug} className="tq-the">
          <SeedArt seed={slug} />
          <div className="flex flex-1 flex-col items-start gap-2 p-5">
            <h2 className="text-2xl">
              <Link to={`/scratch/${slug}`} className="tq-phu-dong wrap-anywhere">
                {title}
              </Link>
            </h2>
            <p className="line-clamp-3 wrap-anywhere">{goal}</p>
            <p className="mt-auto pt-2">
              <DifficultyMark difficulty={difficulty} />
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Nothing({ filtered }: { filtered: boolean }) {
  return (
    <Empty image={VERDICTS.WRONG_ANSWER.image}>
      {filtered ? (
        <p>
          Chưa có dự án nào ở mức này. <Link to="/scratch">Xem tất cả</Link>
        </p>
      ) : (
        <p>Chưa có dự án nào. Thầy cô đang soạn những dự án đầu tiên.</p>
      )}
    </Empty>
  );
}
