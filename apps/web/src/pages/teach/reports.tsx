import type { ReportAction, ReportedComment, ReportReason } from "@thayquyt/contracts";
import { Button, useConfirm } from "@thayquyt/ui";
import { useState } from "react";
import { Link } from "react-router";
import { AuthorFace } from "../../comments.tsx";
import { REPORT_REASONS, reportDesk } from "../../lib/community.ts";
import { ago, submittedAt } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { DeskHead } from "../../page-head.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { TaskFailure, useTask } from "../../task.tsx";

export function ReportsPage() {
  const { state, retry } = useLoad(reportDesk.list);
  return (
    <>
      <title>Báo cáo bình luận - ThayQuyt</title>
      <DeskHead
        icon="flag"
        title="Báo cáo bình luận"
        lead="Bình luận học sinh thấy không ổn. Bạn xem rồi gỡ hoặc giữ lại."
      />
      <LoadView state={state} retry={retry} what="các báo cáo">
        {(items) => <Queue initial={items} />}
      </LoadView>
    </>
  );
}

/** Mỗi lý do một lần, kèm số người chọn. */
function reasonsOf({ reports }: ReportedComment) {
  const counts = new Map<ReportReason, number>();
  for (const { reason } of reports) counts.set(reason, (counts.get(reason) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .map(([reason, n]) => REPORT_REASONS[reason] + (n > 1 ? ` (${n} người)` : ""));
}

function Queue({ initial }: { initial: ReportedComment[] }) {
  const [items, setItems] = useState(initial);
  const [now] = useState(() => Date.now());
  const { busy, failure, run } = useTask();
  const [ask, dialog] = useConfirm();
  async function handle(comment: ReportedComment, action: ReportAction) {
    if (action === "remove") {
      const yes = await ask({
        title: "Gỡ bình luận này?",
        text: `Bình luận của ${comment.author.name} sẽ biến mất với mọi người, và việc gỡ được ghi vào nhật ký.`,
        action: "Gỡ bình luận",
      });
      if (!yes) return;
    }
    await run(async () => setItems(await reportDesk.handle(comment.id, action)));
  }
  return (
    <div className="mt-5">
      {dialog}
      <TaskFailure failure={failure} />
      {items.length === 0 ? (
        <p role="status" className="tq-khung px-5 py-4">
          Không có bình luận nào chờ xem.
        </p>
      ) : (
        <ul className="grid gap-4">
          {items.map((comment) => (
            <li key={comment.id} className="tq-khung p-5">
              <div className="flex items-start gap-3">
                <AuthorFace author={comment.author} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-baseline gap-x-2.5">
                    <b className="font-semibold wrap-anywhere">{comment.author.name}</b>
                    <time
                      dateTime={comment.createdAt}
                      title={submittedAt(comment.createdAt)}
                      className="text-sm text-muc-nhat"
                    >
                      {ago(comment.createdAt, now)}
                    </time>
                    <Link to={comment.place.link} className="text-sm wrap-anywhere">
                      {comment.place.title}
                    </Link>
                  </p>
                  <p className="mt-1 text-lg whitespace-pre-line wrap-anywhere">{comment.body}</p>
                </div>
              </div>
              <div className="mt-4 rounded-md bg-nen px-4 py-3">
                <p>
                  <b className="font-semibold">{comment.reports.length} lượt báo cáo.</b>{" "}
                  {reasonsOf(comment).join("; ")}
                </p>
                {comment.reports.some((r) => r.note) && (
                  <ul className="mt-1 list-disc pl-5 text-muc-nhat">
                    {comment.reports.map(
                      ({ note, createdAt }) =>
                        note && (
                          <li key={createdAt} className="wrap-anywhere">
                            {note}
                          </li>
                        ),
                    )}
                  </ul>
                )}
              </div>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button
                  icon="check"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => void handle(comment, "keep")}
                >
                  Giữ lại
                </Button>
                <Button
                  icon="trash"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => void handle(comment, "remove")}
                >
                  Gỡ bình luận
                </Button>
                {comment.userId && (
                  <ActionLink icon="person" to={`/quan-tri/nguoi-dung/${comment.userId}`}>
                    Xem tài khoản
                  </ActionLink>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
