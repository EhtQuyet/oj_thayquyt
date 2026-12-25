import type { QuizSummary } from "@thayquyt/contracts";
import { FirstOne } from "../first-one.tsx";
import { useConfirm } from "@thayquyt/ui";
import { useState } from "react";
import { Link } from "react-router";
import { CreateButton } from "../../../create-button.tsx";
import { ListFrame, useQuickFind } from "../../../list-frame.tsx";
import { DeskHead } from "../../../page-head.tsx";
import { classDesk } from "../../../lib/classes.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { LoadView } from "../../../load-view.tsx";
import { TaskFailure, useTask } from "../../../task.tsx";
import { RowActions, RowButton, RowLink } from "../../../row-actions.tsx";
import { useCopy } from "../copy.tsx";
import { NewForm } from "./parts.tsx";

export function TeachQuizzesPage() {
  const { state, retry } = useLoad(classDesk.quizzes);
  const none = state.status === "ready" && state.data.length === 0;
  const form = (
    <NewForm
      label="Tên bộ câu hỏi"
      placeholder="Vòng lặp for và while"
      action="Tạo và soạn"
      ai
      create={async (title) => `/soan/trac-nghiem/${(await classDesk.createQuiz(title)).id}`}
    />
  );
  return (
    <>
      <title>Trắc nghiệm - ThayQuyt</title>
      <DeskHead
        icon="quiz"
        title="Trắc nghiệm"
        lead="Soạn một bộ câu hỏi, rồi giao cho lớp nào cũng được. Chỉ bạn thấy các bộ này."
        actions={!none && <CreateButton label="Bộ mới">{() => form}</CreateButton>}
      />
      {none ? (
        <FirstOne
          art="slip"
          steps={["Đặt tên bộ câu hỏi", "Soạn câu hỏi và đáp án", "Giao cho một lớp"]}
        >
          {form}
        </FirstOne>
      ) : (
        <LoadView state={state} retry={retry} what="các bộ câu hỏi">
          {(items) => <List initial={items} />}
        </LoadView>
      )}
    </>
  );
}

const COLUMNS =
  "md:grid-cols-[minmax(0,1fr)_9rem_10rem_18rem] xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_18rem]";

function List({ initial }: { initial: QuizSummary[] }) {
  const [items, setItems] = useState(initial);
  const { busy, failure, run } = useTask();
  const { copy, ...copying } = useCopy();
  const [ask, dialog] = useConfirm();
  const { found, box } = useQuickFind(items);
  async function remove({ id, title }: QuizSummary) {
    const yes = await ask({
      title: `Xoá bộ "${title}"?`,
      text: "Các câu hỏi trong bộ này mất hẳn, không lấy lại được.",
      action: "Xoá bộ câu hỏi",
    });
    if (yes) await run(async () => setItems(await classDesk.removeQuiz(id)));
  }
  return (
    <ListFrame title="Các bộ của bạn" count={items.length} tools={box}>
      {dialog}
      <TaskFailure failure={failure ?? copying.failure} />
      {found.length === 0 && <p>Không có bộ câu hỏi nào khớp.</p>}
      <ul className="tq-ds" hidden={found.length === 0}>
        <li aria-hidden="true" className={`tq-dau-bang grid gap-x-6 max-md:hidden ${COLUMNS}`}>
          <span>Bộ câu hỏi</span>
          <span>Số câu</span>
          <span>Đã giao</span>
          <span>Thao tác</span>
        </li>
        {found.map((quiz) => (
          <li key={quiz.id} className={`grid items-center gap-x-6 gap-y-1.5 ${COLUMNS}`}>
            <Link
              to={`/soan/trac-nghiem/${quiz.id}`}
              className="tq-phu-dong justify-self-start wrap-anywhere"
            >
              {quiz.title}
            </Link>
            <span>
              {quiz.questionCount} câu, {quiz.points} điểm
            </span>
            <span className="text-muc-nhat">
              {quiz.usedCount > 0 ? `Trong ${quiz.usedCount} bài giao` : "Chưa giao lần nào"}
            </span>
            <RowActions>
              <RowLink to={`/soan/trac-nghiem/${quiz.id}`} icon="edit" about={quiz.title}>
                Soạn
              </RowLink>
              <RowButton
                icon="copy"
                about={quiz.title}
                disabled={copying.busy}
                onClick={() =>
                  void copy(async () => {
                    const made = await classDesk.copyQuiz(quiz.id);
                    return { to: `/soan/trac-nghiem/${made.id}`, had: 0, has: 0 };
                  })
                }
              >
                Nhân bản
              </RowButton>
              {quiz.usedCount === 0 && (
                <RowButton
                  icon="trash"
                  danger
                  disabled={busy}
                  about={quiz.title}
                  onClick={() => void remove(quiz)}
                >
                  Xoá
                </RowButton>
              )}
            </RowActions>
          </li>
        ))}
      </ul>
    </ListFrame>
  );
}
