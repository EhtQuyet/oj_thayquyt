import {
  answerBodySchema,
  type Assignment,
  type AssignmentItem,
  type FileRef,
  urlAnswerSchema,
} from "@thayquyt/contracts";
import { Button, TextAreaField, TextField } from "@thayquyt/ui";
import { useCallback, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Lamp } from "../../lamp.tsx";
import { FileLink, FilePick } from "../../file-pick.tsx";
import { ITEM_TYPES, num, workLabel } from "../../lib/class-labels.ts";
import { classes } from "../../lib/classes.ts";
import { moment, submittedAt } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { LoadView } from "../../load-view.tsx";
import { NotHere } from "../../not-here.tsx";
import { PageHead } from "../../page-head.tsx";
import { TaskFailure, useTask } from "../../task.tsx";
import { FormFailure } from "../account/parts.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { dueText } from "./parts.tsx";

export function AssignmentPage() {
  const { id = "" } = useParams();
  const load = useCallback(() => classes.assignment(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="bài giao">
      {(assignment) =>
        assignment ? (
          <View key={assignment.id} initial={assignment} />
        ) : (
          <NotHere title="Không có bài giao này">
            Có thể thầy cô đã cất bài, hoặc em không ở trong lớp đó.{" "}
            <Link to="/lop">Xem các lớp của em</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

const LATE = {
  accept: "Nộp trễ vẫn nhận, nhưng thầy cô sẽ thấy là trễ.",
  block: "Quá hạn thì không nộp được nữa.",
};

function rules({ dueAt, latePolicy, maxAttempts, scoringPolicy }: Assignment): string[] {
  return [
    ...(dueAt ? [LATE[latePolicy]] : []),
    ...(maxAttempts === 1
      ? ["Mỗi mục nộp một lần."]
      : [
          maxAttempts ? `Mỗi mục nộp tối đa ${maxAttempts} lần.` : "",
          scoringPolicy === "best" ? "Lấy lần điểm cao nhất." : "Lấy lần nộp cuối.",
        ].filter(Boolean)),
  ];
}

function View({ initial }: { initial: Assignment }) {
  const [assignment, setAssignment] = useState(initial);
  const { title, classroom, instructions, items, score, points, open, opensAt } = assignment;
  const locked = items.length === 0;
  const canSend = (item: AssignmentItem) =>
    open && (assignment.maxAttempts === null || item.work.attempts < assignment.maxAttempts);
  // Mỗi màn một nút cam: mục đầu tiên còn phải làm.
  const next = items.find(
    (i) => i.work.state === "doing" || (i.work.state === "none" && canSend(i)),
  );
  return (
    <>
      <title>{`${title} - ThayQuyt`}</title>
      <PageHead
        title={title}
        back={{ to: `/lop/${classroom.id}`, label: classroom.name }}
        art="slip"
        lead={
          <>
            {dueText(assignment.dueAt)}.{" "}
            {score === null ? `Tổng ${points} điểm.` : `Em được ${num(score)} trên ${points} điểm.`}
          </>
        }
      >
        <p className="mt-1">{rules(assignment).join(" ")}</p>
        {instructions && (
          <p className="mt-3 max-w-prose whitespace-pre-line wrap-anywhere">{instructions}</p>
        )}
      </PageHead>
      {locked ? (
        <p className="tq-khung mt-5 p-6 text-lg">
          {opensAt ? `Bài mở lúc ${moment(opensAt)}. Quay lại lúc đó nhé.` : "Bài chưa có mục nào."}
        </p>
      ) : (
        <ol className="mt-5 grid gap-5">
          {items.map((item, i) => (
            <Item
              key={item.id}
              number={i + 1}
              item={item}
              assignment={assignment}
              canSend={canSend(item)}
              main={item === next}
              onChange={setAssignment}
            />
          ))}
        </ol>
      )}
    </>
  );
}

interface ItemProps {
  number: number;
  item: AssignmentItem;
  assignment: Assignment;
  canSend: boolean;
  main: boolean;
  onChange: (assignment: Assignment) => void;
}

function Item(props: ItemProps) {
  const { number, item, assignment, canSend } = props;
  const { type, title, prompt, points, work, feedback, grader } = item;
  const { den, text } = workLabel(work, points);
  const written = type === "text" || type === "url" || type === "file";
  return (
    <li className="tq-khung p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
        <h2 className="min-w-0 text-2xl wrap-anywhere">
          {number}. {written ? ITEM_TYPES[type] : title}
        </h2>
        <Lamp den={den}>
          {text}
          {work.late && <span className="text-but-do"> (nộp trễ)</span>}
        </Lamp>
      </div>
      <p className="text-muc-nhat">
        {!written && `${ITEM_TYPES[type]}, `}
        {points} điểm
        {assignment.maxAttempts !== null &&
          work.attempts > 0 &&
          `. Đã nộp ${work.attempts} trên ${assignment.maxAttempts} lần`}
      </p>
      {prompt && (
        <p className="tq-doc mt-3 max-w-prose whitespace-pre-line wrap-anywhere">{prompt}</p>
      )}
      {type === "file" ? (
        <HandInFile {...props} />
      ) : written ? (
        <Written {...props} />
      ) : (
        <Doors {...props} />
      )}
      {!canSend && assignment.open && work.state !== "doing" && (
        <p className="mt-3 text-muc-nhat">Em đã dùng hết số lần nộp.</p>
      )}
      {feedback && (
        <div className="mt-4 max-w-prose">
          <p className="text-muc-nhat">{grader ?? "Thầy cô"} nhắn</p>
          <p className="tq-doc whitespace-pre-line wrap-anywhere">{feedback}</p>
        </div>
      )}
    </li>
  );
}

/** Lối vào bài code, Scratch và trắc nghiệm: làm ở trang riêng rồi quay về đây xem điểm. */
function Doors({ item, assignment, canSend, main }: ItemProps) {
  const navigate = useNavigate();
  const { busy, failure, run } = useTask();
  const { type, slug, work, attemptId } = item;
  const kind = main ? "primary" : "secondary";
  if (type === "quiz") {
    const doing = work.state === "doing";
    const begin = () =>
      run(async () => {
        const { id } = await classes.startQuiz(item.id);
        await navigate(`/lam-bai/${id}`);
      });
    return (
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        {(doing || canSend) && (
          <Button variant={kind} disabled={busy} onClick={() => void begin()}>
            {doing ? "Làm tiếp" : work.attempts > 0 ? "Làm lại" : "Bắt đầu làm"}
          </Button>
        )}
        {attemptId && !doing && (
          <ActionLink icon="chart" to={`/lam-bai/${attemptId}`}>
            Xem bài đã nộp
          </ActionLink>
        )}
        <TaskFailure failure={failure} />
      </div>
    );
  }
  if (!slug) {
    return <p className="mt-3">Bài này đã được cất khỏi kho. Báo thầy cô giúp nhé.</p>;
  }
  const page = type === "problem" ? "luyen-tap" : "scratch";
  const query = new URLSearchParams({ giao: assignment.id, muc: item.id });
  return (
    <p className="mt-4">
      <Link to={`/${page}/${slug}?${query}`} className="tq-nut" data-kieu={kind}>
        {!canSend ? "Mở lại đề" : work.attempts > 0 ? "Làm lại" : "Làm bài"}
      </Link>
    </p>
  );
}

/** Chọn tệp, nhìn lại tên rồi mới bấm nộp, để không nộp nhầm tệp. */
function HandInFile({ item, canSend, main, onChange }: ItemProps) {
  const { id, answer } = item;
  const [picked, setPicked] = useState<FileRef | null>(null);
  const { busy, failure, run } = useTask();
  const send = (fileId: string) =>
    run(async () => {
      onChange(await classes.answer(id, { fileId }));
      setPicked(null);
    });
  return (
    <div className="mt-4 grid max-w-3xl gap-3">
      {answer && (
        <div>
          <p className="text-muc-nhat">Em nộp lúc {submittedAt(answer.submittedAt)}</p>
          {answer.file ? <FileLink file={answer.file} /> : <p>{answer.content}</p>}
        </div>
      )}
      {canSend && (
        <>
          <FilePick
            purpose="answer"
            label={answer ? "Chọn tệp để nộp lại" : "Chọn tệp"}
            value={picked}
            onPicked={setPicked}
          />
          {picked && (
            <div>
              <Button
                variant={main ? "primary" : "secondary"}
                disabled={busy}
                onClick={() => void send(picked.id)}
              >
                {busy ? "Đang nộp" : answer ? "Nộp lại" : "Nộp"}
              </Button>
            </div>
          )}
          <TaskFailure failure={failure} />
        </>
      )}
    </div>
  );
}

/** Câu trả lời hoặc liên kết, nộp ngay tại chỗ. */
function Written({ item, canSend, main, onChange }: ItemProps) {
  const { id, type, title, answer } = item;
  const [writing, setWriting] = useState(false);
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: type === "url" ? urlAnswerSchema : answerBodySchema,
    async send({ content }) {
      onChange(await classes.answer(id, { content }));
      setWriting(false);
    },
    // Tên ô phải khác nhau giữa các mục trên cùng một trang.
    read: (values) => ({ content: values[id] }),
  });
  const field = {
    name: id,
    label: type === "url" ? "Dán liên kết vào đây" : "Câu trả lời của em",
    defaultValue: answer?.content,
    error: errors.content ?? errors[id],
  };
  const open = canSend && (writing || !answer);
  return (
    <div className="mt-4 max-w-3xl">
      {answer && !open && (
        <>
          <p className="text-muc-nhat">Em nộp lúc {submittedAt(answer.submittedAt)}</p>
          {type === "url" ? (
            <a
              href={answer.content}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center wrap-anywhere"
            >
              {answer.content}
            </a>
          ) : (
            <p className="tq-doc whitespace-pre-line wrap-anywhere">{answer.content}</p>
          )}
          {canSend && (
            <Button variant="secondary" className="mt-3" onClick={() => setWriting(true)}>
              Sửa và nộp lại
            </Button>
          )}
        </>
      )}
      {open && (
        <form
          noValidate
          aria-label={title}
          className="grid gap-3"
          onSubmit={(e) => void onSubmit(e)}
        >
          {type === "url" ? (
            <TextField {...field} type="url" placeholder="https://" autoComplete="off" />
          ) : (
            <TextAreaField {...field} rows={4} maxLength={10_000} className="tq-tu-gian" />
          )}
          {failure && <FormFailure>{failure.message}</FormFailure>}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" variant={main ? "primary" : "secondary"} disabled={pending}>
              {pending ? "Đang nộp" : answer ? "Nộp lại" : "Nộp"}
            </Button>
            {answer && (
              <Button variant="secondary" onClick={() => setWriting(false)}>
                Thôi
              </Button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
