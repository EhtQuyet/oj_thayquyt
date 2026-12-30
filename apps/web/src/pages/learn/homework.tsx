import type { Subject } from "@thayquyt/contracts";
import { useState } from "react";
import { classes } from "../../lib/classes.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { Panel } from "../../panel.tsx";
import { AssignmentList, isTodo } from "../classes/parts.tsx";

const SHOWN = 5;

/** Bài các lớp đang giao, hạn gần đứng trước. Không có thì không chiếm chỗ. */
export function Homework({ subject, className }: { subject?: Subject; className?: string }) {
  const { state, retry } = useLoad(classes.assignments);
  const [now] = useState(() => Date.now());
  const todo =
    state.status === "ready"
      ? state.data.filter((a) => isTodo(a) && (!subject || a.classroom.subject === subject))
      : [];
  if (state.status === "loading" || (state.status === "ready" && todo.length === 0)) return null;
  return (
    <div className={`grid min-w-0 ${className ?? ""}`}>
      <Panel title="Bài cần nộp" more={{ to: "/lop", label: "Theo lớp" }}>
        <LoadView state={state} retry={retry} what="bài cần nộp">
          {() => (
            <>
              <AssignmentList showClass items={todo.slice(0, SHOWN)} now={now} />
              {todo.length > SHOWN && (
                <p className="border-t border-ke text-sm text-muc-nhat">
                  Còn {todo.length - SHOWN} bài nữa ở các lớp của em.
                </p>
              )}
            </>
          )}
        </LoadView>
      </Panel>
    </div>
  );
}
