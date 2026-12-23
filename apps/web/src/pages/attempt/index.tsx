import { isAnswered } from "@thayquyt/contracts";
import { Button, useConfirm } from "@thayquyt/ui";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { classes, type LiveAttempt } from "../../lib/classes.ts";
import { clockAt } from "../../lib/time.ts";
import { type SaveState, useAttempt } from "../../lib/use-attempt.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { NotHere } from "../../not-here.tsx";
import { Clock } from "./clock.tsx";
import { AnswerInput, QuestionHead } from "./question.tsx";
import { AttemptResult } from "./result.tsx";

/** Phòng làm bài, dùng chung cho trắc nghiệm được giao và kỳ thi. Ở đây không có gì để đùa. */
// soi-bo-qua: h1. Thanh đồng hồ và nút nộp dính trên cùng thay cho phần mở đầu.
export function AttemptPage() {
  const { attemptId = "" } = useParams();
  const load = useCallback(() => classes.attempt(attemptId), [attemptId]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="bài làm">
      {(attempt) =>
        attempt ? (
          <View key={attempt.id} initial={attempt} />
        ) : (
          <NotHere title="Không có bài làm này">
            Đường dẫn bị gõ sai, hoặc đây là bài của bạn khác. <Link to="/lop">Về lớp của em</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

function View({ initial }: { initial: LiveAttempt }) {
  const [attempt, setAttempt] = useState(initial);
  if (attempt.status === "SUBMITTED") {
    return <AttemptResult attempt={attempt} onRefresh={setAttempt} />;
  }
  return (
    <Room
      attempt={attempt}
      onDone={(next) => {
        setAttempt(next);
        window.scrollTo(0, 0);
      }}
    />
  );
}

const SAVED: Record<SaveState["status"], (state: SaveState) => string> = {
  clean: () => "Bài tự lưu khi em trả lời",
  saving: () => "Đang lưu",
  saved: (s) => (s.status === "saved" ? `Đã lưu ${clockAt(s.at)}` : ""),
  waiting: (s) =>
    s.status === "waiting" && s.kept
      ? "Mất mạng, bài đang giữ trên máy này"
      : "Mất mạng và máy này không giữ được bài. Đừng đóng trang.",
};

const joined = (list: number[]) => list.join(", ");

/** Câu đang đánh dấu. Giữ trong tab để sang làm bài code rồi quay lại vẫn còn. */
function useMarks(attemptId: string) {
  const name = `danh-dau:${attemptId}`;
  const [marked, setMarked] = useState<string[]>(() => {
    try {
      return sessionStorage.getItem(name)?.split(",").filter(Boolean) ?? [];
    } catch {
      return [];
    }
  });
  function toggle(id: string) {
    const next = marked.includes(id) ? marked.filter((m) => m !== id) : [...marked, id];
    setMarked(next);
    try {
      sessionStorage.setItem(name, next.join(","));
    } catch {
      // Trình duyệt chặn lưu thì dấu chỉ còn tới lúc rời trang.
    }
  }
  return [marked, toggle] as const;
}

function Room({ attempt, onDone }: { attempt: LiveAttempt; onDone: (a: LiveAttempt) => void }) {
  const { title, kind, questions, problems, deadlineAt, skew } = attempt;
  const { answers, answer, saved, submit, submitting, failure } = useAttempt(attempt, onDone);
  const [marked, toggleMark] = useMarks(attempt.id);
  const [ask, dialog] = useConfirm();
  const [over, setOver] = useState(false);
  const blank = questions.flatMap((q, i) => (isAnswered(answers[q.id]) ? [] : [i + 1]));
  const unsent = problems.filter((p) => p.submissionCount === 0);

  async function hand() {
    const left = [
      blank.length > 0 ? `Còn trống câu ${joined(blank)}.` : "",
      unsent.length > 0 ? `Chưa nộp code bài ${unsent.map((p) => p.title).join(", ")}.` : "",
    ].filter(Boolean);
    const yes = await ask({
      title: "Nộp bài?",
      text: `${left.join(" ") || "Em đã trả lời hết."} Nộp rồi thì không sửa được nữa.`,
      action: "Nộp bài",
    });
    if (yes) await submit();
  }
  // Hết giờ mà mất mạng thì thử nộp lại đều đặn; máy chủ vẫn giữ phần đã lưu.
  useEffect(() => {
    if (!over || submitting) return;
    const timer = setTimeout(() => void submit(), failure ? 4000 : 0);
    return () => clearTimeout(timer);
  });

  return (
    <div data-khoi="thpt">
      <title>{`${title} - Đang làm bài`}</title>
      {dialog}
      <div className="sticky top-0 z-10 -mx-4 border-b-4 border-muc bg-nen px-4 py-2 sm:-mx-8 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          {deadlineAt ? (
            <Clock deadlineAt={deadlineAt} skew={skew} onEnd={() => setOver(true)} />
          ) : (
            <span>Không giới hạn giờ</span>
          )}
          <p
            role="status"
            className={`order-last w-full sm:order-none sm:w-auto ${saved.status === "waiting" ? "text-but-do" : "text-muc-nhat"}`}
          >
            {over ? "Đã hết giờ, đang nộp bài" : SAVED[saved.status](saved)}
          </p>
          <Button disabled={submitting || over} onClick={() => void hand()}>
            {submitting ? "Đang nộp" : "Nộp bài"}
          </Button>
        </div>
        {failure && (
          <p role="alert" className="text-but-do">
            {failure}
          </p>
        )}
      </div>
      <h1 className="mt-6 text-3xl wrap-anywhere">{title}</h1>
      <div className="mt-6 grid items-start gap-x-12 gap-y-8 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <nav
          aria-label="Danh sách câu"
          className="lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto"
        >
          <ol className="flex flex-wrap gap-2 p-1">
            {questions.map((q, i) => {
              const filled = isAnswered(answers[q.id]);
              const mark = marked.includes(q.id);
              const state = [filled ? "đã làm" : "chưa làm", mark ? "đang đánh dấu" : ""];
              return (
                <li key={q.id}>
                  <a
                    href={`#cau-${i + 1}`}
                    className="tq-so-cau"
                    data-xong={filled || undefined}
                    data-danh-dau={mark || undefined}
                    aria-label={`Câu ${i + 1}, ${state.filter(Boolean).join(", ")}`}
                  >
                    {i + 1}
                  </a>
                </li>
              );
            })}
          </ol>
          {questions.length > 0 && (
            <p className="mt-2 text-sm text-muc-nhat">
              Xong {questions.length - blank.length} trên {questions.length} câu. Ô khuyết góc là
              câu đang đánh dấu.
            </p>
          )}
        </nav>
        <div className="min-w-0">
          {problems.length > 0 && (
            <section aria-labelledby="bai-code" className="mb-8">
              <h2 id="bai-code" className="text-2xl">
                Bài code
              </h2>
              <ul className="mt-3 border-t-3 border-ke">
                {problems.map((p) => (
                  <li
                    key={p.slug}
                    className="flex flex-wrap items-center justify-between gap-x-6 border-b-3 border-ke py-2"
                  >
                    <Link
                      to={`/luyen-tap/${p.slug}?thi=${attempt.id}`}
                      className="inline-flex min-h-11 items-center wrap-anywhere"
                    >
                      {p.title}
                    </Link>
                    <span className="text-muc-nhat">
                      {p.points} điểm.{" "}
                      {p.submissionCount === 0 ? "Chưa nộp" : `Đã nộp ${p.submissionCount} lần`}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-sm text-muc-nhat">
                Lấy lần nộp cao điểm nhất. Kết quả chấm chưa hiện trong lúc thi.
              </p>
            </section>
          )}
          <ol>
            {questions.map((q, i) => (
              <li
                key={q.id}
                id={`cau-${i + 1}`}
                className="scroll-mt-32 border-t-3 border-ke pt-5 pb-8"
              >
                <QuestionHead
                  number={i + 1}
                  question={q}
                  extra={
                    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 has-focus-visible:outline-3 has-focus-visible:outline-muc has-focus-visible:outline-dashed">
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={marked.includes(q.id)}
                        onChange={() => toggleMark(q.id)}
                      />
                      <span className="tq-dau" data-nhieu />
                      Xem lại sau
                    </label>
                  }
                />
                <AnswerInput
                  question={q}
                  value={answers[q.id] ?? []}
                  disabled={over || submitting}
                  onChange={(value) => answer(q.id, value)}
                />
              </li>
            ))}
          </ol>
          {kind === "quiz" && (
            <Link
              to={`/bai-giao/${attempt.parentId}`}
              className="inline-flex min-h-11 items-center"
            >
              Để sau, về bài giao
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
