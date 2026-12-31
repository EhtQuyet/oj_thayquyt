import {
  type ExamAction,
  examGaps,
  type ExamRow,
  type SaveExamBody,
  saveExamBodySchema,
  type TeacherExam,
} from "@thayquyt/contracts";
import { Button, TextAreaField, TextField, useConfirm } from "@thayquyt/ui";
import { useCallback, useState } from "react";
import { Link, useParams } from "react-router";
import { ListFrame } from "../../../list-frame.tsx";
import { DeskHead } from "../../../page-head.tsx";
import { Lamp } from "../../../lamp.tsx";
import { num } from "../../../lib/class-labels.ts";
import { classDesk } from "../../../lib/classes.ts";
import { downloadSheet } from "../../../lib/sheet.ts";
import { moment, period, submittedAt } from "../../../lib/time.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { LoadView } from "../../../load-view.tsx";
import { NotHere } from "../../../not-here.tsx";
import { RowActions, RowLink } from "../../../row-actions.tsx";
import { TaskFailure, useTask } from "../../../task.tsx";
import { CopyNote } from "../copy.tsx";
import { Part, useEditor } from "../use-editor.tsx";
import { MomentField, useSection } from "./parts.tsx";
import { ProblemPicks } from "./problem-picks.tsx";
import { PrintWord } from "./print-word.tsx";
import { QuestionReportPane } from "./question-report.tsx";
import { QuestionsEditor, useQuestionImages } from "./questions.tsx";
import { QuestionsPreview, RevealField, ShuffleField } from "./quiz.tsx";
import { Similarity } from "./similarity.tsx";

