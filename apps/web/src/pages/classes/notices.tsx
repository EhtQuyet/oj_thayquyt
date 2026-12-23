import type { Notification } from "@thayquyt/contracts";
import { Button } from "@thayquyt/ui";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Band } from "../../band.tsx";
import { notices } from "../../lib/classes.ts";
import { submittedAt } from "../../lib/time.ts";
import { setUnread } from "../../lib/unread.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { TaskFailure, useTask } from "../../task.tsx";

export function NoticesPage() {
  const { state, retry } = useLoad(notices.list);
  return (
    <>
      <title>Thông báo - ThayQuyt</title>
      <LoadView page state={state} retry={retry} what="thông báo">
        {(reply) => <View initial={reply} />}
      </LoadView>
    </>
  );
}

type Reply = Awaited<ReturnType<typeof notices.list>>;

function View({ initial }: { initial: Reply }) {
  const [{ data, meta }, setReply] = useState(initial);
  const { busy, failure, run } = useTask();
  useEffect(() => setUnread(meta.unread), [meta.unread]);
  return (
    <>
      <Band className="pt-10 pb-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="text-4xl sm:text-5xl">Thông báo</h1>
          {meta.unread > 0 && (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => void run(async () => setReply(await notices.read()))}
            >
              Đánh dấu đã đọc hết
            </Button>
          )}
        </div>
        {data.length === 0 && (
          <p className="mt-3 text-lg">
            Chưa có gì. Bài mới, lịch học và điểm của lớp sẽ hiện ở đây.
          </p>
        )}
        <TaskFailure failure={failure} />
      </Band>
      <ul className="mt-4">
        {data.map((n) => (
          <Row key={n.id} notice={n} />
        ))}
      </ul>
    </>
  );
}

function Row({ notice: { id, title, body, link, read, createdAt } }: { notice: Notification }) {
  return (
    <li className="grid gap-x-6 border-b-3 border-ke py-3 md:grid-cols-[7rem_minmax(0,1fr)_11rem]">
      <span className="inline-flex min-h-11 items-center gap-2 max-md:min-h-0">
        <span className="tq-led" data-den={read ? undefined : "vang"} />
        {read ? "Đã đọc" : "Mới"}
      </span>
      <div className="min-w-0">
        <Link
          to={link}
          className="inline-flex min-h-11 items-center wrap-anywhere"
          onClick={() => {
            // Đọc hay chưa không quan trọng bằng việc mở được trang, nên hỏng thì bỏ qua.
            if (!read)
              void notices.read(id).then(
                (r) => setUnread(r.meta.unread),
                () => undefined,
              );
          }}
        >
          {title}
        </Link>
        {body && <p className="wrap-anywhere">{body}</p>}
      </div>
      <time dateTime={createdAt} className="self-center text-muc-nhat md:text-right">
        {submittedAt(createdAt)}
      </time>
    </li>
  );
}
