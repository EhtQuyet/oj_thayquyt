import { CODING_SUBJECT, isComplete, totalPoints } from "@thayquyt/contracts";
import { ActionIcon, Button, useConfirm } from "@thayquyt/ui";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { classes, type LiveAttempt } from "../../lib/classes.ts";
import { useMenuHere, useSubjectHere } from "../../lib/here.ts";
import { num } from "../../lib/class-labels.ts";
import { clockAt } from "../../lib/time.ts";
import { type SaveState, useAttempt } from "../../lib/use-attempt.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { NotHere } from "../../not-here.tsx";
import { Clock } from "./clock.tsx";
import { Hints } from "./inputs.tsx";
import { AnswerInput, QuestionHead } from "./question.tsx";
import { PageHead } from "../../page-head.tsx";
import { quizPath } from "../../lib/subjects.ts";
import { Panel } from "../../panel.tsx";
import { NoVoiceNote } from "../../read-aloud.tsx";
import { RowActions, RowLink } from "../../row-actions.tsx";
import { ActionLink } from "../../primary-link.tsx";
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
  useSubjectHere(initial.subject);
  useMenuHere(initial.kind === "practice" ? quizPath(initial.subject ?? CODING_SUBJECT) : "/lop");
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
  const { title, kind, questions, problems, deadlineAt, skew, grade } = attempt;
  const primary = grade !== null && grade <= 5;
  const { answers, answer, saved, submit, submitting, failure } = useAttempt(attempt, onDone);
  const [marked, toggleMark] = useMarks(attempt.id);
  const [ask, dialog] = useConfirm();
  const [over, setOver] = useState(false);
  const blank = questions.flatMap((q, i) => (isComplete(q, answers[q.id]) ? [] : [i + 1]));
  const unsent = problems.filter((p) => p.submissionCount === 0);

  const left = [
    blank.length > 0 ? `Chưa làm xong câu ${joined(blank)}.` : "",
    unsent.length > 0 ? `Chưa nộp code bài ${unsent.map((p) => p.title).join(", ")}.` : "",
  ].filter(Boolean);

  async function hand() {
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
    <div data-khoi={primary ? "tieu-hoc" : "thpt"}>
      <title>{`${title} - Đang làm bài`}</title>
      {dialog}
      <PageHead
        icon={kind === "exam" ? "paper" : "quiz"}
        title={title}
        lead={[
          questions.length > 0 ? `${questions.length} câu hỏi` : "",
          problems.length > 0 ? `${problems.length} bài code` : "",
          `${num(totalPoints([...questions, ...problems]))} điểm`,
        ]
          .filter(Boolean)
          .join(", ")}
      />
      <div className="tq-khung-ds sticky top-0 z-10 px-4 py-2.5 sm:px-5">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
          {deadlineAt ? (
            <Clock deadlineAt={deadlineAt} skew={skew} onEnd={() => setOver(true)} />
          ) : (
            <span>Không giới hạn giờ</span>
          )}
          <p
            role="status"
            className={`order-last flex w-full items-center gap-2 text-sm sm:order-none sm:w-auto sm:flex-1 sm:border-l sm:border-ke sm:pl-6 ${saved.status === "waiting" ? "text-but-do" : "text-muc-nhat"}`}
          >
            {saved.status === "saved" && !over && <ActionIcon name="check" size={18} />}
            {over ? "Đã hết giờ, đang nộp bài" : SAVED[saved.status](saved)}
          </p>
          <div className="ml-auto">
            <Button disabled={submitting || over} onClick={() => void hand()}>
              {submitting ? "Đang nộp" : "Nộp bài"}
            </Button>
          </div>
        </div>
        {failure && (
          <p role="alert" className="text-but-do">
            {failure}
          </p>
        )}
      </div>
      <div
        className={`mt-5 grid grid-cols-[minmax(0,1fr)] items-start gap-5 ${questions.length > 0 ? "lg:grid-cols-[18rem_minmax(0,1fr)]" : ""}`}
      >
        <nav
          aria-label="Danh sách câu"
          className="tq-khung p-5 empty:hidden lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto"
        >
          {questions.length > 0 && (
            <>
              <p className="font-semibold">
                Đã làm {questions.length - blank.length} trên {questions.length} câu
              </p>
              <div aria-hidden="true" className="tq-thanh mt-2 mb-4">
                <span
                  style={{
                    width: `${((questions.length - blank.length) / questions.length) * 100}%`,
                  }}
                />
              </div>
            </>
          )}
          <ol className="tq-luoi-cau">
            {questions.map((q, i) => {
              const filled = isComplete(q, answers[q.id]);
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
            <ul
              aria-hidden="true"
              className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm max-sm:hidden"
            >
              <li className="flex items-center gap-2">
                <span className="tq-so-cau tq-mau" data-xong /> Đã làm
              </li>
              <li className="flex items-center gap-2">
                <span className="tq-so-cau tq-mau" /> Còn trống
              </li>
              <li className="flex items-center gap-2">
                <span className="tq-so-cau tq-mau" data-danh-dau /> Xem lại sau
              </li>
            </ul>
          )}
        </nav>
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
          {problems.length > 0 && (
            <Panel title="Bài code">
              <ul>
                {problems.map((p) => (
                  <li key={p.slug} className="flex items-center justify-between gap-x-6">
                    <div className="min-w-0">
                      <p className="font-semibold wrap-anywhere">{p.title}</p>
                      <p className="text-sm text-muc-nhat">
                        {p.points} điểm.{" "}
                        {p.submissionCount === 0 ? "Chưa nộp" : `Đã nộp ${p.submissionCount} lần`}
                      </p>
                    </div>
                    <RowActions>
                      <RowLink
                        to={`/tin-hoc/luyen-tap/${p.slug}?thi=${attempt.id}`}
                        icon="code"
                        about={p.title}
                      >
                        {p.submissionCount === 0 ? "Làm bài" : "Làm tiếp"}
                      </RowLink>
                    </RowActions>
                  </li>
                ))}
              </ul>
              <p className="border-t border-ke text-sm text-muc-nhat">
                Lấy lần nộp cao điểm nhất. Kết quả chấm chưa hiện trong lúc thi.
              </p>
            </Panel>
          )}
          {primary && questions.length > 0 && <NoVoiceNote />}
          <ol className="grid grid-cols-[minmax(0,1fr)] gap-5 empty:hidden">
            {questions.map((q, i) => (
              <li key={q.id} id={`cau-${i + 1}`} className="tq-khung scroll-mt-36 p-5 sm:p-6">
                <QuestionHead
                  number={i + 1}
                  question={q}
                  images={attempt.images}
                  aloud={primary}
                  extra={
                    <label className="tq-chip gap-2" title="Xem lại sau">
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={marked.includes(q.id)}
                        onChange={() => toggleMark(q.id)}
                      />
                      <ActionIcon name="flag" />
                      <span className="max-sm:sr-only">Xem lại sau</span>
                    </label>
                  }
                />
                <AnswerInput
                  question={q}
                  value={answers[q.id] ?? []}
                  disabled={over || submitting}
                  primary={primary}
                  files={attempt.files}
                  graded={kind !== "practice"}
                  onChange={(value) => answer(q.id, value)}
                />
                {attempt.hints[q.id] && <Hints hints={attempt.hints[q.id] ?? []} />}
              </li>
            ))}
          </ol>
          <div className="tq-khung flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-5">
            <p className="min-w-0 flex-1 basis-60">
              {left.length > 0 ? left.join(" ") : "Hết bài rồi. Em đã trả lời hết."}
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {kind === "quiz" && (
                <ActionLink icon="left" to={`/bai-giao/${attempt.parentId}`}>
                  Để sau, về bài giao
                </ActionLink>
              )}
              <Button variant="secondary" disabled={submitting || over} onClick={() => void hand()}>
                Kiểm tra rồi nộp
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
