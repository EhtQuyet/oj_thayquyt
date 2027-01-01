import {
  isAnswered,
  isComplete,
  levelOf,
  type JourneyAnswered,
  type JourneyResult,
  type JourneyRun,
  type Subject,
} from "@thayquyt/contracts";
import { Button, JOURNEY_ART, Medal } from "@thayquyt/ui";
import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router";
import { BADGE_TEXTS } from "../../lib/achievements.ts";
import { loadWallet, useWallet } from "../../lib/game-wallet.ts";
import { ApiRequestError } from "../../lib/api.ts";
import { playSound } from "../../lib/game-sound.ts";
import { journey } from "../../lib/library.ts";
import { journeyPath } from "../../lib/subjects.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { ActionLink, PrimaryLink } from "../../primary-link.tsx";
import { TaskFailure, useTask } from "../../task.tsx";
import { Hints } from "../attempt/inputs.tsx";
import { AnswerInput, JudgedQuestion, QuestionHead } from "../attempt/question.tsx";
import { journeyLook } from "../../lib/journey-look.ts";
import { Arena, GameBar } from "./screen.tsx";
import { Stars } from "./stars.tsx";

/** Một ải. Đang dở thì vào đúng chỗ cũ. */
export function JourneyPlayPage({ subject }: { subject: Subject }) {
  const { ai = "" } = useParams();
  const load = useCallback(() => journey.start(ai), [ai]);
  const { state, retry } = useLoad(load);
  const run = state.status === "ready" ? state.data : null;
  const title = run?.level.title ?? "Vào ải";
  return (
    <>
      <title>{`${title} - ThayQuyt`}</title>
      <GameBar
        title={title}
        lead={run ? `${run.chapter.title} lớp ${run.chapter.grade}` : "Đang mở câu hỏi của ải"}
        back={{
          to: `${journeyPath(subject)}${run ? `?chang=${run.chapter.id}` : ""}`,
          label: "Rời ải",
          state: run && { from: run.level.id },
        }}
        mark={
          <img
            src={run?.level.kind === "boss" ? JOURNEY_ART.levelBoss : JOURNEY_ART.levelOpen}
            alt=""
            width={48}
            height={44}
          />
        }
      />
      <LoadView state={state} retry={retry} what="ải này" page>
        {(first) => <Level key={first.id} first={first} subject={subject} onAgain={retry} />}
      </LoadView>
    </>
  );
}

