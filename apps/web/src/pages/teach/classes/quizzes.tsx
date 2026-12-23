import type { QuizSummary } from "@thayquyt/contracts";
import { Button, useConfirm } from "@thayquyt/ui";
import { useState } from "react";
import { Link } from "react-router";
import { Band } from "../../../band.tsx";
import { classDesk } from "../../../lib/classes.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { LoadView } from "../../../load-view.tsx";
import { TaskFailure, useTask } from "../../../task.tsx";
import { WorkshopNav } from "../workshop-nav.tsx";
import { NewForm } from "./parts.tsx";

export function TeachQuizzesPage() {
  const { state, retry } = useLoad(classDesk.quizzes);
  const [creating, setCreating] = useState(false);
  const none = state.status === "ready" && state.data.length === 0;
  const open = creating || none;
  return (
    <>
      <title>Trắc nghiệm - ThayQuyt</title>
      <Band className="pt-4 pb-10">
        <WorkshopNav />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl sm:text-5xl">Trắc nghiệm</h1>
            <p className="mt-3 max-w-prose text-lg">
              Soạn một bộ câu hỏi, rồi giao cho lớp nào cũng được. Chỉ bạn thấy các bộ này.
            </p>
          </div>
          {!none && (
            <Button
              variant={open ? "secondary" : "primary"}
              aria-expanded={open}
              onClick={() => setCreating(!creating)}
            >
              {open ? "Để sau" : "Bộ mới"}
            </Button>
          )}
        </div>
        {open && (
          <NewForm
            label="Tên bộ câu hỏi"
            placeholder="Vòng lặp for và while"
            action="Tạo và soạn"
            create={async (title) => `/soan/trac-nghiem/${(await classDesk.createQuiz(title)).id}`}
          />
        )}
      </Band>
      <LoadView state={state} retry={retry} what="các bộ câu hỏi">
        {(items) => <List initial={items} />}
      </LoadView>
    </>
  );
}

function List({ initial }: { initial: QuizSummary[] }) {
  const [items, setItems] = useState(initial);
  const { busy, failure, run } = useTask();
  const [ask, dialog] = useConfirm();
  async function remove({ id, title }: QuizSummary) {
    const yes = await ask({
      title: `Xoá bộ "${title}"?`,
      text: "Các câu hỏi trong bộ này mất hẳn, không lấy lại được.",
      action: "Xoá bộ câu hỏi",
    });
    if (yes) await run(async () => setItems(await classDesk.removeQuiz(id)));
  }
  return (
    <div className="pt-6">
      {dialog}
      <TaskFailure failure={failure} />
      <ul>
        {items.map((quiz) => (
          <li
            key={quiz.id}
            className="grid items-center gap-x-6 border-b-3 border-ke py-2 md:grid-cols-[minmax(0,1fr)_11rem_13rem_6rem]"
          >
            <Link
              to={`/soan/trac-nghiem/${quiz.id}`}
              className="inline-flex min-h-11 items-center justify-self-start wrap-anywhere"
            >
              {quiz.title}
            </Link>
            <span>
              {quiz.questionCount} câu, {quiz.points} điểm
            </span>
            <span className="text-muc-nhat">
              {quiz.usedCount > 0 ? `Trong ${quiz.usedCount} bài giao` : "Chưa giao lần nào"}
            </span>
            {quiz.usedCount === 0 && (
              <Button
                variant="danger"
                className="justify-self-start"
                disabled={busy}
                aria-label={`Xoá bộ ${quiz.title}`}
                onClick={() => void remove(quiz)}
              >
                Xoá
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
