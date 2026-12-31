import type { Notification } from "@thayquyt/contracts";
import { ActionIcon, type IconName, MenuIcon } from "@thayquyt/ui";
import { useId, useState } from "react";
import { Link } from "react-router";
import { notices } from "./lib/classes.ts";
import { setInbox, useInbox } from "./lib/inbox.ts";
import { ago, submittedAt } from "./lib/time.ts";
import { usePopover } from "./lib/use-popover.ts";
import { TaskFailure, useTask } from "./task.tsx";

/** Chuông trên đầu trang: bấm vào thì danh sách thông báo thả xuống ngay tại chỗ. */
export function NoticeBell({ userId }: { userId: string }) {
  const inbox = useInbox(userId);
  const { open, setOpen, box, button } = usePopover();
  const [now, setNow] = useState(0);
  const { busy, failure, run } = useTask();
  const id = useId();
  const unread = inbox?.meta.unread ?? 0;

  function toggle() {
    setOpen(!open);
    if (open) return;
    setNow(Date.now());
    void run(async () => setInbox(await notices.list()));
  }
  function follow(notice: Notification) {
    setOpen(false);
    // Đọc hay chưa không quan trọng bằng việc mở được trang, nên hỏng thì bỏ qua.
    if (!notice.read) notices.read(notice.id).then(setInbox, () => undefined);
  }

  return (
    <div ref={box} className="sm:relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={unread > 0 ? `Thông báo, ${unread} chưa đọc` : "Thông báo"}
        className="tq-chuong"
        onClick={toggle}
      >
        <MenuIcon name="bell" />
        {unread > 0 && <span aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}
      </button>
      {open && (
        <section id={id} aria-label="Danh sách thông báo" className="tq-khung tq-hop-thu">
          <div>
            <h2>Thông báo</h2>
            {unread > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void run(async () => setInbox(await notices.read()))}
              >
                Đánh dấu đã đọc hết
              </button>
            )}
          </div>
          <TaskFailure failure={failure} />
          {inbox?.data.length ? (
            <ul>
              {inbox.data.map((notice) => (
                <Row key={notice.id} notice={notice} now={now} onOpen={() => follow(notice)} />
              ))}
            </ul>
          ) : (
            !failure && (
              <p>
                {inbox
                  ? "Chưa có gì. Bài mới, lịch học và điểm của lớp sẽ hiện ở đây."
                  : "Đang lấy thông báo..."}
              </p>
            )
          )}
        </section>
      )}
    </div>
  );
}

/** Loại việc đọc từ đường dẫn của thông báo, để mỗi loại có một hình. */
const KINDS: [prefix: string, icon: IconName][] = [
  ["/bai-giao", "grade"],
  ["/thi", "paper"],
  ["/tin-hoc/du-an", "block"],
  ["/lop", "people"],
  ["/tin-hoc/contest", "target"],
  // Thông báo gửi trước khi tách môn vẫn giữ đường dẫn cũ.
  ["/contest", "target"],
];

function Row({
  notice: { title, body, link, read, createdAt },
  now,
  onOpen,
}: {
  notice: Notification;
  now: number;
  onOpen: () => void;
}) {
  const icon = KINDS.find(([prefix]) => link.startsWith(prefix))?.[1] ?? "bell";
  return (
    <li>
      <Link to={link} data-moi={!read || undefined} onClick={onOpen}>
        <span className="tq-o-hinh" data-nhat={read || undefined}>
          <ActionIcon name={icon} size={24} />
        </span>
        <span>
          <strong>{title}</strong>
          {body && <span>{body}</span>}
          <time dateTime={createdAt} title={submittedAt(createdAt)}>
            {ago(createdAt, now)}
          </time>
        </span>
        {!read && <span className="sr-only">Chưa đọc</span>}
      </Link>
    </li>
  );
}
