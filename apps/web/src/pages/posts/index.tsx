import type { PostKind, PostSort } from "@thayquyt/contracts";
import { useCallback } from "react";
import { Link, useSearchParams } from "react-router";
import { community, POST_KINDS, POST_SORTS } from "../../lib/community.ts";
import { useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
import { ListFrame } from "../../list-frame.tsx";
import { LoadView } from "../../load-view.tsx";
import { PageHead } from "../../page-head.tsx";
import { Paged } from "../../paged.tsx";
import { ContestPanel, RecentPanel } from "../home/side.tsx";
import { PostCards } from "./parts.tsx";

export function PostsPage() {
  const session = useSession();
  return (
    <>
      <title>Bảng tin - ThayQuyt</title>
      <PageHead
        icon="news"
        title="Bảng tin"
        lead="Tin của ThayQuyt, mẹo học và các buổi thi sắp tới."
      />
      <div className="tq-hai-cot">
        {session.status === "loading" ? <div /> : <Feed key={session.status} />}
        <aside>
          <ContestPanel />
          {session.status === "user" && <RecentPanel />}
        </aside>
      </div>
    </>
  );
}

const pick = <K extends string>(value: string | null, names: Record<K, string>) =>
  value !== null && value in names ? (value as K) : null;

function Feed() {
  const [params] = useSearchParams();
  const kind = pick<PostKind>(params.get("kind"), POST_KINDS);
  const sort = pick<PostSort>(params.get("sort"), POST_SORTS) ?? "new";
  const page = params.get("page") ?? "1";
  const load = useCallback(() => {
    const query = new URLSearchParams({ sort, page });
    if (kind) query.set("kind", kind);
    return community.posts(query);
  }, [kind, sort, page]);
  const { state, retry } = useLoad(load);
  const to = (change: { kind?: PostKind | null; sort?: PostSort }) => {
    const next = { kind, sort, ...change };
    const query = new URLSearchParams();
    if (next.kind) query.set("kind", next.kind);
    if (next.sort !== "new") query.set("sort", next.sort);
    return `?${query}`;
  };
  const item = (label: string, href: string, here: boolean) => (
    <Link
      key={label}
      to={href}
      preventScrollReset
      className="tq-muc-loc"
      aria-current={here ? "true" : undefined}
    >
      {label}
    </Link>
  );
  return (
    <section aria-label="Bài viết">
      <ListFrame
        cards
        tabs={
          <nav aria-label="Loại bài" className="tq-loc-nhanh">
            {item("Tất cả", to({ kind: null }), kind === null)}
            {(Object.keys(POST_KINDS) as PostKind[]).map((k) =>
              item(POST_KINDS[k], to({ kind: k }), k === kind),
            )}
          </nav>
        }
        tools={
          <nav aria-label="Thứ tự" className="tq-loc-nhanh">
            {(Object.keys(POST_SORTS) as PostSort[]).map((s) =>
              item(POST_SORTS[s], to({ sort: s }), s === sort),
            )}
          </nav>
        }
      >
        <LoadView state={state} retry={retry} what="bảng tin">
          {({ data, meta }) => (
            <Paged meta={meta} unit="bài viết">
              {data.length === 0 ? (
                <p className="tq-khung p-5">Chưa có bài nào ở mục này.</p>
              ) : (
                <PostCards items={data} />
              )}
            </Paged>
          )}
        </LoadView>
      </ListFrame>
    </section>
  );
}
