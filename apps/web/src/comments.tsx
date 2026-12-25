import { type Comment, commentText } from "@thayquyt/contracts";
import { Button, Quyt, TextAreaField, useConfirm } from "@thayquyt/ui";
import { type SubmitEvent, useCallback, useState } from "react";
import { useLocation } from "react-router";
import { community, type CommentTarget } from "./lib/community.ts";
import { initials } from "./lib/initials.ts";
import { useSession } from "./lib/session.ts";
import { ago, submittedAt } from "./lib/time.ts";
import { useLoad } from "./lib/use-load.ts";
import { LoadView } from "./load-view.tsx";
import { ActionLink } from "./primary-link.tsx";
import { TaskFailure, useTask } from "./task.tsx";

/** Bình luận dưới một bài viết hoặc một bài code. Đặt `key` theo nơi bình luận. */
export function Comments({ target }: { target: CommentTarget }) {
  const session = useSession();
  const { pathname, search } = useLocation();
  if (session.status === "loading") return null;
  if (session.status !== "user") {
    return (
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <p>Đăng nhập để đọc và viết bình luận.</p>
        <ActionLink icon="person" small to="/dang-nhap" state={{ from: pathname + search }}>
          Đăng nhập
        </ActionLink>
      </div>
    );
  }
  const { student, roles } = session.user;
  const nameless = roles.every((r) => r === "student") && !student?.publicNickname;
  return <Thread target={target} nameless={nameless} />;
}

function Thread({ target, nameless }: { target: CommentTarget; nameless: boolean }) {
  const [first] = useState(target);
  const load = useCallback(() => community.comments(first, 1), [first]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView state={state} retry={retry} what="bình luận">
      {({ data, meta }) => (
        <List target={first} initial={data} count={meta.total} nameless={nameless} />
      )}
    </LoadView>
  );
}

function List({
  target,
  initial: start,
  count,
  nameless,
}: {
  target: CommentTarget;
  initial: Comment[];
  count: number;
  nameless: boolean;
}) {
  const [items, setItems] = useState(start);
  const [total, setTotal] = useState(count);
  const [page, setPage] = useState(1);
  const { busy, failure, run } = useTask();
  const [ask, dialog] = useConfirm();
  const [now] = useState(() => Date.now());

  const older = () =>
    run(async () => {
      const { data, meta } = await community.comments(target, page + 1);
      // Có người vừa viết thêm thì trang sau lặp lại vài dòng đã có.
      setItems((all) => [...all, ...data.filter((c) => all.every((a) => a.id !== c.id))]);
      setTotal(meta.total);
      setPage(page + 1);
    });
  async function remove(comment: Comment) {
    const yes = await ask({
      title: "Gỡ bình luận này?",
      text: comment.mine
        ? "Mọi người sẽ không thấy nó nữa."
        : `Bình luận của ${comment.author.name} sẽ biến mất với mọi người, và việc gỡ được ghi vào nhật ký.`,
      action: "Gỡ bình luận",
    });
    if (!yes) return;
    await run(async () => {
      await community.remove(comment.id);
      setItems((all) => all.filter((c) => c.id !== comment.id));
      setTotal((n) => n - 1);
    });
  }
  return (
    <div>
      {dialog}
      {nameless ? (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <p>Bình luận chỉ hiện biệt danh. Em đặt biệt danh rồi viết được ngay.</p>
          <ActionLink icon="person" small to="/ho-so">
            Đặt biệt danh
          </ActionLink>
        </div>
      ) : (
        <Write
          target={target}
          onSent={(comment) => {
            setItems((all) => [comment, ...all]);
            setTotal((n) => n + 1);
          }}
        />
      )}
      <p role="status" className="mt-5 text-sm text-muc-nhat">
        {total === 0 ? "Chưa có bình luận nào." : `${total} bình luận, mới nhất ở trên.`}
      </p>
      <ul className="mt-1">
        {items.map((comment) => (
          <li key={comment.id} className="flex items-start gap-3 border-t border-ke py-3.5">
            <Face author={comment.author} />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2.5">
                <b className="font-semibold wrap-anywhere">{comment.author.name}</b>
                {comment.author.staff && <span className="tq-nhan">ThayQuyt</span>}
                <time
                  dateTime={comment.createdAt}
                  title={submittedAt(comment.createdAt)}
                  className="text-sm text-muc-nhat"
                >
                  {ago(comment.createdAt, now)}
                </time>
              </p>
              <p className="mt-0.5 whitespace-pre-line wrap-anywhere">{comment.body}</p>
              {comment.canRemove && (
                <button
                  type="button"
                  disabled={busy}
                  className="-mb-2 min-h-11 cursor-pointer text-sm font-semibold text-muc-nhat hover:text-but-do"
                  onClick={() => void remove(comment)}
                >
                  Gỡ
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <TaskFailure failure={failure} />
      {items.length < total && (
        <Button variant="secondary" disabled={busy} onClick={() => void older()}>
          {busy ? "Đang tải" : "Xem bình luận cũ hơn"}
        </Button>
      )}
    </div>
  );
}

/** Học sinh có quả quýt của mình; người của ThayQuyt thì dùng chữ cái đầu của tên. */
export function Face({ author }: { author: Comment["author"] }) {
  if (!author.staff) return <Quyt color={author.bugColor} />;
  return (
    <span
      aria-hidden="true"
      className="grid size-8 shrink-0 place-items-center rounded-md bg-muc text-sm font-semibold text-giay"
    >
      {initials(author.name)}
    </span>
  );
}

function Write({ target, onSent }: { target: CommentTarget; onSent: (comment: Comment) => void }) {
  const [body, setBody] = useState("");
  const [error, setError] = useState<string>();
  const { busy, failure, run } = useTask();
  async function send(event: SubmitEvent) {
    event.preventDefault();
    const parsed = commentText.safeParse(body);
    setError(parsed.error?.issues[0]?.message);
    if (!parsed.success) return;
    await run(async () => {
      onSent(await community.say(target, parsed.data));
      setBody("");
    });
  }
  return (
    <form noValidate onSubmit={(e) => void send(e)}>
      <TextAreaField
        name="binh-luan"
        label="Viết bình luận"
        hint="Hỏi chỗ chưa hiểu, góp ý cách làm. Đừng chép cả lời giải hay ghi số điện thoại."
        rows={3}
        value={body}
        error={failure?.issues[0] ?? error}
        onChange={(e) => setBody(e.target.value)}
      />
      {failure && failure.issues.length === 0 && <TaskFailure failure={failure} />}
      <Button type="submit" variant="secondary" className="mt-3" disabled={busy}>
        {busy ? "Đang gửi" : "Gửi bình luận"}
      </Button>
    </form>
  );
}
