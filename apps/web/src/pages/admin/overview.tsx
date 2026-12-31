import type { JudgeMonitor } from "@thayquyt/contracts";
import { type ReactNode, useCallback } from "react";
import { Link, Navigate } from "react-router";
import { deskTasks } from "../../desk-nav.tsx";
import { Lamp } from "../../lamp.tsx";
import { accounts, judgeRoom, platformReport } from "../../lib/admin.ts";
import { useDesk } from "../../lib/desk.ts";
import { judging } from "../../lib/judging.ts";
import { useSession } from "../../lib/session.ts";
import { submittedAt } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { DeskHead } from "../../page-head.tsx";
import { VerdictLamp } from "../practice/results.tsx";
import { actionName } from "./audit.tsx";
import { DailyCharts } from "./day-bars.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { troubles } from "./judge.tsx";

const ROWS = 6;

/** Trang đầu khu quản trị. Người hỗ trợ chỉ có danh sách tài khoản nên đi thẳng tới đó. */
export function OverviewPage() {
  const session = useSession();
  if (session.status !== "user") return null;
  if (!session.user.roles.includes("admin")) return <Navigate to="nguoi-dung" replace />;
  return (
    <>
      <title>Tổng quan - ThayQuyt</title>
      <DeskHead icon="cards" title="Tổng quan" lead="Việc đang chờ và những gì vừa diễn ra." />
      <div className="mt-5 grid gap-8">
        <Waiting />
        <Block
          title="30 ngày qua"
          more={{ to: "/quan-tri/so-lieu", label: "Xem đủ số liệu", icon: "chart" }}
        >
          <Month />
        </Block>
        <div className="grid items-start gap-8 xl:grid-cols-2">
          <Block
            title="Bài vừa nộp"
            more={{ to: "/tin-hoc/bai-nop", label: "Tất cả bài nộp", icon: "bolt" }}
          >
            <Latest />
          </Block>
          <Block
            title="Vừa thay đổi"
            more={{ to: "/quan-tri/nhat-ky", label: "Cả nhật ký", icon: "clock" }}
          >
            <Changes />
          </Block>
        </div>
      </div>
    </>
  );
}

function Block({
  title,
  more,
  children,
}: {
  title: string;
  more: { to: string; label: string; icon: "chart" | "bolt" | "clock" };
  children: ReactNode;
}) {
  return (
    <section className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4">
        <h2 className="text-xl">{title}</h2>
        <ActionLink icon={more.icon} small to={more.to}>
          {more.label}
        </ActionLink>
      </div>
      {children}
    </section>
  );
}

function Waiting() {
  const { state, retry } = useLoad(judgeRoom.read);
  return (
    <section aria-label="Việc cần xử lý">
      <LoadView state={state} retry={retry} what="tình trạng máy chấm">
        {(monitor) => <Tasks monitor={monitor} />}
      </LoadView>
    </section>
  );
}

function Tasks({ monitor }: { monitor: JudgeMonitor }) {
  const session = useSession();
  const roles = session.status === "user" ? session.user.roles : [];
  const desk = useDesk("/quan-tri");
  const tasks = desk ? deskTasks(roles, desk) : [];
  const judge = troubles(monitor);
  return (
    <>
      {tasks.length + judge.length > 0 ? (
        <ul className="tq-bao">
          {judge.map((text) => (
            <li key={text}>
              {text} <Link to="/quan-tri/may-cham">Mở máy chấm</Link>
            </li>
          ))}
          {tasks.map(({ to, count, waiting }) => (
            <li key={to}>
              <Link to={to}>
                {count} {waiting}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="tq-khung px-5 py-3">Không có việc nào đang chờ.</p>
      )}
      <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-muc-nhat">
        <Lamp den={monitor.online ? "xanh" : "do"}>
          {monitor.online ? "Máy chấm đang chạy" : "Máy chấm đang nghỉ"}
        </Lamp>
        <span>
          {monitor.submissions.queued + monitor.submissions.running} bài trong hàng,{" "}
          {monitor.lastHour.judged} bài chấm xong trong giờ qua
        </span>
      </p>
    </>
  );
}

const month = () => platformReport(30);
function Month() {
  const { state, retry } = useLoad(month);
  return (
    <LoadView state={state} retry={retry} what="số liệu">
      {({ daily }) => <DailyCharts daily={daily} />}
    </LoadView>
  );
}

function Latest() {
  const { state, retry } = useLoad(useCallback(() => judging.list(new URLSearchParams()), []));
  return (
    <LoadView state={state} retry={retry} what="bài nộp">
      {({ data }) =>
        data.length === 0 ? (
          <p>Chưa có ai nộp bài.</p>
        ) : (
          <ul className="tq-ds">
            {data.slice(0, ROWS).map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1"
              >
                <div className="min-w-0 flex-1 basis-40">
                  <Link to={`/tin-hoc/bai-nop/${s.id}`} className="tq-phu-dong wrap-anywhere">
                    {s.student.name}
                  </Link>
                  <p className="text-sm text-muc-nhat wrap-anywhere">
                    {s.problem.title}, {submittedAt(s.submittedAt)}
                  </p>
                </div>
                <VerdictLamp verdict={s.verdict} score={s.score} pending="Đang chờ" />
              </li>
            ))}
          </ul>
        )
      }
    </LoadView>
  );
}

function Changes() {
  const { state, retry } = useLoad(useCallback(() => accounts.audit(new URLSearchParams()), []));
  return (
    <LoadView state={state} retry={retry} what="nhật ký">
      {({ data }) =>
        data.length === 0 ? (
          <p>Chưa có thay đổi nào.</p>
        ) : (
          <ul className="tq-ds">
            {data.slice(0, ROWS).map((entry) => (
              <li key={entry.id}>
                <p className="wrap-anywhere">
                  {actionName(entry.action)}
                  {entry.resourceName && `: ${entry.resourceName}`}
                </p>
                <p className="text-sm text-muc-nhat wrap-anywhere">
                  {entry.actor?.displayName ?? "Máy chủ"}, {submittedAt(entry.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        )
      }
    </LoadView>
  );
}
