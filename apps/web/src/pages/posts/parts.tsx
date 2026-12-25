import type { PostSummary } from "@thayquyt/contracts";
import { Icon } from "@thayquyt/ui";
import { useState } from "react";
import { Link } from "react-router";
import { community, POST_KINDS } from "../../lib/community.ts";
import { useSession } from "../../lib/session.ts";
import { ago, submittedAt } from "../../lib/time.ts";
import { useTask } from "../../task.tsx";

export const postUrl = (id: string) => `/bang-tin/${id}`;

/** Loại bài, người viết và lúc đăng. */
export function Byline({ post }: { post: PostSummary }) {
  const [now] = useState(() => Date.now());
  const { kind, pinned, author, publishedAt } = post;
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muc-nhat">
      <b className="font-semibold text-muc">{POST_KINDS[kind]}</b>
      {pinned && <span>Đang ghim</span>}
      <span className="wrap-anywhere">{author}</span>
      <time dateTime={publishedAt} title={submittedAt(publishedAt)}>
        {ago(publishedAt, now)}
      </time>
    </p>
  );
}

/** Nút thích: đổi ngay khi bấm, hỏng thì trả về như cũ. Khách bấm vào thì tới trang đăng nhập. */
export function LikeButton({ post }: { post: PostSummary }) {
  const session = useSession();
  const [state, setState] = useState({ liked: post.liked, likes: post.likes });
  const { busy, run } = useTask();
  const face = (
    <>
      <Icon name="heart" />
      {state.likes}
      <span className="sr-only"> lượt thích</span>
    </>
  );
  if (session.status !== "user") {
    return (
      <Link
        to="/dang-nhap"
        state={{ from: postUrl(post.id) }}
        className="tq-thich"
        title="Đăng nhập để thích bài này"
      >
        {face}
      </Link>
    );
  }
  async function toggle() {
    const before = state;
    const liked = !state.liked;
    setState({ liked, likes: state.likes + (liked ? 1 : -1) });
    const sent = await run(async () => setState(await community.like(post.id, liked)));
    if (!sent) setState(before);
  }
  return (
    <button
      type="button"
      className="tq-thich"
      aria-pressed={state.liked}
      title={state.liked ? "Bỏ thích" : "Thích"}
      onClick={() => {
        if (!busy) void toggle();
      }}
    >
      {face}
    </button>
  );
}

function Counts({ post }: { post: PostSummary }) {
  return (
    <div className="-ml-2.5 flex items-center">
      <LikeButton post={post} />
      <Link to={`${postUrl(post.id)}#binh-luan`} className="tq-thich">
        <Icon name="chat" />
        {post.comments}
        <span className="sr-only"> bình luận</span>
      </Link>
    </div>
  );
}

/** Các bài viết. Bài đầu có ảnh thì ảnh trải hết bề ngang, các bài sau ảnh nhỏ nằm bên phải. */
export function PostList({ items }: { items: PostSummary[] }) {
  return (
    <ul>
      {items.map((post, i) => {
        const cover = i === 0 && post.image;
        return (
          <li key={post.id}>
            {cover && (
              <img
                src={cover.url}
                alt=""
                width="1200"
                height="525"
                className="tq-anh-bia mt-2 mb-4"
              />
            )}
            <div className="flex gap-5">
              <div className="min-w-0 flex-1">
                <Byline post={post} />
                <h3 className={`mt-1 wrap-anywhere ${i === 0 ? "text-xl" : "text-lg"}`}>
                  <Link to={postUrl(post.id)} className="tq-phu-dong">
                    {post.title}
                  </Link>
                </h3>
                <p className="mt-1 line-clamp-3 max-w-prose wrap-anywhere">{post.excerpt}</p>
                <Counts post={post} />
              </div>
              {post.image && !cover && (
                <img
                  src={post.image.url}
                  alt=""
                  width="160"
                  height="112"
                  loading="lazy"
                  className="mt-1 h-20 w-28 shrink-0 rounded-md bg-nen object-cover sm:h-28 sm:w-40"
                />
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
