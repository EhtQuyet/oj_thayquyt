import {
  arrange,
  isAnswered,
  isComplete,
  type QuestionReview,
  REVIEW_DAYS,
  REVIEW_STEPS,
  type Reviewed,
  type Subject,
} from "@thayquyt/contracts";
import { Button, VERDICTS } from "@thayquyt/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { Empty } from "../../empty.tsx";
import { Lamp } from "../../lamp.tsx";
import { ApiRequestError } from "../../lib/api.ts";
import { library } from "../../lib/library.ts";
import { quizPath, subjectName } from "../../lib/subjects.ts";
import { dayOf } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { PageHead } from "../../page-head.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { TaskFailure, useTask } from "../../task.tsx";
import { AnswerInput, JudgedQuestion, QuestionHead } from "../attempt/question.tsx";

/** Ôn các câu trắc nghiệm từng làm sai của một môn, mỗi lần một câu, trả lời xong thấy lời giải ngay. */
export function ReviewPage({ subject }: { subject: Subject }) {
  const load = useCallback(() => library.review(subject), [subject]);
  const { state, retry } = useLoad(load);
  return (
    <>
      <title>{`Ôn lại câu sai ${subjectName(subject)} - ThayQuyt`}</title>
      <PageHead
        icon="quiz"
        title="Ôn lại câu sai"
        back={{ to: quizPath(subject), label: "Các bài luyện" }}
        lead={`Câu em làm sai quay lại sau ${REVIEW_DAYS.join(", ")} ngày. Đúng ${REVIEW_STEPS} lần liền thì thôi.`}
      />
      <LoadView state={state} retry={retry} what="các câu cần ôn">
        {(review) =>
          review.items.length === 0 ? (
            <Nothing review={review} subject={subject} />
          ) : (
            // Lấy lượt mới thì dựng lại từ đầu.
            <Session
              key={review.items.map((i) => i.question.id).join()}
              review={review}
              subject={subject}
              onMore={retry}
            />
          )
        }
      </LoadView>
    </>
  );
}

function Nothing({
  review: { waiting, known, nextOn },
  subject,
}: {
  review: QuestionReview;
  subject: Subject;
}) {
  return (
    <div className="mt-5">
      <Empty image={VERDICTS.ACCEPTED.image}>
        <p>
          {nextOn
            ? `Hôm nay không có câu nào cần ôn. Còn ${waiting} câu đang chờ, gần nhất là ${dayOf(nextOn).toLowerCase()}.`
            : known > 0
              ? `Em nhớ cả ${known} câu từng làm sai rồi.`
              : "Em chưa có câu nào cần ôn. Câu trắc nghiệm nào làm sai sẽ tự vào đây, hôm sau gặp lại."}
        </p>
        <p className="mt-3">
          <ActionLink icon="quiz" to={quizPath(subject)}>
            Làm bài luyện
          </ActionLink>
        </p>
      </Empty>
    </div>
  );
}

type Done = Reviewed | "skipped";
const next = ({ step, dueOn }: Reviewed) =>
  dueOn === null
    ? "Em nhớ câu này rồi, không phải ôn nữa."
    : step === 0
      ? "Ngày mai gặp lại câu này."
      : `Đúng ${step} trên ${REVIEW_STEPS} lần. Gặp lại sau ${REVIEW_DAYS[step]} ngày.`;