export function TeachExamPage() {
  const { id = "" } = useParams();
  const load = useCallback(() => classDesk.exam(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="kỳ thi">
      {(exam) =>
        exam ? (
          <View key={exam.id} initial={exam} />
        ) : (
          <NotHere title="Không có kỳ thi này">
            Có thể đây là kỳ thi của giáo viên khác. <Link to="/soan/lop">Về danh sách lớp</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

const SECTIONS = {
  "theo-doi": "Theo dõi",
  "cau-sai": "Câu hay sai",
  "so-code": "So code",
  "noi-dung": "Đề thi",
};
type Draft = Omit<SaveExamBody, "problems"> & {
  problems: (SaveExamBody["problems"][number] & { title?: string })[];
};

function View({ initial }: { initial: TeacherExam }) {
  const editor = useEditor<TeacherExam, Draft, typeof saveExamBodySchema>({
    initial,
    schema: saveExamBodySchema,
    send: (content) => classDesk.saveExam(initial.id, content),
  });
  const { item: exam, setItem } = editor;
  const live = exam.status === "published";
  const { here, tabs } = useSection(SECTIONS, live ? "theo-doi" : "noi-dung", {
    hidden: [
      ...(live && exam.questions.length > 0 ? [] : (["cau-sai"] as const)),
      ...(exam.problems.length > 0 ? [] : (["so-code"] as const)),
    ],
  });
  return (
    <>
      <title>{`${exam.title} - ThayQuyt`}</title>
      {editor.leaveDialog}
      <DeskHead
        title={exam.title}
        back={{ to: `/soan/lop/${exam.classroom.id}?muc=ky-thi`, label: exam.classroom.name }}
        lead={
          <>
            {exam.startsAt && exam.endsAt
              ? `${period(exam.startsAt, exam.endsAt)}. `
              : "Chưa đặt giờ. "}
            Mỗi em làm {exam.durationMinutes} phút, {num(exam.points)} điểm.
            {exam.shuffle && " Câu hỏi đảo cho từng em."}
          </>
        }
        tabs={tabs}
        actions={
          exam.questions.length > 0 && (
            <PrintWord
              paper={{ ...exam, subject: exam.classroom.subject, grade: exam.classroom.grade }}
              unsaved={editor.unsaved}
            />
          )
        }
      >
        <Publish exam={exam} unsaved={editor.unsaved} onChange={setItem} />
      </DeskHead>
      {!live && (
        <CopyNote>
          Đây là bản sao, học sinh chưa thấy. Đặt giờ mở, giờ đóng rồi mở cho lớp.
        </CopyNote>
      )}
      {here === "theo-doi" ? (
        <Rows exam={exam} onChange={setItem} />
      ) : here === "cau-sai" ? (
        <QuestionReportPane kind="exams" id={exam.id} title={exam.title} />
      ) : here === "so-code" ? (
        <Similarity kind="exams" id={exam.id} />
      ) : live ? (
        <div className="max-w-4xl pt-8">
          <p className="mb-6">Kỳ thi đã mở cho lớp nên đề không sửa được nữa.</p>
          {exam.problems.length > 0 && (
            <>
              <h2 className="mb-3 text-xl">Bài code</h2>
              <ul className="mb-8 tq-ds">
                {exam.problems.map((p) => (
                  <li key={p.id} className="flex justify-between gap-6 wrap-anywhere">
                    {p.title} <span className="shrink-0">{p.points} điểm</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {exam.questions.length > 0 && (
            <>
              <h2 className="mb-3 text-xl">Câu hỏi</h2>
              <div className="tq-khung px-5 pb-2">
                <QuestionsPreview questions={exam.questions} images={exam.images} />
              </div>
            </>
          )}
        </div>
      ) : (
        <Editor editor={editor} />
      )}
    </>
  );
}

function Publish({
  exam,
  unsaved,
  onChange,
}: {
  exam: TeacherExam;
  unsaved: boolean;
  onChange: (exam: TeacherExam) => void;
}) {
  const { busy, failure, run } = useTask();
  const [ask, dialog] = useConfirm();
  const [now] = useState(() => Date.now());
  const live = exam.status === "published";
  const gaps = examGaps(exam, now);
  const entered = exam.rows.some((r) => r.attemptId !== null);
  const move = (action: ExamAction) =>
    run(async () => onChange(await classDesk.moveExam(exam.id, action)));

  async function publish() {
    const yes = await ask({
      title: `Mở "${exam.title}" cho lớp?`,
      text: "Cả lớp nhận thông báo. Từ lúc đó đề không sửa được, và chỉ rút về được khi chưa em nào vào thi.",
      action: "Mở cho lớp",
    });
    if (yes) await move("publish");
  }
  return (
    <div className="mt-3 border-t border-ke pt-3">
      {dialog}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Lamp den={live ? "xanh" : undefined}>
          {live ? "Đã mở cho lớp" : "Đang soạn, học sinh chưa thấy"}
        </Lamp>
        {!live && (
          <Button disabled={busy || unsaved || gaps.length > 0} onClick={() => void publish()}>
            Mở cho lớp
          </Button>
        )}
        {live && !entered && (
          <Button
            icon="edit"
            variant="secondary"
            disabled={busy}
            onClick={() => void move("withdraw")}
          >
            Rút về để sửa
          </Button>
        )}
        {!live && (unsaved || gaps.length > 0) && (
          <p className="min-w-0 flex-1 basis-60">
            {unsaved ? "Lưu bài trước rồi mới mở được." : gaps.join(" ")}
          </p>
        )}
      </div>
      <TaskFailure failure={failure} />
    </div>
  );
}

const ROW: Record<ExamRow["status"], { den?: "vang" | "xanh"; text: string }> = {
  NOT_STARTED: { text: "Chưa vào thi" },
  IN_PROGRESS: { den: "vang", text: "Đang làm" },
  SUBMITTED: { den: "xanh", text: "Đã nộp" },
};

/** Em chưa thi thì để trống ô điểm: cho 0 hay cho thi bù là việc của giáo viên. */
export const examSheet = ({ rows, points }: TeacherExam) => [
  ["Học sinh", "Trạng thái", "Vào thi", "Nộp bài", `Điểm (trên ${points})`, "Thang 10", "Ghi chú"],
  ...rows.map((r) => [
    r.student,
    ROW[r.status].text,
    r.startedAt && submittedAt(r.startedAt),
    r.submittedAt && submittedAt(r.submittedAt),
    r.score,
    r.score === null || points === 0 ? null : Math.round((r.score / points) * 1000) / 100,
    r.judging ? "Còn bài đang chấm" : null,
  ]),
];

const ROW_COLUMNS = "md:grid-cols-[minmax(0,1.3fr)_8rem_minmax(0,1.2fr)_minmax(0,0.7fr)_8rem]";

function Rows({ exam, onChange }: { exam: TeacherExam; onChange: (exam: TeacherExam) => void }) {
  const { busy, failure, run } = useTask();
  if (exam.rows.length === 0) return <p className="pt-8">Lớp chưa có học sinh nào.</p>;
  const count = (status: ExamRow["status"]) => exam.rows.filter((r) => r.status === status).length;
  const reload = () =>
    run(async () => {
      const fresh = await classDesk.exam(exam.id);
      if (fresh) onChange(fresh);
    });
  return (
    <ListFrame
      title="Bài thi của từng em"
      tools={
        <>
          <Button variant="secondary" disabled={busy} onClick={() => void reload()}>
            Xem mới nhất
          </Button>
          <Button
            icon="download"
            variant="secondary"
            onClick={() =>
              downloadSheet(`Điểm thi ${exam.title} ${exam.classroom.name}`, examSheet(exam))
            }
          >
            Tải bảng Excel
          </Button>
        </>
      }
    >
      <p>
        {count("SUBMITTED")} em đã nộp, {count("IN_PROGRESS")} đang làm, {count("NOT_STARTED")} chưa
        vào. Tính tới {moment(exam.serverNow)}.
      </p>
      <TaskFailure failure={failure} />
      <ul className="tq-ds">
        <li aria-hidden="true" className={`tq-dau-bang grid gap-x-6 max-md:hidden ${ROW_COLUMNS}`}>
          <span>Học sinh</span>
          <span>Trạng thái</span>
          <span>Thời gian</span>
          <span>Điểm</span>
          <span>Thao tác</span>
        </li>
        {exam.rows.map((r) => (
          <li key={r.userId} className={`grid items-center gap-x-6 gap-y-1.5 ${ROW_COLUMNS}`}>
            <span className="font-semibold wrap-anywhere">{r.student}</span>
            <Lamp den={ROW[r.status].den}>{ROW[r.status].text}</Lamp>
            <span className="text-muc-nhat tabular-nums max-md:empty:hidden">
              {r.submittedAt
                ? `Nộp ${submittedAt(r.submittedAt)}`
                : r.startedAt && `Vào ${submittedAt(r.startedAt)}`}
            </span>
            <span className="tabular-nums max-md:empty:hidden">
              {r.score !== null && (
                <>
                  <b className="font-semibold">{num(r.score)}</b> trên {num(exam.points)}
                </>
              )}
              {r.judging && <span className="block text-sm text-muc-nhat">Đang chấm</span>}
              {r.waiting > 0 && (
                <span className="block text-sm text-quyt-toi">Còn {r.waiting} câu chờ chấm</span>
              )}
            </span>
            {r.attemptId && (
              <RowActions>
                <RowLink to={`/soan/luot/${r.attemptId}`} icon="grade" about={r.student}>
                  Xem bài
                </RowLink>
              </RowActions>
            )}
          </li>
        ))}
      </ul>
    </ListFrame>
  );
}

function Editor({
  editor: { item, content, errors, edit, update, formProps, saveBar },
}: {
  editor: ReturnType<typeof useEditor<TeacherExam, Draft, typeof saveExamBodySchema>>;
}) {
  const { problems } = content;
  const { images, onImage } = useQuestionImages(item.images, update);
  return (
    <form {...formProps} className="max-w-4xl pt-4">
      {saveBar}
      <div className="grid gap-10 pt-6">
        <Part title="Kỳ thi">
          <TextField
            name="title"
            label="Tên kỳ thi"
            maxLength={120}
            value={content.title}
            onChange={(e) => edit({ title: e.target.value })}
            error={errors.title}
          />
          <TextAreaField
            name="instructions"
            label="Quy định phòng thi"
            hint="Học sinh đọc trước khi vào thi. Có thể bỏ trống."
            rows={2}
            maxLength={3000}
            className="tq-tu-gian"
            value={content.instructions}
            onChange={(e) => edit({ instructions: e.target.value })}
            error={errors.instructions}
          />
          <div className="grid gap-5 sm:grid-cols-3">
            <MomentField
              name="startsAt"
              label="Giờ mở"
              value={content.startsAt}
              onChange={(startsAt) => edit({ startsAt })}
              error={errors.startsAt}
            />
            <MomentField
              name="endsAt"
              label="Giờ đóng"
              value={content.endsAt}
              onChange={(endsAt) => edit({ endsAt })}
              error={errors.endsAt}
            />
            <TextField
              name="durationMinutes"
              label="Thời gian làm (phút)"
              inputMode="numeric"
              value={String(content.durationMinutes)}
              onChange={(e) => edit({ durationMinutes: e.target.value })}
              error={errors.durationMinutes}
            />
          </div>
          <p className="text-muc-nhat">
            Giờ Việt Nam. Đồng hồ của mỗi em chạy từ lúc em vào thi, nhưng không quá giờ đóng.
          </p>
          <RevealField
            value={content.reveal}
            closed="Sau giờ đóng"
            onChange={(reveal) => edit({ reveal })}
          />
          <ShuffleField
            value={content.shuffle ?? false}
            questions={content.questions}
            onChange={(shuffle) => edit({ shuffle })}
          />
        </Part>
        <Part
          title="Bài code"
          note="Lấy từ kho bài đang mở, nên có thể em nào đó đã luyện bài này rồi."
        >
          <ProblemPicks
            problems={problems}
            errors={errors}
            initialPoints={10}
            onChange={(next) => edit({ problems: next })}
          />
        </Part>
        <QuestionsEditor
          questions={content.questions}
          subject={item.classroom.subject}
          grade={item.classroom.grade}
          images={images}
          inlinePreview
          onImage={onImage}
          errors={errors}
          onChange={(questions) => edit({ questions })}
        />
      </div>
    </form>
  );
}
