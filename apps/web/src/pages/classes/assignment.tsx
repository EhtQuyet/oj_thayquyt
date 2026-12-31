import {
  answerBodySchema,
  type Assignment,
  type AssignmentItem,
  type FileRef,
  urlAnswerSchema,
} from "@thayquyt/contracts";
import { ActionIcon, Button, TextAreaField, TextField } from "@thayquyt/ui";
import { FormulaText } from "../../formula-text.tsx";
import { useCallback, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Lamp } from "../../lamp.tsx";
import { FileLink, FilePick } from "../../file-pick.tsx";
import { journeyPath } from "../../lib/subjects.ts";
import { ITEM_TYPES, num, workLabel } from "../../lib/class-labels.ts";
import { classes } from "../../lib/classes.ts";
import { moment, submittedAt } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { LoadView } from "../../load-view.tsx";
import { NotHere } from "../../not-here.tsx";
import { PageHead } from "../../page-head.tsx";
import { Ring } from "../../ring.tsx";
import { TaskFailure, useTask } from "../../task.tsx";
import { FormFailure } from "../account/parts.tsx";
import { ActionLink } from "../../primary-link.tsx";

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
  const handed = items.filter((i) => i.work.state !== "none" && i.work.state !== "doing").length;
  // Tổng các mục đã có điểm, để em thấy mình đang ở đâu khi chưa nộp hết.
  const earned = items.reduce((sum, i) => sum + (i.work.score ?? 0), 0);
  return (
    <>
      <title>{`${title} - ThayQuyt`}</title>
      <PageHead
        icon="people"
        title={title}
        back={{ to: `/lop/${classroom.id}`, label: classroom.name }}
      >
        {instructions && (
          <p className="mt-1 max-w-prose whitespace-pre-line wrap-anywhere">{instructions}</p>
        )}
      </PageHead>
      {locked ? (
        <p className="tq-khung mt-5 p-6 text-lg">
          {opensAt ? `Bài mở lúc ${moment(opensAt)}. Quay lại lúc đó nhé.` : "Bài chưa có mục nào."}
        </p>
      ) : (
        <>
          <section aria-label="Em làm tới đâu" className="tq-khung mt-5 p-5">
            <dl className="flex flex-wrap gap-x-10 gap-y-3 [&_dd]:text-lg [&_dd]:font-semibold [&_dt]:text-sm [&_dt]:text-muc-nhat">
              <div>
                <dt>Đã nộp</dt>
                <dd>
                  {handed} trên {items.length} mục
                </dd>
              </div>
              <div>
                <dt>Điểm</dt>
                <dd>
                  {num(score ?? earned)} trên {points}
                  {score === null && " (chưa đủ)"}
                </dd>
              </div>
              <div>
                <dt>Hạn nộp</dt>
                <dd>{assignment.dueAt ? moment(assignment.dueAt) : "Không có hạn"}</dd>
              </div>
            </dl>
            <div aria-hidden="true" className="tq-thanh mt-4">
              <span style={{ width: `${(handed / items.length) * 100}%` }} />
            </div>
            <p className="mt-3 text-sm text-muc-nhat">{rules(assignment).join(" ")}</p>
          </section>
          <ol className="tq-ds mt-5">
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
        </>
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

/** Vòng tròn đầu dòng: rỗng khi chưa nộp, đầy theo số điểm, có dấu tích khi đủ điểm. */
function partOf({ work: { state, score }, points }: AssignmentItem): number | undefined {
  if (state === "none") return undefined;
  if (state === "done") return score === null || points === 0 ? 1 : score / points;
  return state === "doing" ? 0 : 0.5;
}

const ANSWER = { text: "Trả lời", url: "Dán link", file: "Chọn tệp" };

/** Một dòng cho mỗi mục. Mục viết và nộp tệp thì mở ngay dưới dòng, các mục khác sang trang riêng. */
function Item(props: ItemProps) {
  const { number, item, assignment, canSend, main } = props;
  const { id, type, title, prompt, points, work, feedback, grader } = item;
  const { den, text } = workLabel(work, points);
  const written = type === "text" || type === "url" || type === "file";
  const [open, setOpen] = useState(main);
  const trip = type === "journey";
  const spent = !trip && !canSend && assignment.open && work.state !== "doing";
  const facts = [
    written ? "" : ITEM_TYPES[type],
    `${points} điểm`,
    !trip && assignment.maxAttempts !== null && work.attempts > 0
      ? `đã nộp ${work.attempts} trên ${assignment.maxAttempts} lần`
      : "",
    spent ? "hết lượt nộp" : "",
  ].filter(Boolean);
  return (
    <li>
      <div className="grid items-center gap-x-5 gap-y-2.5 sm:grid-cols-[minmax(0,1fr)_10.5rem_9.5rem]">
        <div className="flex min-w-0 gap-3">
          <span className="mt-1 shrink-0">
            <Ring part={partOf(item)} />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg wrap-anywhere">
              {number}. {written ? ITEM_TYPES[type] : title}
            </h2>
            <p className="text-sm text-muc-nhat">{facts.join(", ")}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 max-sm:pl-8 sm:contents">
          <Lamp den={den}>
            {text}
            {work.late && <span className="text-but-do"> (nộp trễ)</span>}
          </Lamp>
          <div className="max-sm:order-first sm:justify-self-end">
            {written ? (
              <Button
                icon={work.attempts > 0 || !canSend ? "view" : "edit"}
                variant={main && !open ? "primary" : "secondary"}
                aria-expanded={open}
                aria-controls={`muc-${id}`}
                onClick={() => setOpen(!open)}
              >
                {open
                  ? "Thu gọn"
                  : work.attempts > 0
                    ? "Xem bài nộp"
                    : canSend
                      ? ANSWER[type]
                      : "Xem đề"}
              </Button>
            ) : (
              <Doors {...props} />
            )}
          </div>
        </div>
      </div>
      {prompt && (
        <p
          className={`mt-2 ml-8 max-w-prose wrap-anywhere ${written && !open ? "line-clamp-1 text-muc-nhat" : "whitespace-pre-line"}`}
        >
          <FormulaText>{prompt}</FormulaText>
        </p>
      )}
      {written && (
        <div id={`muc-${id}`} hidden={!open} className="sm:ml-8">
          {type === "file" ? <HandInFile {...props} /> : <Written {...props} />}
        </div>
      )}
      {feedback && (
        <div className="mt-3 max-w-prose rounded-md bg-nen px-4 py-3 sm:ml-8">
          <p className="text-sm text-muc-nhat">{grader ?? "Thầy cô"} nhắn</p>
          <p className="whitespace-pre-line wrap-anywhere">{feedback}</p>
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
  if (item.journey) {
    const { id, subject } = item.journey;
    return (
      <Link
        to={`${journeyPath(subject)}?chang=${id}`}
        className="tq-nut gap-2"
        data-kieu={work.state === "done" ? "secondary" : kind}
      >
        {!main && <ActionIcon name="signpost" />}
        {work.state === "none" ? "Lên đường" : work.state === "doing" ? "Đi tiếp" : "Mở chặng"}
      </Link>
    );
  }
  if (type === "quiz") {
    const doing = work.state === "doing";
    const begin = () =>
      run(async () => {
        const { id } = await classes.startQuiz(item.id);
        await navigate(`/lam-bai/${id}`);
      });
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:justify-end">
        {(doing || canSend) && (
          <Button icon="quiz" variant={kind} disabled={busy} onClick={() => void begin()}>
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
    return <p className="text-sm">Bài đã cất khỏi kho, báo thầy cô giúp nhé.</p>;
  }
  const page = type === "problem" ? "luyen-tap" : "scratch";
  const query = new URLSearchParams({ giao: assignment.id, muc: item.id });
  return (
    <Link to={`/tin-hoc/${page}/${slug}?${query}`} className="tq-nut gap-2" data-kieu={kind}>
      {!main && <ActionIcon name={type === "problem" ? "code" : "block"} />}
      {!canSend ? "Mở lại đề" : work.attempts > 0 ? "Làm lại" : "Làm bài"}
    </Link>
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
            <Button
              icon="edit"
              variant="secondary"
              className="mt-3"
              onClick={() => setWriting(true)}
            >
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
