import type { ExamLobby } from "@thayquyt/contracts";
import { Button } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { REVEAL_NOTES } from "../../lib/class-labels.ts";
import { classes } from "../../lib/classes.ts";
import { duration } from "../../lib/course-labels.ts";
import { moment } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { NotHere } from "../../not-here.tsx";
import { PageHead } from "../../page-head.tsx";
import { PrimaryLink } from "../../primary-link.tsx";
import { TaskFailure, useTask } from "../../task.tsx";
import { examPhase } from "../classes/parts.tsx";
import { useServerNow } from "./clock.tsx";

/** Trang trước khi vào thi: đọc luật rồi mới bấm giờ. */
export function ExamLobbyPage() {
  const { id = "" } = useParams();
  const load = useCallback(async () => {
    const lobby = await classes.lobby(id);
    return lobby && { ...lobby, skew: Date.parse(lobby.serverNow) - Date.now() };
  }, [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="kỳ thi">
      {(lobby) =>
        lobby ? (
          <View lobby={lobby} />
        ) : (
          <NotHere title="Không có kỳ thi này">
            Có thể kỳ thi chưa mở cho lớp của em. <Link to="/lop">Xem các lớp của em</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

function View({ lobby }: { lobby: ExamLobby & { skew: number } }) {
  const { title, classroom, instructions, startsAt, endsAt, durationMinutes } = lobby;
  const { questionCount, problemCount, points, reveal, shuffle } = lobby;
  const parts = [
    questionCount > 0 ? `${questionCount} câu hỏi` : "",
    problemCount > 0 ? `${problemCount} bài code` : "",
  ].filter(Boolean);
  const facts = [
    { name: "Mở", value: startsAt && moment(startsAt) },
    { name: "Đóng", value: endsAt && moment(endsAt) },
    { name: "Thời gian làm", value: duration(durationMinutes) },
    { name: "Nội dung", value: `${parts.join(" và ")}, ${points} điểm` },
  ];
  return (
    <>
      <title>{`${title} - ThayQuyt`}</title>
      <PageHead
        icon="paper"
        title={title}
        back={{ to: `/lop/${classroom.id}`, label: classroom.name }}
      />
      <div className="tq-khung mt-5 p-5 sm:p-7">
        <dl className="tq-khung tq-o-nho">
          {facts.map(({ name, value }) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {instructions && (
          <p className="tq-doc mt-6 max-w-prose whitespace-pre-line wrap-anywhere">
            {instructions}
          </p>
        )}
        <ul className="mt-5 max-w-prose list-disc pl-5">
          <li>Giờ tính từ lúc bấm vào thi. Thoát ra rồi vào lại thì đồng hồ vẫn chạy.</li>
          <li>Bài tự lưu sau mỗi câu. Hết giờ thì phần đã lưu được nộp.</li>
          {shuffle && questionCount > 0 && <li>Thứ tự câu và đáp án của mỗi bạn khác nhau.</li>}
          <li>{REVEAL_NOTES[reveal]}</li>
        </ul>
        <div className="mt-6">
          <Door lobby={lobby} />
        </div>
      </div>
    </>
  );
}

function Door({ lobby }: { lobby: ExamLobby & { skew: number } }) {
  const { id, attempt, startsAt } = lobby;
  const navigate = useNavigate();
  const { busy, failure, run } = useTask();
  // Nút hiện ra đúng lúc mở, không cần tải lại trang.
  const now = useServerNow(lobby.skew);
  const phase = examPhase(lobby, now);

  if (attempt) {
    return (
      <PrimaryLink to={`/lam-bai/${attempt.id}`}>
        {attempt.status === "IN_PROGRESS" ? "Làm tiếp" : "Xem bài đã nộp"}
      </PrimaryLink>
    );
  }
  if (phase === "over") return <p className="text-lg">Kỳ thi đã đóng. Em không vào thi.</p>;
  if (phase !== "open") {
    return (
      <p className="text-lg">Tới {startsAt && moment(startsAt)} thì nút vào thi hiện ở đây.</p>
    );
  }
  return (
    <>
      <Button
        disabled={busy}
        onClick={() =>
          void run(async () => {
            const { id: attemptId } = await classes.startExam(id);
            await navigate(`/lam-bai/${attemptId}`);
          })
        }
      >
        {busy ? "Đang vào" : "Vào thi, bắt đầu tính giờ"}
      </Button>
      <TaskFailure failure={failure} />
    </>
  );
}
