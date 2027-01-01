import type { QuizSummary } from "@thayquyt/contracts";
import { num } from "../../../lib/class-labels.ts";
import { FirstOne } from "../first-one.tsx";
import { useConfirm } from "@thayquyt/ui";
import { useTeachingSubject } from "../../../lib/here.ts";
import { subjectLine, subjectName } from "../../../lib/subjects.ts";
import { ShareLamp, usePublisher, useShareSteps } from "../share.tsx";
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
      withSubject
      create={async (title, subject) =>
        `/soan/trac-nghiem/${(await classDesk.createQuiz({ title, subject })).id}`
      }
    />
  );
  return (
    <>
      <title>Trắc nghiệm - ThayQuyt</title>
      <DeskHead
        icon="quiz"
        title="Trắc nghiệm"
        lead="Soạn một bộ câu hỏi, rồi giao cho lớp nào cũng được. Mở cho học sinh thì bộ đó vào mục Luyện tập của môn."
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
  "xl:grid-cols-[minmax(0,1fr)_7rem_8rem_21rem] 2xl:grid-cols-[minmax(0,1fr)_8rem_9rem_9rem_28rem]";

function List({ initial }: { initial: QuizSummary[] }) {
  const [items, setItems] = useState(initial);
  const { busy, failure, run } = useTask();
  const { copy, ...copying } = useCopy();
  const [ask, dialog] = useConfirm();
  const subject = useTeachingSubject();
  const ofSubject = subject ? items.filter((q) => q.subject === subject) : items;
  const { found, box } = useQuickFind(ofSubject);
  const stepsOf = useShareSteps();
  const publisher = usePublisher();
  async function remove({ id, title }: QuizSummary) {
    const yes = await ask({
      title: `Xoá bộ "${title}"?`,
      text: "Các câu hỏi trong bộ này mất hẳn, không lấy lại được.",
      action: "Xoá bộ câu hỏi",
    });
    if (yes) await run(async () => setItems(await classDesk.removeQuiz(id)));
  }
  return (
    <ListFrame title="Các bộ câu hỏi" count={ofSubject.length} tools={box}>
      {dialog}
      <TaskFailure failure={failure ?? copying.failure} />
      {found.length === 0 && (
        <p>
          {subject && ofSubject.length === 0
            ? `Chưa có bộ câu hỏi ${subjectName(subject)} nào.`
            : "Không có bộ câu hỏi nào khớp."}
        </p>
      )}
      <ul className="tq-ds" hidden={found.length === 0}>
        <li aria-hidden="true" className={`tq-dau-bang grid gap-x-6 max-xl:hidden ${COLUMNS}`}>
          <span>Bộ câu hỏi</span>
          <span>Số câu</span>
          <span className="max-2xl:hidden">Đã giao</span>
          <span>Tự luyện</span>
          <span>Thao tác</span>
        </li>
        {found.map((quiz) => (
          <li key={quiz.id} className={`grid items-center gap-x-6 gap-y-1.5 ${COLUMNS}`}>
            <div className="min-w-0">
              <Link
                to={`/soan/trac-nghiem/${quiz.id}`}
                className="tq-phu-dong justify-self-start wrap-anywhere"
              >
                {quiz.title}
              </Link>
              <p className="text-sm text-muc-nhat">
                {subjectLine(quiz)}
                {!quiz.own && `. ${quiz.author} gửi duyệt`}
              </p>
            </div>
            <span>
              {quiz.questionCount} câu, {num(quiz.points)} điểm
            </span>
            <span className="text-muc-nhat xl:max-2xl:hidden">
              {quiz.usedCount > 0 ? `Trong ${quiz.usedCount} bài giao` : "Chưa giao lần nào"}
            </span>
            <ShareLamp share={quiz.share} />
            <RowActions>
              {quiz.questionCount > 0 && publisher && quiz.share === "review" && (
                <RowLink
                  main
                  to={`/soan/duyet/trac-nghiem/${quiz.id}`}
                  icon="check"
                  about={quiz.title}
                >
                  Duyệt câu hỏi
                </RowLink>
              )}
              {quiz.questionCount > 0 &&
                stepsOf(quiz)
                  // Bộ người khác gửi duyệt thì đọc câu rồi mở ngay ở màn duyệt.
                  .filter(
                    ({ action }) => action === "close" || !publisher || quiz.share !== "review",
                  )
                  .map(({ action, label }) => (
                    <RowButton
                      key={action}
                      icon={action === "open" ? "check" : "close"}
                      about={quiz.title}
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          const { share } = await classDesk.shareQuiz(quiz.id, action);
                          // Trả lại rồi thì bộ của người khác không còn trong danh sách này.
                          setItems((now) =>
                            now
                              .map((q) => (q.id === quiz.id ? { ...q, share } : q))
                              .filter((q) => q.own || q.share !== "private"),
                          );
                        })
                      }
                    >
                      {label}
                    </RowButton>
                  ))}
              <RowLink to={`/soan/trac-nghiem/${quiz.id}`} icon="edit" about={quiz.title}>
                Soạn
              </RowLink>
              {quiz.own && (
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
              )}
              {quiz.own && quiz.usedCount === 0 && (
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
