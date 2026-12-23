import type { JudgeMonitor, MonitoredSubmission, QueueCounts } from "@thayquyt/contracts";
import { Button } from "@thayquyt/ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Link, Outlet } from "react-router";
import { Band } from "../../band.tsx";
import { judgeRoom } from "../../lib/admin.ts";
import { LANGUAGE_CODES } from "../../lib/problems.ts";
import { useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { TaskFailure, useTask } from "../../task.tsx";
import { submittedAt } from "../submissions/time.ts";
import { WorkshopNav } from "../teach/workshop-nav.tsx";

const REFRESH_MS = 10_000;
/** Bình thường một bài chấm xong trong vài giây; quá mức này là có chuyện. */
const LONG_WAIT_SECONDS = 60;

/** Lối vào khu quản trị. Quyền thật do API kiểm tra. */
export function AdminShell() {
  const session = useSession();
  if (session.status !== "user") return null;
  if (session.user.roles.includes("admin")) return <Outlet />;
  return (
    <Band className="py-10">
      <h1 className="text-4xl">Khu này dành cho quản trị viên</h1>
      <p className="mt-3">
        Tài khoản của bạn chưa có quyền xem. <Link to="/">Về trang chủ</Link>
      </p>
    </Band>
  );
}

export function JudgeRoomPage() {
  const { state, retry } = useLoad(judgeRoom.read);
  return (
    <>
      <title>Máy chấm - ThayQuyt</title>
      <LoadView page state={state} retry={retry} what="tình trạng máy chấm">
        {(initial) => <Room initial={initial} />}
      </LoadView>
    </>
  );
}

function waitText(seconds: number): string {
  if (seconds < 60) return `${Math.max(0, Math.round(seconds))} giây`;
  const minutes = Math.floor(seconds / 60);
  return minutes < 60 ? `${minutes} phút` : `${Math.floor(minutes / 60)} giờ ${minutes % 60} phút`;
}

const secondsBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 1000;

/** Những chuyện cần người xử lý, viết thành câu nói rõ hậu quả và việc nên làm. */
function troubles({ online, queues, submissions, brokenTotal, checkedAt }: JudgeMonitor) {
  const found: string[] = [];
  if (!queues) {
    found.push(
      "Không hỏi được hàng đợi Redis. Bài nộp vẫn được nhận và nằm trong database, nhưng chưa ai chấm.",
    );
  }
  if (!online) {
    found.push(
      "Máy chấm đang nghỉ. Bài nộp vẫn được giữ và tự chấm khi máy mở lại. Kiểm tra worker và máy chấm.",
    );
  }
  const { oldestAt } = submissions;
  const wait = oldestAt ? secondsBetween(oldestAt, checkedAt) : 0;
  if (online && wait > LONG_WAIT_SECONDS) {
    found.push(`Có bài đã chờ ${waitText(wait)}. Hàng đang dài hơn sức máy, hoặc có bài bị kẹt.`);
  }
  if (brokenTotal > 0) {
    found.push(`${brokenTotal} bài bị máy chấm báo hỏng. Sửa máy xong thì chấm lại ở bên dưới.`);
  }
  return found;
}

function Room({ initial }: { initial: JudgeMonitor }) {
  const [monitor, setMonitor] = useState(initial);
  const [lost, setLost] = useState(false);
  const { busy, failure, run } = useTask();
  /** Đang bấm chấm lại thì bỏ kết quả của lần tự hỏi, vì nó có thể cũ hơn. */
  const acting = useRef(false);

  useEffect(() => {
    let left = false;
    const timer = setInterval(() => {
      if (document.hidden || acting.current) return;
      judgeRoom.read().then(
        (next) => {
          if (left || acting.current) return;
          setMonitor(next);
          setLost(false);
        },
        () => {
          if (!left) setLost(true);
        },
      );
    }, REFRESH_MS);
    return () => {
      left = true;
      clearInterval(timer);
    };
  }, []);

  async function rejudge(id: string) {
    acting.current = true;
    await run(async () => setMonitor(await judgeRoom.rejudge(id)));
    acting.current = false;
  }

  const { checkedAt, online, queues, submissions, lastHour, pending, broken, brokenTotal } =
    monitor;
  const list = troubles(monitor);
  return (
    <>
      <Band className="pt-4 pb-10">
        <WorkshopNav />
        <h1 className="text-4xl sm:text-5xl">Máy chấm</h1>
        <p className="mt-4 flex items-center gap-3 text-lg">
          <span className="tq-led" data-den={online ? "xanh" : "do"} />
          {online ? "Đang chạy" : "Đang nghỉ"}
        </p>
        {list.length > 0 ? (
          <ul className="mt-3 grid max-w-prose list-disc gap-1 pl-6">
            {list.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-3">Không có gì phải xử lý.</p>
        )}
        <dl className="tq-khung tq-o-nho mt-6">
          <Figure name="Đang chờ">{submissions.queued} bài</Figure>
          <Figure name="Đang chấm">{submissions.running} bài</Figure>
          <Figure name="Chờ lâu nhất">
            {submissions.oldestAt
              ? waitText(secondsBetween(submissions.oldestAt, checkedAt))
              : "Không có"}
          </Figure>
          <Figure name="Chấm xong trong giờ qua">{lastHour.judged} bài</Figure>
          <Figure name="Thường mất">
            {lastHour.typicalSeconds === null
              ? "Chưa có số liệu"
              : lastHour.typicalSeconds < 60
                ? `${lastHour.typicalSeconds.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} giây`
                : waitText(lastHour.typicalSeconds)}
          </Figure>
        </dl>
        <p role="status" className="mt-4 text-sm text-muc-nhat">
          {lost
            ? `Mất liên lạc với máy chủ. Số liệu lúc ${submittedAt(checkedAt)}.`
            : `Số liệu lúc ${submittedAt(checkedAt)}, tự cập nhật mỗi 10 giây.`}
        </p>
      </Band>
      <div className="mt-10 grid gap-12">
        <section>
          <h2 className="mb-3 text-2xl">Hàng đợi</h2>
          {queues ? <Queues queues={queues} /> : <p>Chưa đọc được vì không kết nối được Redis.</p>}
        </section>
        {broken.length > 0 && (
          <section>
            <h2 className="mb-3 text-2xl">Máy báo hỏng</h2>
            {brokenTotal > broken.length && (
              <p className="mb-3 text-muc-nhat">
                Hiện {broken.length} bài mới nhất trên {brokenTotal} bài.
              </p>
            )}
            <TaskFailure failure={failure} />
            <SubmissionRows items={broken}>
              {(item) => (
                <Button
                  variant="secondary"
                  disabled={busy}
                  aria-label={`Chấm lại ${item.problem.title}, nộp lúc ${submittedAt(item.submittedAt)}`}
                  onClick={() => void rejudge(item.id)}
                >
                  Chấm lại
                </Button>
              )}
            </SubmissionRows>
          </section>
        )}
        <section>
          <h2 className="mb-3 text-2xl">Bài đang chờ</h2>
          {pending.length === 0 ? (
            <p>Không có bài nào đang chờ.</p>
          ) : (
            <SubmissionRows items={pending}>
              {(item) => (
                <span>
                  {item.status === "RUNNING" ? "Đang chấm" : "Đang chờ"}{" "}
                  {waitText(secondsBetween(item.queuedAt, checkedAt))}
                </span>
              )}
            </SubmissionRows>
          )}
        </section>
      </div>
    </>
  );
}

function Figure({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Queues({ queues }: { queues: { submissions: QueueCounts; runs: QueueCounts } }) {
  const rows = [
    { name: "Bài nộp", ...queues.submissions },
    { name: "Chạy thử", ...queues.runs },
  ];
  return (
    <table className="w-full max-w-3xl border-t-4 border-muc text-right tabular-nums">
      <thead className="text-muc-nhat">
        <tr className="border-b-3 border-ke">
          <th scope="col" className="py-2 text-left font-normal">
            Loại
          </th>
          <th scope="col" className="py-2 pl-3 font-normal">
            Đang chờ
          </th>
          <th scope="col" className="py-2 pl-3 font-normal">
            Đang chạy
          </th>
          <th scope="col" className="py-2 pl-3 font-normal">
            Đợi thử lại
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ name, waiting, active, delayed }) => (
          <tr key={name} className="border-b-3 border-ke">
            <th scope="row" className="py-2 text-left font-normal">
              {name}
            </th>
            <td>{waiting}</td>
            <td>{active}</td>
            <td>{delayed}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SubmissionRows({
  items,
  children,
}: {
  items: MonitoredSubmission[];
  children: (item: MonitoredSubmission) => ReactNode;
}) {
  return (
    <ul className="border-t-4 border-muc">
      {items.map((item) => (
        <li
          key={item.id}
          className="grid items-center gap-x-6 gap-y-1 border-b-3 border-ke py-3 md:grid-cols-[minmax(0,1fr)_7rem_11rem_12rem]"
        >
          <Link to={`/luyen-tap/${item.problem.slug}`} className="justify-self-start wrap-anywhere">
            {item.problem.title}
          </Link>
          <span className="text-muc-nhat">{LANGUAGE_CODES[item.languageCode]}</span>
          <time dateTime={item.submittedAt} className="text-muc-nhat">
            {submittedAt(item.submittedAt)}
          </time>
          <div className="md:justify-self-end">{children(item)}</div>
        </li>
      ))}
    </ul>
  );
}
