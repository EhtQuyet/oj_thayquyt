import {
  type FinishedGame,
  type GameKind,
  type GameRound,
  type Subject,
  TREE_STEPS,
} from "@thayquyt/contracts";
import { Button, GAME_ART, SelectField } from "@thayquyt/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { games } from "../../../lib/library.ts";
import { gamesPath } from "../../../lib/subjects.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { LoadView } from "../../../load-view.tsx";
import { PageHead } from "../../../page-head.tsx";
import { ActionLink } from "../../../primary-link.tsx";
import { useGrade } from "../../../subject-fields.tsx";
import { TaskFailure, useTask } from "../../../task.tsx";
import { NotFoundPage } from "../../not-found.tsx";
import { CatchGame } from "./catch.tsx";
import { FrogGame } from "./frog.tsx";
import { ShopGame } from "./shop.tsx";
import { TilesGame } from "./tiles.tsx";
import { stageOf, Tree } from "./drawings.tsx";
import { GAMES } from "./index.tsx";
import { nameOf, PairsGame } from "./pairs.tsx";

/** Một ván chơi. Mở lại trang là một ván mới. */
export function PlayPage({ subject }: { subject: Subject }) {
  const { tro } = useParams();
  const kind = (Object.keys(GAMES) as GameKind[]).find((k) => GAMES[k].slug === tro);
  const grade = useGrade();
  const topic = useSearchParams()[0].get("chu-de");
  if (!kind || grade === null || grade > 5) return <NotFoundPage />;
  return <Play key={kind} subject={subject} kind={kind} grade={grade} topic={topic} />;
}

function Play({
  subject,
  kind,
  grade,
  topic,
}: {
  subject: Subject;
  kind: GameKind;
  grade: number;
  topic: string | null;
}) {
  const load = useCallback(
    () => games.start({ game: kind, subject, grade, topic }),
    [kind, subject, grade, topic],
  );
  const { state, retry } = useLoad(load);
  const loadList = useCallback(() => games.list(subject), [subject]);
  const { state: list } = useLoad(loadList);
  const topics =
    list.status === "ready"
      ? (list.data.grades.find((g) => g.grade === grade)?.topics[kind] ?? [])
      : [];
  const { name, how, cover } = GAMES[kind];
  const home = `${gamesPath(subject)}?lop=${grade}`;
  return (
    <div data-khoi="tieu-hoc" className="text-(length:--co-chu)">
      <title>{`${name} - ThayQuyt`}</title>
      <PageHead
        mark={<img src={cover} alt="" className="tq-bia-nho" />}
        title={name}
        back={{ to: home, label: "Trò chơi" }}
        lead={`Lớp ${grade}. ${how}`}
        actions={topics.length > 1 && <TopicPicker topics={topics} grade={grade} topic={topic} />}
      />
      {/* Chờ cả ô chủ đề, để nó không hiện sau rồi đẩy sân chơi xuống. */}
      <LoadView state={list.status === "loading" ? list : state} retry={retry} what="ván chơi">
        {(round) => <Round key={round.id} round={round} home={home} onMore={retry} />}
      </LoadView>
    </div>
  );
}

/** Đổi chủ đề là sang ván mới ngay. */
function TopicPicker({
  topics,
  grade,
  topic,
}: {
  topics: string[];
  grade: number;
  topic: string | null;
}) {
  const [, setQuery] = useSearchParams();
  return (
    <div className="w-80 max-w-full">
      <SelectField
        name="topic"
        label="Chủ đề"
        value={topic ?? ""}
        onChange={(e) =>
          setQuery(
            { lop: String(grade), ...(e.target.value && { "chu-de": e.target.value }) },
            { replace: true },
          )
        }
      >
        <option value="">Trộn các chủ đề của lớp {grade}</option>
        {topics.map((name) => (
          <option key={name}>{name}</option>
        ))}
      </SelectField>
    </div>
  );
}

/** Chừa cho menu ở đáy điện thoại và cho câu gợi ý dài thêm một dòng. */
const SPARE_PX = 130;
/** Màn thấp không đủ chỗ cho cả đầu trang lẫn sân chơi thì cuộn thẳng tới sân chơi. */
const intoView = (stage: HTMLElement | null) => {
  if (stage && stage.getBoundingClientRect().bottom > window.innerHeight - SPARE_PX) {
    stage.scrollIntoView?.();
  }
};