function Level({
  first,
  subject,
  onAgain,
}: {
  first: JourneyRun;
  subject: Subject;
  onAgain: () => void;
}) {
  const [run, setRun] = useState(first);
  const [answer, setAnswer] = useState<string[]>([]);
  /** Câu vừa có lời giải, hiện tới khi em bấm đi tiếp. */
  const [shown, setShown] = useState<JourneyAnswered | null>(null);
  const { busy, failure, run: task } = useTask();
  const card = useRef<HTMLDivElement>(null);
  const { question, marks, level } = run;
  const boss = level.kind === "boss";
  const { guardian, crystal, background } = journeyLook(subject);

  useEffect(() => {
    if (boss) playSound("boss");
  }, [boss]);
  // Sang câu khác hay vừa chấm xong thì người dùng bàn phím và máy đọc màn hình theo kịp.
  const place = `${run.turn}-${shown ? "xem" : "lam"}`;
  const opened = useRef(place);
  useEffect(() => {
    if (opened.current === place) return;
    opened.current = "";
    card.current?.focus({ preventScroll: true });
    card.current?.scrollIntoView?.({ block: "nearest" });
  }, [place]);

  const send = (value: string[]) =>
    task(async () => {
      try {
        const reply = await journey.answer(run.id, { turn: run.turn, answer: value });
        setAnswer(value);
        setRun(reply.run);
        if (value.length > 0) playSound(reply.correct ? "right" : "wrong");
        if (reply.solution) setShown(reply);
      } catch (error) {
        // Đã trả lời ở cửa sổ khác, hoặc lần gửi trước tới nơi mà câu đáp bị rớt: theo máy chủ.
        if (!(error instanceof ApiRequestError) || error.code !== "JOURNEY_MOVED") throw error;
        setAnswer([]);
        setRun(await journey.read(run.id));
      }
    });
  const go = () => {
    setShown(null);
    setAnswer([]);
  };

  if (run.result && !shown) {
    return <Passed run={run} result={run.result} subject={subject} onAgain={onAgain} />;
  }
  const doneCount = marks.filter((m) => m.done).length;
  const asked = shown?.solution?.id ?? question?.id;
  const number = marks.findIndex((m) => m.id === asked) + 1;
  const quyt = shown?.correct
    ? JOURNEY_ART.quytWin
    : shown || run.retry
      ? JOURNEY_ART.quytThink
      : JOURNEY_ART.quytStand;
  return (
    <Arena
      scene={boss ? JOURNEY_ART.sceneBoss : background}
      data-ket={shown ? (shown.correct ? "dung" : "xem") : run.retry ? "sai" : undefined}
      ground={
        <>
          <div
            className="tq-loi-di"
            style={{ "--buoc": doneCount, "--so": marks.length } as CSSProperties}
          >
            <ol aria-label="Đường qua ải">
              {marks.map((m, i) => (
                <li
                  key={m.id}
                  data-xong={i < doneCount || undefined}
                  aria-current={i === doneCount ? "step" : undefined}
                >
                  <span className="sr-only">
                    Câu {i + 1}: {i < doneCount ? "đã xong" : "chưa xong"}
                  </span>
                </li>
              ))}
            </ol>
            <div className="tq-quyt-di">
              {/* Đổi khoá thì hình dựng lại, nên câu nào Quýt cũng có động tác mới. */}
              <img key={place} src={quyt} alt="" />
            </div>
          </div>
          <Gate
            image={boss ? guardian : run.result ? JOURNEY_ART.gateOpen : JOURNEY_ART.gateClosed}
            crystal={crystal}
            lit={doneCount}
            total={marks.length}
          />
        </>
      }
    >
      <div ref={card} tabIndex={-1} className="min-w-0 scroll-mt-6 [&_.tq-khung]:p-0">
        <p className="sr-only">
          {boss
            ? `${doneCount} trên ${marks.length} mảnh năng lượng`
            : `Đã xong ${doneCount} trên ${marks.length} câu`}
        </p>
        {shown?.solution ? (
          <>
            <ol>
              <JudgedQuestion
                number={number}
                question={shown.solution}
                images={run.images}
                answer={answer}
                scored={false}
              />
            </ol>
            <div className="tq-bang-chan">
              <p role="status" className="min-w-0 flex-1 basis-60 font-semibold">
                {shown.correct
                  ? boss
                    ? "Đúng rồi, em có thêm một mảnh năng lượng."
                    : "Đúng rồi, cổng sáng thêm một tinh thể."
                  : "Đọc kỹ lời giải nhé. Câu này sẽ quay lại ở cuối ải."}
              </p>
              <Button onClick={go}>
                {run.result ? (boss ? "Mở cổng" : "Qua ải") : "Câu tiếp"}
              </Button>
            </div>
          </>
        ) : (
          question && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send(answer);
              }}
            >
              <QuestionHead
                number={number}
                question={{ ...question, points: undefined }}
                images={run.images}
              />
              <AnswerInput
                question={question}
                value={answer}
                disabled={busy}
                onChange={setAnswer}
              />
              {run.retry && (
                <p role="alert" className="mt-4 font-semibold text-but-do">
                  {`Chưa đúng. ${run.hints.length > 0 ? "Đọc gợi ý" : "Xem lại đề"} rồi thử thêm một lần nữa nhé.`}
                </p>
              )}
              <div className="tq-bang-chan">
                {run.hints.length > 0 && (
                  <Hints key={place} hints={run.hints} first={run.retry ? 1 : 0} />
                )}
                <Button variant="secondary" disabled={busy} onClick={() => void send([])}>
                  Xem lời giải
                </Button>
                <Button
                  type="submit"
                  disabled={busy || !isAnswered(answer) || !isComplete(question, answer)}
                >
                  {busy ? "Đang chấm" : "Trả lời"}
                </Button>
              </div>
              <TaskFailure failure={failure} />
            </form>
          )
        )}
      </div>
    </Arena>
  );
}

/** Cổng hoặc Thần Hộ Môn, phía trên là các tinh thể sáng dần theo số câu đã xong. */
function Gate({
  image,
  crystal,
  lit,
  total,
}: {
  image: string;
  crystal: string;
  lit: number;
  total: number;
}) {
  return (
    <div className="tq-cong" data-mo={lit === total || undefined}>
      <div>
        {Array.from({ length: total }, (_, i) => (
          <img key={i} src={crystal} alt="" data-sang={i < lit || undefined} />
        ))}
      </div>
      <img src={image} alt="" />
    </div>
  );
}

