import { type ActivitySummary, difficultySchema } from "@thayquyt/contracts";
import { VERDICTS } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link, useSearchParams } from "react-router";
import { Band } from "../../band.tsx";
import { DIFFICULTIES, options } from "../../lib/course-labels.ts";
import { scratch } from "../../lib/scratch.ts";
import { useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { Pages } from "../../search-parts.tsx";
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
      <Band className="grid items-center gap-8 pt-10 pb-8 md:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          <h1 className="text-4xl sm:text-5xl">Làm dự án Scratch</h1>
          <p className="mt-3">Trò chơi, truyện kể, phim hoạt hình của chính em.</p>
          {signedIn && (
            <Link to="/du-an" className="mt-2 inline-flex min-h-(--cham) items-center">
              Dự án em đã nộp
            </Link>
          )}
        </div>
        <ol className="tq-khoi" aria-label="Cách làm">
          <li className="bg-(--manh-mo-dau)">chọn một dự án</li>
          <li className="bg-(--manh-chu)">làm từng bước trong Scratch</li>
          <li className="bg-(--manh-video)">dán link để nộp</li>
        </ol>
      </Band>
      <nav aria-label="Độ khó" className="mt-6 flex flex-wrap gap-x-6 border-b border-ke">
        {[{ value: "", label: "Tất cả" }, ...options(DIFFICULTIES)].map(({ value, label }) => (
          <Link
            key={value}
            to={value ? `?difficulty=${value}` : "?"}
            aria-current={value === difficulty ? "true" : undefined}
            className="tq-muc-loc min-h-(--cham)"
          >
            {label}
          </Link>
        ))}
      </nav>
      <LoadView state={state} retry={retry} what="các dự án">
        {({ data, meta }) => (
          <>
            {data.length === 0 ? <Empty filtered={difficulty !== ""} /> : <List items={data} />}
            <Pages query={query} page={meta.page} last={Math.ceil(meta.total / meta.pageSize)} />
          </>
        )}
      </LoadView>
    </div>
  );
}

function List({ items }: { items: ActivitySummary[] }) {
  return (
    <ul className="grid gap-x-16 lg:grid-cols-2 2xl:grid-cols-3">
      {items.map(({ slug, title, difficulty, goal }) => (
        <li key={slug} className="border-b border-ke py-4">
          <h2 className="text-2xl">
            <Link
              to={`/scratch/${slug}`}
              className="inline-flex min-h-(--cham) items-center wrap-anywhere"
            >
              {title}
            </Link>
          </h2>
          <p className="line-clamp-3 max-w-[60ch] wrap-anywhere">{goal}</p>
          <p className="mt-1">
            <DifficultyMark difficulty={difficulty} />
          </p>
        </li>
      ))}
    </ul>
  );
}

function Empty({ filtered }: { filtered: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-6 py-8">
      <img src={VERDICTS.WRONG_ANSWER.image} alt="" width="128" height="128" />
      {filtered ? (
        <p>
          Chưa có dự án nào ở mức này. <Link to="/scratch">Xem tất cả</Link>
        </p>
      ) : (
        <p>Chưa có dự án nào. Thầy cô đang soạn những dự án đầu tiên.</p>
      )}
    </div>
  );
}
