import type { FileRef, PostContest, PostSummary } from "@thayquyt/contracts";
import { ActionIcon } from "@thayquyt/ui";
import { useState } from "react";
import { Link } from "react-router";
import { community, POST_KINDS } from "../../lib/community.ts";
import { useSession } from "../../lib/session.ts";
import { ago, dateOf, period, submittedAt } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { Panel } from "../../panel.tsx";
import { useTask } from "../../task.tsx";

import { contestStatus } from "../home/side.tsx";

export function PostContestInfo({ contest }: { contest?: PostContest | null }) {
  if (!contest) return null;
  return (
    <p className="mt-2 text-sm text-muc-nhat">
      <Link to={`/tin-hoc/contest/${contest.id}`} className="relative">
        Xem cuộc thi {contest.title}
      </Link>
      <span className="block">
        {contestStatus(contest, Date.parse(contest.serverNow))} · {contest.problemCount} bài
      </span>
      <span className="block">{period(contest.startsAt, contest.endsAt)}</span>
    </p>
  );
}

export const postUrl = (id: string) => `/tin-hoc/bang-tin/${id}`;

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
      <ActionIcon name={state.liked ? "like" : "unlike"} size={22} />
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
        <ActionIcon name="comment" size={22} />
        {post.comments}
        <span className="sr-only"> bình luận</span>
      </Link>
    </div>
  );
}

const Title = ({ post, className }: { post: PostSummary; className: string }) => (
  <h3 className={`mt-1 wrap-anywhere ${className}`}>
    <Link to={postUrl(post.id)} className="tq-phu-dong">
      {post.title}
    </Link>
  </h3>
);

/** Bài đứng đầu: ảnh bên trái, chữ bên phải. */
function Lead({ post, image }: { post: PostSummary; image: FileRef }) {
  return (
    <div className="grid items-center gap-x-6 gap-y-4 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <img src={image.url} alt="" width="640" height="360" className="tq-anh-bia" />
      <div className="min-w-0">
        <Byline post={post} />
        <Title post={post} className="text-2xl" />
        <p className="mt-2 line-clamp-4 wrap-anywhere">{post.excerpt}</p>
        <PostContestInfo contest={post.contest} />
        <Counts post={post} />
      </div>
    </div>
  );
}

function Brief({ post }: { post: PostSummary }) {
  return (
    <div className="flex h-full gap-4">
      <div className="flex min-w-0 flex-1 flex-col">
        <Byline post={post} />
        <Title post={post} className="text-lg" />
        <p className="mt-1 mb-1 line-clamp-3 text-muc-nhat wrap-anywhere">{post.excerpt}</p>
        <PostContestInfo contest={post.contest} />
        <div className="mt-auto">
          <Counts post={post} />
        </div>
      </div>
      {post.image && <Thumb image={post.image} className="h-20 w-28" />}
    </div>
  );
}

const Thumb = ({ image, className }: { image: FileRef; className: string }) => (
  <img
    src={image.url}
    alt=""
    width="160"
    height="112"
    loading="lazy"
    className={`mt-1 shrink-0 rounded-md bg-nen object-cover ${className}`}
  />
);

/** Trang bảng tin: bài đầu có ảnh thì trải hết bề ngang, các bài sau thành thẻ hai cột. */
export function PostCards({ items }: { items: PostSummary[] }) {
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {items.map((post, i) => {
        const cover = i === 0 && post.image;
        return (
          <li key={post.id} className={`tq-the p-4 sm:p-5 ${cover ? "md:col-span-2" : ""}`}>
            {cover ? <Lead post={post} image={cover} /> : <Brief post={post} />}
          </li>
        );
      })}
    </ul>
  );
}

/** Các bài viết xếp dọc trong một khung. */
export function PostList({
  items,
  compact = false,
}: {
  items: PostSummary[];
  /** Chỉ tên bài và một dòng đầu, dùng khi tin tức không phải việc chính của trang. */
  compact?: boolean;
}) {
  return (
    <ul>
      {items.map((post, i) => (
        <li key={post.id}>
          {compact ? (
            <div className="flex gap-5">
              <div className="min-w-0 flex-1">
                <Byline post={post} />
                <Title post={post} className="text-base" />
                <p className="line-clamp-1 text-sm text-muc-nhat">{post.excerpt}</p>
                <PostContestInfo contest={post.contest} />
              </div>
              {post.image && <Thumb image={post.image} className="h-16 w-24" />}
            </div>
          ) : i === 0 && post.image ? (
            <Lead post={post} image={post.image} />
          ) : (
            <Brief post={post} />
          )}
        </li>
      ))}
    </ul>
  );
}

const OTHERS = 4;
const newest = () => community.posts(new URLSearchParams());

/** Vài bài mới nhất để đọc tiếp, bỏ bài đang mở. */
export function OtherPosts({ except }: { except: string }) {
  const { state } = useLoad(newest);
  const others =
    state.status === "ready" ? state.data.data.filter((p) => p.id !== except).slice(0, OTHERS) : [];
  if (others.length === 0) return null;
  return (
    <Panel title="Bài khác" more={{ to: "/tin-hoc/bang-tin", label: "Tất cả" }}>
      <ul>
        {others.map((post) => (
          <li key={post.id}>
            <Link to={postUrl(post.id)} className="tq-phu-dong wrap-anywhere">
              {post.title}
            </Link>
            <p className="text-sm text-muc-nhat">
              {POST_KINDS[post.kind]}, {dateOf(post.publishedAt)}
            </p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