function Passed({
  run: { level, marks, chapter },
  result: { stars, firstTry, xp, coins, badge, next },
  subject,
  onAgain,
}: {
  run: JourneyRun;
  result: JourneyResult;
  subject: Subject;
  onAgain: () => void;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus({ preventScroll: true }), []);
  const boss = level.kind === "boss";
  const [fresh, setFresh] = useState(false);
  useEffect(() => {
    void loadWallet().then(() => setFresh(true));
    playSound(boss ? "crystal" : "win");
    // Mỗi sao một tiếng, nối sau khúc nhạc.
    for (let i = 0; i < stars; i++) playSound("star", (boss ? 1.4 : 0.9) + i * 0.28);
  }, [boss, stars]);
  const wallet = useWallet();
  const now = wallet ? levelOf(wallet.xp).level : 0;
  // Ví đã đọc lại sau ải này thì mới trừ ngược ra được cấp trước đó.
  const levelUp = wallet && fresh && now > levelOf(Math.max(0, wallet.xp - xp)).level ? now : null;
  const home = journeyPath(subject);
  const { crystal, crystalName, guardian } = journeyLook(subject);
  const map = { to: `${home}?chang=${chapter.id}`, state: { from: level.id } };
  return (
    <Arena
      scene={JOURNEY_ART.sceneWin}
      aria-labelledby="qua-ai"
      data-qua={level.kind}
      ground={
        <>
          <div className="tq-loi-di">
            <img src={JOURNEY_ART.quytWalk} alt="" className="tq-buoc-qua" />
            <img src={JOURNEY_ART.quytWin} alt="" className="tq-an-mung" />
          </div>
          {boss && <img src={crystal} alt="" className="tq-trao" />}
          <div className="tq-cong" data-mo>
            <img src={boss ? guardian : JOURNEY_ART.gateOpen} alt="" />
          </div>
        </>
      }
    >
      {boss && <Confetti />}
      <div className="grid justify-items-center gap-4 text-center">
        <h2 id="qua-ai" ref={title} tabIndex={-1} className="text-2xl sm:text-3xl">
          {boss ? `Cổng đã mở, ${crystalName} là của em` : `Em đã qua ải ${level.title}`}
        </h2>
        <div className="tq-sao-nay">
          <Stars count={stars} size={72} />
        </div>
        {(xp > 0 || coins > 0) && (
          <ul aria-label="Phần thưởng" className="tq-thuong">
            {xp > 0 && (
              <li>
                <span className="tq-dau-xp" aria-hidden="true">
                  XP
                </span>
                +{xp} XP
              </li>
            )}
            {levelUp && (
              <li>
                <span className="tq-dau-xp" aria-hidden="true">
                  {levelUp}
                </span>
                Lên cấp {levelUp}
              </li>
            )}
            {coins > 0 && (
              <li>
                <img src={JOURNEY_ART.coin} alt="" width={36} height={36} />+{coins} xu
              </li>
            )}
          </ul>
        )}
        {badge && (
          <p className="flex items-center gap-3 text-left">
            <Medal code={badge} earned />
            <span>
              Huy hiệu mới
              <b className="block text-lg">{BADGE_TEXTS[badge].name}</b>
            </span>
          </p>
        )}
        <p>
          {firstTry === marks.length
            ? "Câu nào cũng đúng ngay lần đầu."
            : `Đúng ngay lần đầu ${firstTry} trên ${marks.length} câu.`}
          {stars < 3 && ` Đúng cả ${marks.length} câu ngay lần đầu thì được ba sao.`}
          {!chapter.open && " Chặng chưa mở nên chơi thử không có XP và xu."}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          {next ? (
            <>
              <PrimaryLink to={`${home}/${next.id}`}>
                {next.kind === "boss" ? "Gặp Thần Hộ Môn" : `Vào ải ${next.title}`}
              </PrimaryLink>
              <ActionLink icon="left" {...map}>
                Về bản đồ
              </ActionLink>
            </>
          ) : (
            <PrimaryLink {...map}>Về bản đồ</PrimaryLink>
          )}
          <Button variant="secondary" onClick={onAgain}>
            Chơi lại ải này
          </Button>
        </div>
      </div>
    </Arena>
  );
}

/** Pháo giấy rơi một lần khi thắng Thần Hộ Môn. */
export function Confetti() {
  return (
    <div aria-hidden="true" className="tq-phao-giay">
      {Array.from({ length: 36 }, (_, i) => (
        <i key={i} style={{ "--i": i, left: `${(i * 37) % 100}%` } as CSSProperties} />
      ))}
    </div>
  );
}
