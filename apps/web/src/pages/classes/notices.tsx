import type { Notification } from "@thayquyt/contracts";
import { Button, Icon, type IconName } from "@thayquyt/ui";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { notices } from "../../lib/classes.ts";
import { dayOf, hour, submittedAt } from "../../lib/time.ts";
import { setUnread } from "../../lib/unread.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { PageHead } from "../../page-head.tsx";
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
  const [now] = useState(() => Date.now());
  const { busy, failure, run } = useTask();
  useEffect(() => setUnread(meta.unread), [meta.unread]);
  return (
    <>
      <PageHead
        title="Thông báo"
        lead={data.length === 0 && "Chưa có gì. Bài mới, lịch học và điểm của lớp sẽ hiện ở đây."}
        actions={
          meta.unread > 0 && (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => void run(async () => setReply(await notices.read()))}
            >
              Đánh dấu đã đọc hết
            </Button>
          )
        }
      >
        <TaskFailure failure={failure} />
      </PageHead>
      {data.length > 0 && (
        <div className="mt-5 grid gap-6">
          {byDay(data, now).map(({ name, list }) => (
            <section key={name} aria-label={name}>
              <h2 className="text-base">{name}</h2>
              <ul className="tq-ds mt-2">
                {list.map((n) => (
                  <Row key={n.id} notice={n} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

const DAY_MS = 86_400_000;

/** Máy chủ trả mới nhất trước, nên các thông báo cùng ngày luôn đứng liền nhau. */
function byDay(items: Notification[], now: number) {
  const near = new Map([
    [dayOf(new Date(now).toISOString()), "Hôm nay"],
    [dayOf(new Date(now - DAY_MS).toISOString()), "Hôm qua"],
  ]);
  const days: { name: string; list: Notification[] }[] = [];
  for (const item of items) {
    const day = dayOf(item.createdAt);
    const name = near.get(day) ?? day;
    const last = days.at(-1);
    if (last?.name === name) last.list.push(item);
    else days.push({ name, list: [item] });
  }
  return days;
}

/** Loại việc đọc từ đường dẫn của thông báo, để mỗi loại có một hình. */
const KINDS: [prefix: string, icon: IconName][] = [
  ["/bai-giao", "edit"],
  ["/thi", "clock"],
  ["/tin-hoc/du-an", "block"],
  ["/lop", "people"],
  ["/tin-hoc/contest", "trophy"],
];

function Row({ notice: { id, title, body, link, read, createdAt } }: { notice: Notification }) {
  const icon = KINDS.find(([prefix]) => link.startsWith(prefix))?.[1] ?? "bell";
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-1 md:grid-cols-[auto_minmax(0,1fr)_auto_auto]">
      <span className="tq-o-hinh" data-nhat={read || undefined}>
        <Icon name={icon} />
      </span>
      <div className="min-w-0">
        <Link
          to={link}
          className={`tq-phu-dong wrap-anywhere ${read ? "tq-da-doc" : ""}`}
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
        {body && <p className="text-sm text-muc-nhat wrap-anywhere">{body}</p>}
      </div>
      {!read && (
        <span className="tq-nhan justify-self-start max-md:col-start-2" data-mau="cam">
          Mới
        </span>
      )}
      <time
        dateTime={createdAt}
        title={submittedAt(createdAt)}
        className="text-sm text-muc-nhat tabular-nums max-md:col-start-2 md:col-start-4"
      >
        {hour(createdAt)}
      </time>
    </li>
  );
}
