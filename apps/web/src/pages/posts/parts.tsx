import type { PostContest, PostKind, PostSummary } from "@thayquyt/contracts";
import { ActionIcon, MenuIcon, type MenuIconName } from "@thayquyt/ui";
import { useState } from "react";
import { Link } from "react-router";
import { community, POST_KINDS } from "../../lib/community.ts";
import { useSession } from "../../lib/session.ts";
import { ago, dateOf, period, submittedAt } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { examPhase } from "../classes/parts.tsx";
import { Panel } from "../../panel.tsx";
import { ActionLink, PrimaryLink } from "../../primary-link.tsx";
import { useTask } from "../../task.tsx";

import { contestStatus } from "../home/side.tsx";

/** Cuộc thi đi kèm bài viết: đang ở đâu, lúc nào và nút vào thẳng. */
export function PostContestInfo({
  contest,
  large = false,
}: {
  contest?: PostContest | null;
  /** Trang chi tiết: thêm tên cuộc thi, nút là việc chính của trang. */
  large?: boolean;
}) {
  if (!contest) return null;
  const now = Date.parse(contest.serverNow);
  const to = `/tin-hoc/contest/${contest.id}`;
  if (large) {
    const open = examPhase(contest, now) === "open";
    return (
      <div className="tq-tin-thi" data-lon>
        <MenuIcon name="target" size={48} />
        <div className="min-w-0 flex-1 basis-60">
          <p className={`text-sm font-semibold ${open ? "text-la" : "text-muc-nhat"}`}>
            {contestStatus(contest, now)}
          </p>
          <h2 className="text-xl wrap-anywhere">{contest.title}</h2>
          <p className="text-sm text-muc-nhat">
            {contest.problemCount} bài, {period(contest.startsAt, contest.endsAt)}
          </p>
        </div>
        <PrimaryLink to={to}>Xem cuộc thi</PrimaryLink>
      </div>
    );
  }
  return (
    <div className="tq-tin-thi">
      <MenuIcon name="target" size={28} />
      <p className="min-w-0 flex-1 basis-48 text-sm">
        <b className="block font-semibold">
          {contestStatus(contest, now)}, {contest.problemCount} bài
        </b>
        {period(contest.startsAt, contest.endsAt)}
      </p>
      <ActionLink small icon="view" to={to} aria-label={`Xem cuộc thi ${contest.title}`}>
        Xem cuộc thi
      </ActionLink>
    </div>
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

export function Counts({ post }: { post: PostSummary }) {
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
  <h3 className={`mt-1 text-pretty wrap-anywhere ${className}`}>
    <Link to={postUrl(post.id)} className="tq-phu-dong">
      {post.title}
    </Link>
  </h3>
);

export const KIND_ICONS: Record<PostKind, MenuIconName> = {
  news: "news",
  tip: "cap",
  event: "flag",
};

/** Hình đứng trước bài: ảnh của bài, không có thì biểu tượng của loại bài. */
function Picture({ post }: { post: PostSummary }) {
  if (post.image) {
    return (
      <img
        src={post.image.url}
        alt=""
        width="160"
        height="112"
        loading="lazy"
        className="mt-1 h-16 w-24 shrink-0 rounded-md bg-nen object-cover"
      />
    );
  }
  return (
    <span className="tq-o-hinh mt-0.5" data-tin={post.kind}>
      <MenuIcon name={KIND_ICONS[post.kind]} size={28} />
    </span>
  );
}

function Brief({ post }: { post: PostSummary }) {
  return (
    <div className="flex h-full gap-4">
      <Picture post={post} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Byline post={post} />
        <Title post={post} className="text-lg" />
        <p className="mt-1 mb-1 line-clamp-3 text-muc-nhat wrap-anywhere">{post.excerpt}</p>
        <PostContestInfo contest={post.contest} />
        <div className="mt-auto">
          <Counts post={post} />
        </div>
      </div>
    </div>
  );
}

/** Trang bảng tin: mỗi bài một thẻ, xếp dọc để ít bài cũng không hở một góc. */
export function PostCards({ items }: { items: PostSummary[] }) {
  return (
    <ul className="grid gap-4">
      {items.map((post) => (
        <li key={post.id} className="tq-the p-4 sm:p-5">
          <Brief post={post} />
        </li>
      ))}
    </ul>
  );
}

/** Bảng tin gọn cho trang chủ: mỗi bài một dòng, đọc tiếp thì bấm vào. */
export function PostRows({ items }: { items: PostSummary[] }) {
  if (items.length === 0) return <p className="text-muc-nhat">Chưa có bài viết nào.</p>;
  return (
    <ul className="tq-tin-gon">
      {items.map((post) => (
        <li key={post.id} className="flex items-center gap-3.5">
          <span className="tq-o-hinh" data-tin={post.kind}>
            <MenuIcon name={KIND_ICONS[post.kind]} size={28} />
          </span>
          <div className="min-w-0 flex-1">
            <Link to={postUrl(post.id)} className="tq-phu-dong font-semibold wrap-anywhere">
              {post.title}
            </Link>
            <p className="text-sm text-muc-nhat">
              {POST_KINDS[post.kind]}, {dateOf(post.publishedAt)}
              {post.pinned && ", đang ghim"}
            </p>
          </div>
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