function Session({
  review: { items, images, due },
  subject,
  onMore,
}: {
  review: QuestionReview;
  subject: Subject;
  onMore: () => void;
}) {
  const [at, setAt] = useState(0);
  const [done, setDone] = useState<Done[]>([]);
  const [answer, setAnswer] = useState<string[]>([]);
  const { busy, failure, run } = useTask();
  const card = useRef<HTMLDivElement>(null);
  const item = items[at];
  const result = done[at];
  const right = done.filter((d) => d !== "skipped" && d.correct).length;
  const seen = done.filter((d) => d !== "skipped").length;

  // Sang câu khác hay vừa chấm xong thì người dùng bàn phím và máy đọc màn hình theo kịp.
  const place = `${at}-${result ? "xong" : "lam"}`;
  const first = useRef(place);
  useEffect(() => {
    if (first.current === place) return;
    first.current = "";
    card.current?.focus({ preventScroll: true });
    card.current?.scrollIntoView?.({ block: "nearest" });
  }, [place]);

  function go() {
    setAnswer([]);
    setAt(at + 1);
  }
  const send = (value: string[]) =>
    run(async () => {
      if (!item) return;
      try {
        const reply = await library.answerReview(item.question.id, value);
        setAnswer(value);
        setDone([...done, reply]);
      } catch (error) {
        // Đã ôn ở cửa sổ khác, hoặc người soạn vừa bỏ câu này: sang câu sau.
        const known = error instanceof ApiRequestError ? error.code : "";
        if (known !== "REVIEW_NOT_DUE" && known !== "NOT_FOUND") throw error;
        setDone([...done, "skipped"]);
        go();
      }
    });

  return (
    <div className="mt-5 grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <aside aria-label="Lượt ôn" className="tq-khung p-5 lg:sticky lg:top-[calc(var(--dau)+1rem)]">
        <p className="font-semibold">
          Đã ôn {done.length} trên {items.length} câu
        </p>
        <div aria-hidden="true" className="tq-thanh mt-2 mb-4">
          <span style={{ width: `${(done.length / items.length) * 100}%` }} />
        </div>
        <ol className="tq-luoi-cau">
          {items.map(({ question }, i) => {
            const d = done[i];
            const mark = !d ? undefined : d === "skipped" ? "blank" : d.correct ? "right" : "wrong";
            const say = { right: "đúng", wrong: "chưa đúng", blank: "bỏ qua" };
            return (
              <li key={question.id}>
                <span
                  className="tq-so-cau"
                  data-ket={mark}
                  aria-current={i === at ? "step" : undefined}
                >
                  <span className="sr-only">Câu </span>
                  {i + 1}
                  <span className="sr-only">
                    {mark ? `, ${say[mark]}` : i === at ? ", đang làm" : ", chưa làm"}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
        {due > items.length && (
          <p className="mt-4 text-sm text-muc-nhat">
            Còn {due - items.length} câu nữa tới hạn, ôn xong lượt này thì lấy tiếp.
          </p>
        )}
      </aside>
      <div ref={card} tabIndex={-1} className="min-w-0 scroll-mt-24 rounded-lg">
        {!item ? (
          <div className="tq-khung p-5 sm:p-7">
            <h2 className="text-2xl">Xong lượt này</h2>
            <p className="mt-2 text-lg">
              Em đúng {right} trên {seen} câu.
              {right < seen && ` ${seen - right} câu còn lại ngày mai gặp lại.`}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              {due > items.length && (
                <Button onClick={onMore}>Ôn tiếp {due - items.length} câu</Button>
              )}
              <ActionLink icon="quiz" to={quizPath(subject)}>
                Về các bài luyện
              </ActionLink>
            </div>
          </div>
        ) : result && result !== "skipped" ? (
          <>
            <ol>
              <JudgedQuestion
                number={at + 1}
                // Giữ đúng thứ tự đáp án em vừa thấy.
                question={
                  // Câu xếp thứ tự thì thứ tự chính là đáp án nên không đảo theo.
                  arrange([result.question], {
                    questions: [],
                    options:
                      item.question.type === "order"
                        ? {}
                        : { [item.question.id]: item.question.options.map((o) => o.id) },
                  })[0] ?? result.question
                }
                images={images}
                answer={answer}
                scored={false}
              />
            </ol>
            <div className="tq-khung mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-5">
              <p role="status" className="min-w-0 flex-1 basis-60">
                {next(result)}
              </p>
              <Button onClick={go}>{at + 1 < items.length ? "Câu tiếp" : "Xem kết quả"}</Button>
            </div>
          </>
        ) : (
          <form
            className="tq-khung p-5 sm:p-6"
            onSubmit={(e) => {
              e.preventDefault();
              void send(answer);
            }}
          >
            <QuestionHead
              number={at + 1}
              question={{ ...item.question, points: undefined }}
              images={images}
              extra={
                item.step > 0 && (
                  <Lamp den="xanh">
                    Đã đúng {item.step} trên {REVIEW_STEPS} lần
                  </Lamp>
                )
              }
            />
            <AnswerInput
              question={item.question}
              value={answer}
              disabled={busy}
              onChange={setAnswer}
            />
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button
                type="submit"
                disabled={busy || !isAnswered(answer) || !isComplete(item.question, answer)}
              >
                {busy ? "Đang chấm" : "Trả lời"}
              </Button>
              <Button variant="secondary" disabled={busy} onClick={() => void send([])}>
                Em không nhớ
              </Button>
            </div>
            <TaskFailure failure={failure} />
          </form>
        )}
      </div>
    </div>
  );
}
