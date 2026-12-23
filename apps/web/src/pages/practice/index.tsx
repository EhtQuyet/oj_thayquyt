import type { ProblemSummary } from "@thayquyt/contracts";
import { Button, TextField, VERDICTS } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link, useSearchParams } from "react-router";
import { Band } from "../../band.tsx";
import { DIFFICULTIES, options } from "../../lib/course-labels.ts";
import { LANGUAGE_CODES, practice } from "../../lib/problems.ts";
import { useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { Choice, Pages } from "../../search-parts.tsx";
import { DifficultyMark } from "./difficulty.tsx";

const FILTERS = ["language", "difficulty", "q", "page"];

export function PracticePage() {
  const [params, setParams] = useSearchParams();
  const query = new URLSearchParams(
    FILTERS.flatMap((name) => {
      const value = params.get(name);
      return value ? [[name, value]] : [];
    }),
  ).toString();
  const load = useCallback(
    (signal: AbortSignal) => practice.list(new URLSearchParams(query), signal),
    [query],
  );
  const { state, retry } = useLoad(load);
  const signedIn = useSession().status === "user";

  return (
    <>
      <title>Luyện tập - ThayQuyt</title>
      <Band className="pt-10 pb-8">
        <h1 className="text-4xl sm:text-5xl">Luyện tập</h1>
        <p className="mt-3 text-lg">Chọn một bài, viết code, bắt cho hết bọ.</p>
        <form
          key={query}
          role="search"
          className="mt-6 grid items-end gap-4 sm:grid-cols-[1fr_10rem_10rem_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            const next = new URLSearchParams();
            for (const [name, value] of new FormData(e.currentTarget)) {
              if (typeof value === "string" && value.trim()) next.set(name, value.trim());
            }
            setParams(next);
          }}
        >
          <TextField
            name="q"
            type="search"
            label="Tên bài"
            maxLength={100}
            defaultValue={params.get("q") ?? ""}
          />
          <Choice
            name="language"
            label="Ngôn ngữ"
            value={params.get("language")}
            items={options(LANGUAGE_CODES)}
          />
          <Choice
            name="difficulty"
            label="Độ khó"
            value={params.get("difficulty")}
            items={options(DIFFICULTIES)}
          />
          <Button type="submit" variant="secondary">
            Tìm
          </Button>
        </form>
      </Band>
      <LoadView state={state} retry={retry} what="danh sách bài">
        {({ data, meta }) => (
          <>
            <div className="mt-8 mb-3 flex flex-wrap items-center justify-between gap-x-6">
              <p role="status" className="text-muc-nhat">
                {meta.total} bài
              </p>
              {signedIn && (
                <Link to="/bai-nop" className="inline-flex min-h-11 items-center">
                  Các bài em đã nộp
                </Link>
              )}
            </div>
            {data.length === 0 ? <Empty filtered={query !== ""} /> : <List problems={data} />}
            <Pages query={query} page={meta.page} last={Math.ceil(meta.total / meta.pageSize)} />
          </>
        )}
      </LoadView>
    </>
  );
}

function List({ problems }: { problems: ProblemSummary[] }) {
  return (
    <ul className="border-t-4 border-muc">
      {problems.map(({ slug, title, difficulty, languages }) => (
        <li
          key={slug}
          className="grid items-center gap-x-6 border-b-3 border-ke py-2 sm:grid-cols-[minmax(0,1fr)_12rem_11rem]"
        >
          <Link
            to={`/luyen-tap/${slug}`}
            className="inline-flex min-h-11 items-center justify-self-start wrap-anywhere"
          >
            {title}
          </Link>
          <DifficultyMark aligned difficulty={difficulty} />
          <span className="text-muc-nhat">
            {languages.map((code) => LANGUAGE_CODES[code]).join(", ")}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Empty({ filtered }: { filtered: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-6 py-4">
      <img src={VERDICTS.WRONG_ANSWER.image} alt="" width="96" height="96" />
      {filtered ? (
        <p>
          Không có bài nào khớp. <Link to="/luyen-tap">Bỏ hết bộ lọc</Link>
        </p>
      ) : (
        <p>Chưa có bài nào. Thầy cô đang soạn những bài đầu tiên.</p>
      )}
    </div>
  );
}
