import type { Post } from "@thayquyt/contracts";
import { useCallback } from "react";
import { Link, useParams } from "react-router";
import { Comments } from "../../comments.tsx";
import { LinkedText } from "../../linked-text.tsx";
import { community } from "../../lib/community.ts";
import { useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { NotHere } from "../../not-here.tsx";
import { BackLink } from "../../page-head.tsx";
import { Panel } from "../../panel.tsx";
import { ContestPanel, RecentPanel } from "../home/side.tsx";
import { Byline, LikeButton, OtherPosts, PostContestInfo } from "./parts.tsx";

export function PostPage() {
  const session = useSession();
  const { id = "" } = useParams();
  // Chờ biết ai đang xem, để nút thích đúng ngay từ đầu.
  if (session.status === "loading") return null;
  return <Loaded key={`${id}${session.status}`} id={id} signedIn={session.status === "user"} />;
}

function Loaded({ id, signedIn }: { id: string; signedIn: boolean }) {
  const load = useCallback(() => community.post(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="bài viết">
      {(post) =>
        post ? (
          <View post={post} signedIn={signedIn} />
        ) : (
          <NotHere title="Không có bài viết này">
            Có thể bài đã được rút về. <Link to="/tin-hoc/bang-tin">Xem bảng tin</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

function View({ post, signedIn }: { post: Post; signedIn: boolean }) {
  return (
    <>
      <title>{`${post.title} - ThayQuyt`}</title>
      <div className="tq-hai-cot">
        <div>
          <article className="tq-khung p-5 sm:p-8">
            <div className="mx-auto max-w-184">
              <BackLink to="/tin-hoc/bang-tin" label="Bảng tin" />
              <h1 className="mt-1 mb-2 text-3xl wrap-anywhere">{post.title}</h1>
              <Byline post={post} />
              <PostContestInfo contest={post.contest} />
              {post.image && (
                <img
                  src={post.image.url}
                  alt=""
                  width="1200"
                  height="525"
                  className="tq-anh-bia mt-5"
                />
              )}
              <div className="tq-doc mt-5">
                <LinkedText>{post.body}</LinkedText>
              </div>
              <div className="mt-4 -ml-2.5">
                <LikeButton post={post} />
              </div>
            </div>
          </article>
          <div id="binh-luan">
            <Panel title="Bình luận">
              <div className="p-5">
                <Comments target={{ postId: post.id }} />
              </div>
            </Panel>
          </div>
        </div>
        <aside>
          <OtherPosts except={post.id} />
          <ContestPanel />
          {signedIn && <RecentPanel />}
        </aside>
      </div>
    </>
  );
}
