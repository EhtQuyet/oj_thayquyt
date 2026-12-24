import {
  MAX_DRAFT_QUESTIONS,
  MAX_QUESTIONS,
  type Quiz,
  type Reveal,
  type SaveQuizBody,
  saveQuizBodySchema,
} from "@thayquyt/contracts";
import { Chips, TextField } from "@thayquyt/ui";
import { useCallback, useState } from "react";
import { Link, useParams } from "react-router";
import { DeskHead } from "../../../page-head.tsx";
import { classDesk } from "../../../lib/classes.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { LoadView } from "../../../load-view.tsx";
import { NotHere } from "../../../not-here.tsx";
import { AnswerInput, QuestionHead } from "../../attempt/question.tsx";
import { AiDraft } from "../ai-draft.tsx";
import { Part, StudentPreview, useEditor } from "../use-editor.tsx";
import { type DraftQuestion, QuestionsEditor } from "./questions.tsx";

export function TeachQuizPage() {
  const { id = "" } = useParams();
  const load = useCallback(() => classDesk.quiz(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="bộ câu hỏi">
      {(quiz) =>
        quiz ? (
          <Editor key={quiz.id} initial={quiz} />
        ) : (
          <NotHere title="Không có bộ câu hỏi này">
            Có thể đây là bộ của giáo viên khác.{" "}
            <Link to="/soan/trac-nghiem">Về các bộ của bạn</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

const REVEALS = (closed: string): { value: Reveal; label: string }[] => [
  { value: "submit", label: "Ngay khi nộp" },
  { value: "closed", label: closed },
  { value: "never", label: "Không hiện" },
];

export function RevealField({
  value,
  closed,
  onChange,
}: {
  value: Reveal;
  /** Tên của lựa chọn "sau khi đóng": hạn nộp hay giờ đóng kỳ thi. */
  closed: string;
  onChange: (value: Reveal) => void;
}) {
  return (
    <Chips
      name="reveal"
      legend="Học sinh xem điểm và đáp án"
      options={REVEALS(closed)}
      value={value}
      onChange={(v) => onChange(v as Reveal)}
    />
  );
}

function Editor({ initial }: { initial: Quiz }) {
  const editor = useEditor<Quiz, SaveQuizBody, typeof saveQuizBodySchema>({
    initial,
    schema: saveQuizBodySchema,
    send: (content) => classDesk.saveQuiz(initial.id, content),
  });
  const { item: quiz, content, errors, edit } = editor;
  const [count, setCount] = useState("5");
  return (
    <>
      <title>{`${quiz.title} - Soạn trắc nghiệm`}</title>
      {editor.leaveDialog}
      <DeskHead
        icon="quiz"
        title={quiz.title}
        back={{ to: "/soan/trac-nghiem", label: "Trắc nghiệm" }}
        lead={
          quiz.usedCount > 0
            ? `Đang nằm trong ${quiz.usedCount} bài giao. Sửa ở đây chỉ đổi đề cho lượt làm mới.`
            : "Soạn xong thì vào lớp, tạo bài giao và thêm bộ này vào."
        }
      />
      <AiDraft
        kind="quiz"
        title={content.title}
        about="AI viết câu hỏi, đáp án và phần giải thích, nối vào cuối bộ này."
        placeholder="Vòng lặp for trong C++: đếm số lần lặp, tìm lỗi chạy thừa một vòng. Có vài câu đọc code."
        options={{ count }}
        onDraft={({ questions }) => {
          const room = MAX_QUESTIONS - content.questions.length;
          const added = questions.slice(0, room);
          const ids = new Set(added.map((q) => q.id));
          edit({ questions: [...content.questions, ...added] });
          return {
            text: `Đã thêm ${added.length} câu vào cuối bộ. Đọc lại từng câu rồi bấm Lưu bài.`,
            undo: () =>
              editor.update((now) => ({ questions: now.questions.filter((q) => !ids.has(q.id)) })),
          };
        }}
      >
        <Chips
          name="ai-count"
          legend="Số câu"
          options={["5", "10", "15", String(MAX_DRAFT_QUESTIONS)].map((v) => ({
            value: v,
            label: `${v} câu`,
          }))}
          value={count}
          onChange={setCount}
        />
      </AiDraft>
      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <form {...editor.formProps} className="min-w-0">
          {editor.saveBar}
          <div className="grid gap-10 pt-6">
            <Part title="Cách làm">
              <TextField
                name="title"
                label="Tên bộ câu hỏi"
                maxLength={120}
                value={content.title}
                onChange={(e) => edit({ title: e.target.value })}
                error={errors.title}
              />
              <TextField
                name="durationMinutes"
                label="Thời gian làm (phút)"
                hint="Bỏ trống thì không giới hạn."
                inputMode="numeric"
                value={content.durationMinutes === null ? "" : String(content.durationMinutes)}
                onChange={(e) => edit({ durationMinutes: e.target.value.trim() || null })}
                error={errors.durationMinutes}
              />
              <RevealField
                value={content.reveal}
                closed="Sau hạn nộp"
                onChange={(reveal) => edit({ reveal })}
              />
            </Part>
            <QuestionsEditor
              questions={content.questions}
              errors={errors}
              onChange={(questions) => edit({ questions })}
            />
          </div>
        </form>
        <StudentPreview title={content.title}>
          <QuestionsPreview questions={content.questions} />
        </StudentPreview>
      </div>
    </>
  );
}

/** Đúng thứ học sinh thấy lúc làm bài: không có đáp án đúng và lời giải. */
export function QuestionsPreview({ questions }: { questions: DraftQuestion[] }) {
  if (questions.length === 0) return <p>Chưa có câu nào.</p>;
  return (
    <ol>
      {questions.map((q, i) => (
        <li key={q.id} className="border-t border-ke pt-4 pb-6">
          <QuestionHead number={i + 1} question={{ ...q, prompt: q.prompt || "Chưa có câu hỏi" }} />
          <AnswerInput
            disabled
            question={{
              ...q,
              id: `xem-${q.id}`,
              points: Number(q.points) || 0,
              options: q.options.map((o) => ({ id: o.id, text: o.text || "Chưa có đáp án" })),
            }}
            value={[]}
            onChange={() => undefined}
          />
        </li>
      ))}
    </ol>
  );
}
