import {
  canShuffleOptions,
  canShuffleQuestions,
  MAX_DRAFT_QUESTIONS,
  MAX_QUESTIONS,
  type QuestionImages,
  type Quiz,
  type Reveal,
  type SaveQuizBody,
  saveQuizBodySchema,
} from "@thayquyt/contracts";
import { Button, Chips, TextField } from "@thayquyt/ui";
import { aiIdeas } from "../../../lib/ai-ideas.ts";
import { SubjectFields } from "../../../subject-fields.tsx";
import { useCallback, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { classDesk } from "../../../lib/classes.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { LoadView } from "../../../load-view.tsx";
import { NotHere } from "../../../not-here.tsx";
import { ActionLink } from "../../../primary-link.tsx";
import { TaskFailure, useTask } from "../../../task.tsx";
import { ShareLamp, useShareSteps } from "../share.tsx";
import { AiDraft } from "../ai-draft.tsx";
import { CopyNote } from "../copy.tsx";
import { Part, StudentPreview, useEditor } from "../use-editor.tsx";
import { usePanes, Workbench } from "../workbench.tsx";
import { PrintWord } from "./print-word.tsx";
import {
  type DraftQuestion,
  QuestionPreview,
  QuestionsEditor,
  useQuestionImages,
} from "./questions.tsx";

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

const numbers = (list: number[]) =>
  list.length > 5 ? `${list.length} câu` : `câu ${list.join(", ")}`;

/** Đảo đề, và nói rõ chỗ nào phần mềm giữ nguyên để người soạn không bất ngờ. */
export function ShuffleField({
  value,
  questions,
  onChange,
}: {
  value: boolean;
  questions: DraftQuestion[];
  onChange: (value: boolean) => void;
}) {
  const kept = questions.flatMap((q, i) =>
    (q.type === "single" || q.type === "multiple") && !canShuffleOptions(q) ? [i + 1] : [],
  );
  return (
    <div>
      <Chips
        name="shuffle"
        legend="Thứ tự câu và đáp án"
        options={[
          { value: "khong", label: "Theo đúng đề" },
          { value: "dao", label: "Đảo cho từng em" },
        ]}
        value={value ? "dao" : "khong"}
        onChange={(v) => onChange(v === "dao")}
      />
      {value && (
        <p className="mt-2 text-sm text-muc-nhat">
          Bạn chấm và xem bài theo đề gốc. Câu bốn ý và câu trả lời ngắn vẫn nằm ở phần riêng.
          {!canShuffleQuestions(questions) &&
            " Thứ tự câu giữ nguyên, vì đề có câu gọi câu khác theo số."}
          {kept.length > 0 &&
            ` Đáp án của ${numbers(kept)} giữ nguyên, vì có chỗ nhắc tới đáp án A, B, C hoặc “tất cả đều đúng”.`}
        </p>
      )}
    </div>
  );
}

type Section = "cau-hoi" | "cach-lam";
const FIELDS: Record<Section, string[]> = {
  "cau-hoi": ["questions"],
  "cach-lam": ["title", "subject", "grade", "durationMinutes", "reveal", "shuffle"],
};

/** Đưa câu đang sửa ra trước mắt ở cột bên, không làm cuộn trang. */
const showPreview = (id: string) =>
  requestAnimationFrame(() => {
    const row = document.getElementById(`xem-cau-${id}`);
    const box = row?.closest(".tq-soan-ben");
    if (!row || !box) return;
    box.scrollTop += row.getBoundingClientRect().top - box.getBoundingClientRect().top - 64;
  });

function Editor({ initial }: { initial: Quiz }) {
  const panes = usePanes<Section>(FIELDS, "cau-hoi");
  const editor = useEditor<Quiz, SaveQuizBody, typeof saveQuizBodySchema>({
    initial,
    schema: saveQuizBodySchema,
    send: async (content) => {
      const next = await classDesk.saveQuiz(initial.id, content);
      panes.markAi([]);
      return next;
    },
    onInvalid: panes.reveal,
  });
  const { item: quiz, content, errors, edit } = editor;
  const { images, onImage } = useQuestionImages(quiz.images, editor.update);
  const stepsOf = useShareSteps();
  const sharing = useTask();
  const navigate = useNavigate();
  const [count, setCount] = useState("5");
  return (
    <>
      <title>{`${quiz.title} - Soạn trắc nghiệm`}</title>
      {editor.leaveDialog}
      <Workbench
        icon="quiz"
        title={quiz.title}
        back={{ to: "/soan/trac-nghiem", label: "Trắc nghiệm" }}
        lead={
          quiz.usedCount > 0
            ? `Đang nằm trong ${quiz.usedCount} bài giao. Sửa ở đây chỉ đổi đề cho lượt làm mới.`
            : "Giao cho lớp ở trang bài giao, hoặc mở để mọi học sinh tự luyện."
        }
        notices={
          <>
            <CopyNote>Đây là bản sao, sửa ở đây không đổi bộ gốc.</CopyNote>
            <TaskFailure failure={sharing.failure} />
          </>
        }
        actions={
          <>
            <ShareLamp share={quiz.share} />
            {quiz.questions.length > 0 && (
              <ActionLink icon="check" to={`/soan/duyet/trac-nghiem/${quiz.id}`}>
                Duyệt câu hỏi
              </ActionLink>
            )}
            <PrintWord paper={quiz} unsaved={editor.save.unsaved} />
            {quiz.questions.length > 0 &&
              stepsOf(quiz).map(({ action, label }) => (
                <Button
                  key={action}
                  icon={action === "open" ? "check" : "close"}
                  variant="secondary"
                  disabled={sharing.busy || (action === "open" && editor.save.unsaved)}
                  title={editor.save.unsaved ? "Lưu trước rồi mới mở được" : undefined}
                  onClick={() =>
                    void sharing.run(async () => {
                      const { share } = await classDesk.shareQuiz(quiz.id, action);
                      // Trả lại rồi thì bộ của người khác không còn mở được từ đây.
                      if (!quiz.own && share === "private") await navigate("/soan/trac-nghiem");
                      else editor.setItem({ ...quiz, share });
                    })
                  }
                >
                  {label}
                </Button>
              ))}
          </>
        }
        panes={panes}
        errors={errors}
        save={editor.save}
        frame={(body) => <form {...editor.formProps}>{body}</form>}
        ai={
          <AiDraft
            kind="quiz"
            title={content.title}
            about="Câu AI viết được nối vào cuối bộ này."
            makes={["Câu hỏi", "Đáp án", "Lời giải thích"]}
            ideas={aiIdeas(content.subject).quiz}
            placeholder="Chủ đề gì, muốn kiểu câu nào, các em hay nhầm chỗ nào."
            options={{ count, subject: content.subject }}
            onDraft={({ questions }) => {
              const room = MAX_QUESTIONS - content.questions.length;
              const added = questions.slice(0, room);
              const ids = new Set(added.map((q) => q.id));
              edit({ questions: [...content.questions, ...added] });
              panes.markAi(["cau-hoi"]);
              return {
                text: `Đã thêm ${added.length} câu vào cuối bộ. Đọc lại từng câu rồi bấm Lưu bài.`,
                undo: () => {
                  editor.update((now) => ({
                    questions: now.questions.filter((q) => !ids.has(q.id)),
                  }));
                  panes.markAi([]);
                },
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
        }
        preview={
          <StudentPreview title={content.title}>
            <QuestionsPreview questions={content.questions} images={images} />
          </StudentPreview>
        }
        parts={{
          "cau-hoi": {
            label: "Câu hỏi",
            count: content.questions.length,
            optional: true,
            body: (
              <QuestionsEditor
                questions={content.questions}
                subject={content.subject}
                grade={content.grade ? Number(content.grade) : null}
                images={images}
                onImage={onImage}
                errors={errors}
                onChange={(questions) => edit({ questions })}
                onOpen={showPreview}
              />
            ),
          },
          "cach-lam": {
            label: "Cách làm",
            optional: true,
            body: (
              <Part title="Cách làm">
                <TextField
                  name="title"
                  label="Tên bộ câu hỏi"
                  maxLength={120}
                  value={content.title}
                  onChange={(e) => edit({ title: e.target.value })}
                  error={errors.title}
                />
                <SubjectFields
                  subject={content.subject}
                  grade={content.grade}
                  onChange={edit}
                  error={errors.grade}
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
                <ShuffleField
                  value={content.shuffle ?? false}
                  questions={content.questions}
                  onChange={(shuffle) => edit({ shuffle })}
                />
              </Part>
            ),
          },
        }}
      />
    </>
  );
}

/** Đúng thứ học sinh thấy lúc làm bài: không có đáp án đúng và lời giải. */
export function QuestionsPreview({
  questions,
  images,
}: {
  questions: DraftQuestion[];
  images: QuestionImages;
}) {
  if (questions.length === 0) return <p>Chưa có câu nào.</p>;
  return (
    <ol>
      {questions.map((q, i) => (
        <li key={q.id} id={`xem-cau-${q.id}`} className="border-t border-ke pt-4 pb-6">
          <QuestionPreview number={i + 1} question={q} images={images} />
        </li>
      ))}
    </ol>
  );
}