function Round({ round, home, onMore }: { round: GameRound; home: string; onMore: () => void }) {
  const [sent, setSent] = useState<{ answers: Record<string, string>; turns: number } | null>(null);
  const [result, setResult] = useState<FinishedGame | null>(null);
  const { busy, failure, run } = useTask();
  const finish = (answers: Record<string, string>, turns = 0) => {
    setSent({ answers, turns });
    void run(async () => setResult(await games.finish(round.id, answers)));
  };
  if (!sent) {
    return (
      <div ref={intoView} className="scroll-mt-(--dau)">
        {round.game === "catch" && <CatchGame round={round} onDone={finish} />}
        {round.game === "frog" && <FrogGame round={round} onDone={finish} />}
        {round.game === "shop" && <ShopGame round={round} onDone={finish} />}
        {round.game === "tiles" && <TilesGame round={round} onDone={finish} />}
        {round.game === "pairs" && (
          <PairsGame round={round} onDone={(turns) => finish({}, turns)} />
        )}
      </div>
    );
  }
  if (!result) {
    return (
      <section className="tq-khung mt-5 p-6" aria-live="polite">
        <p>{failure ? "Em chơi xong rồi nhưng kết quả chưa gửi được." : "Đang gửi kết quả"}</p>
        <TaskFailure failure={failure} />
        {failure && (
          <Button className="mt-4" disabled={busy} onClick={() => finish(sent.answers, sent.turns)}>
            Gửi lại
          </Button>
        )}
      </section>
    );
  }
  return (
    <Finished
      round={round}
      result={result}
      answers={sent.answers}
      turns={sent.turns}
      home={home}
      onMore={onMore}
    />
  );
}

/** Đúng ngay từ chừng này phần trở lên thì Quýt ra mừng. */
const CHEER = 0.7;

function Finished({
  round,
  result: { right, watered, garden },
  answers,
  turns,
  home,
  onMore,
}: {
  round: GameRound;
  result: FinishedGame;
  answers: Record<string, string>;
  turns: number;
  home: string;
  onMore: () => void;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  const again =
    round.game === "pairs"
      ? round.items.map((i) => ({ id: i.id, text: nameOf(i) }))
      : round.items
          .filter((i) => answers[i.id] !== i.answer)
          .map((i) => ({ id: i.id, text: i.recap }));
  // Vừa đủ nước thì cho xem cây đã chín quả, không phải hạt mới của cây sau.
  const ripe = watered && garden.step === 0 && garden.trees > 0;
  return (
    <section className="tq-vuon" aria-labelledby="xong-van">
      <div className="tq-canh-vuon">
        <Tree step={ripe ? TREE_STEPS : garden.step} />
      </div>
      <div className="grid min-w-0 content-center gap-4">
        <div className="flex items-center gap-4">
          {(right === null || right >= round.items.length * CHEER) && (
            <img src={GAME_ART.quytCheer} alt="" width={96} height={96} />
          )}
          <h2 id="xong-van" ref={title} tabIndex={-1} className="text-2xl">
            {GAMES[round.game].done(round.items.length)}
          </h2>
        </div>
        <p className="text-lg">
          {right === null
            ? `Hết ${turns} lần lật.`
            : right === round.items.length
              ? "Câu nào cũng đúng ngay lần đầu."
              : `Đúng ngay lần đầu ${right} câu.`}{" "}
          {ripe
            ? `Cây thứ ${garden.trees} đã chín quả.`
            : watered
              ? `Cây được tưới thêm một lần: ${stageOf(garden.step).toLowerCase()}.`
              : "Hôm nay cây đã đủ nước từ trò chơi, học một bài để tưới tiếp nhé."}
        </p>
        {again.length > 0 && (
          <div>
            <h3 className="text-lg">
              {round.game === "pairs" ? "Các cặp vừa ghép" : "Nhớ lại nhé"}
            </h3>
            <ul className="tq-nho-lai">
              {again.map((i) => (
                <li key={i.id}>{i.text}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          <Button onClick={onMore}>Chơi ván nữa</Button>
          <ActionLink icon="left" to={home}>
            Về trang trò chơi
          </ActionLink>
        </div>
      </div>
    </section>
  );
}
