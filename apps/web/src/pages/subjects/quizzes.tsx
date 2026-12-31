import { type PracticeQuiz, type Subject, XP } from "@thayquyt/contracts";
import { VERDICTS } from "@thayquyt/ui";
import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router";
import { Empty } from "../../empty.tsx";
import { num } from "../../lib/class-labels.ts";
import { library } from "../../lib/library.ts";
import { useSession } from "../../lib/session.ts";
import { masteryPath, subjectName } from "../../lib/subjects.ts";
import { useLoad } from "../../lib/use-load.ts";
import { GradeTabs, useGrade } from "../../subject-fields.tsx";
import { ListFrame, useQuickFind } from "../../list-frame.tsx";
import { LoadView } from "../../load-view.tsx";
import { PageHead } from "../../page-head.tsx";
import { RowActions, RowButton, RowLink } from "../../row-actions.tsx";
import { TaskFailure, useTask } from "../../task.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { GameStrip } from "./games/strip.tsx";
import { ReviewStrip } from "./review-strip.tsx";

/** Các bộ trắc nghiệm mở cho mọi học sinh tự luyện. */
export function QuizzesPage({ subject }: { subject: Subject }) {
  const signedIn = useSession().status === "user";
  const load = useCallback(() => library.practice(subject, signedIn), [subject, signedIn]);
  const { state, retry } = useLoad(load);
  const title =
    subject === "informatics" ? "Trắc nghiệm Tin học" : `Luyện tập ${subjectName(subject)}`;
  return (
    <>
      <title>{`${title} - ThayQuyt`}</title>
      <PageHead
        icon="quiz"
        title={title}
        lead={`Nộp xong biết điểm và lời giải ngay. Mỗi câu làm đúng lần đầu được ${XP.question} XP.`}
        actions={
          signedIn && (
            <ActionLink icon="target" to={masteryPath(subject)}>
              Bản đồ kiến thức
            </ActionLink>
          )
        }
      />
      <GameStrip subject={subject} />
      {signedIn && <ReviewStrip subject={subject} />}
      <LoadView state={state} retry={retry} what="các bài luyện">
        {(list) =>
          list.length === 0 ? (
            <div className="mt-5">
              <Empty image={VERDICTS.WRONG_ANSWER.image}>
                <p>Môn {subjectName(subject)} chưa có bài luyện nào.</p>
              </Empty>
            </div>
          ) : (
            <List list={list} />
          )
        }
      </LoadView>
    </>
  );
}

function List({ list }: { list: PracticeQuiz[] }) {
  const { found, box } = useQuickFind(list);
  const grade = useGrade();
  const shown = grade === null ? found : found.filter((q) => q.grade === grade);
  return (
    <ListFrame
      title="Bài luyện"
      count={list.length}
      tabs={<GradeTabs items={list} wanted={grade} />}
      tools={box}
    >
      {shown.length === 0 ? <p>Không có bài nào khớp.</p> : <QuizRows list={shown} />}
    </ListFrame>
  );
}

const pass = 80;
const COLUMNS = "md:grid-cols-[minmax(0,1fr)_9rem_18rem]";

export function QuizRows({ list }: { list: PracticeQuiz[] }) {
  const session = useSession();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { busy, failure, run } = useTask();
  const start = (quiz: PracticeQuiz) => {
    if (session.status !== "user") {
      void navigate("/dang-nhap", { state: { from: pathname } });
      return;
    }
    void run(async () => navigate(`/lam-bai/${await library.start(quiz.id)}`));
  };
  return (
    <>
      <TaskFailure failure={failure} />
      <ul className="tq-ds">
        <li aria-hidden="true" className={`tq-dau-bang grid gap-x-6 max-md:hidden ${COLUMNS}`}>
          <span>Tên bài</span>
          <span>Kết quả của em</span>
          <span>Thao tác</span>
        </li>
        {list.map((quiz) => {
          const { mine } = quiz;
          const best = mine?.best ?? null;
          return (
            <li key={quiz.id} className={`grid items-center gap-x-6 gap-y-2.5 ${COLUMNS}`}>
              <div className="min-w-0">
                <p className="font-semibold wrap-anywhere">{quiz.title}</p>
                <p className="text-sm text-muc-nhat">
                  {[
                    quiz.grade === null ? "" : `Lớp ${quiz.grade}`,
                    `${quiz.questionCount} câu`,
                    quiz.durationMinutes === null
                      ? "không tính giờ"
                      : `${quiz.durationMinutes} phút`,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </div>
              {best === null ? (
                <p className="text-sm text-muc-nhat">{mine?.openId ? "Đang làm dở" : "Chưa làm"}</p>
              ) : (
                <div className="max-w-60 text-sm">
                  <p className="flex justify-between gap-3">
                    <span className="text-muc-nhat">Cao nhất</span>
                    <span className="font-semibold tabular-nums">{num(best)}%</span>
                  </p>
                  <span
                    aria-hidden="true"
                    className="tq-ti-le mt-1"
                    data-dat={best >= pass || undefined}
                  >
                    <span style={{ width: `${best}%` }} />
                  </span>
                </div>
              )}
              <RowActions>
                {mine?.lastId && (
                  <RowLink to={`/lam-bai/${mine.lastId}`} icon="grade" about={quiz.title}>
                    Xem bài gần nhất
                  </RowLink>
                )}
                <RowButton main about={quiz.title} disabled={busy} onClick={() => start(quiz)}>
                  {mine?.openId ? "Làm tiếp" : best === null ? "Làm bài" : "Làm lại"}
                </RowButton>
              </RowActions>
            </li>
          );
        })}
      </ul>
    </>
  );
}
