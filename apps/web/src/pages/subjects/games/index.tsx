import {
  type GameKind,
  GAME_GRADES,
  type Games,
  type Garden,
  type Subject,
  TREE_STEPS,
} from "@thayquyt/contracts";
import { GAME_ART, HealthBar, MenuIcon, VERDICTS } from "@thayquyt/ui";
import { useCallback } from "react";
import { Empty } from "../../../empty.tsx";
import { games } from "../../../lib/library.ts";
import { gamesPath, quizPath, subjectName } from "../../../lib/subjects.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { LoadView } from "../../../load-view.tsx";
import { PageHead } from "../../../page-head.tsx";
import { PrimaryLink } from "../../../primary-link.tsx";
import { GradeTabs, useGrade } from "../../../subject-fields.tsx";
import { stageOf, Tree } from "./drawings.tsx";

/** Đường dẫn, tên, cách chơi và câu mừng khi xong ván của từng trò. */
export const GAMES: Record<
  GameKind,
  { slug: string; name: string; cover: string; how: string; done: (count: number) => string }
> = {
  catch: {
    slug: "hai-quyt",
    name: "Hái quýt",
    cover: GAME_ART.coverCatch,
    how: "Chọn quả quýt mang đáp số đúng.",
    done: (n) => `Em hái đủ ${n} quả`,
  },
  frog: {
    slug: "ech-qua-cau",
    name: "Ếch qua cầu",
    cover: GAME_ART.coverFrog,
    how: "Tìm đúng số trên tia số để ếch nhảy tới.",
    done: (n) => `Ếch nhảy đúng ${n} chặng`,
  },
  pairs: {
    slug: "lat-the",
    name: "Lật thẻ tìm cặp",
    cover: GAME_ART.coverPairs,
    how: "Lật thẻ xanh và thẻ cam khớp với nhau.",
    done: (n) => `Em ghép đủ ${n} cặp`,
  },
  shop: {
    slug: "cua-hang",
    name: "Cửa hàng của Quýt",
    cover: GAME_ART.coverShop,
    how: "Gom đủ tiền hàng và trả lại tiền thừa cho khách.",
    done: (n) => `Em bán xong cho ${n} khách`,
  },
  tiles: {
    slug: "xep-hinh",
    name: "Xếp hình",
    cover: GAME_ART.coverTiles,
    how: "Xếp các mảnh kín khung rồi trả lời một câu.",
    done: (n) => `Em xếp kín ${n} khung`,
  },
};
const KINDS = Object.keys(GAMES) as GameKind[];

export const hasGames = ({ grades }: Games) =>
  grades.some(({ topics }) => KINDS.some((kind) => topics[kind].length > 0));

/** Trang trò chơi của một môn, cho học sinh lớp 1 đến lớp 5. */
export function GamesPage({ subject }: { subject: Subject }) {
  const load = useCallback(() => games.list(subject), [subject]);
  const { state, retry } = useLoad(load);
  return (
    <div data-khoi="tieu-hoc" className="text-(length:--co-chu)">
      <title>{`Trò chơi ${subjectName(subject)} - ThayQuyt`}</title>
      <PageHead
        mark={<MenuIcon name="game" size={48} />}
        title={`Trò chơi ${subjectName(subject)}`}
        back={{ to: quizPath(subject), label: "Luyện tập" }}
        lead="Mỗi ván chừng 2 phút. Chọn nhầm thì có gợi ý và được chọn lại."
      />
      <LoadView state={state} retry={retry} what="trò chơi">
        {(data) =>
          hasGames(data) ? (
            <Choose subject={subject} data={data} />
          ) : (
            <div className="mt-5">
              <Empty image={VERDICTS.WRONG_ANSWER.image}>
                <p>Môn {subjectName(subject)} chưa có trò chơi cho tiểu học.</p>
              </Empty>
            </div>
          )
        }
      </LoadView>
    </div>
  );
}

function Choose({ subject, data }: { subject: Subject; data: Games }) {
  const wanted = useGrade();
  const grade = data.grades.find((g) => g.grade === wanted)?.grade ?? data.grade;
  const topics = data.grades.find((g) => g.grade === grade)?.topics;
  const list = KINDS.filter((kind) => (topics?.[kind].length ?? 0) > 0);
  return (
    <section aria-label="Chọn trò chơi" className="mt-5">
      <GradeTabs items={GAME_GRADES.map((g) => ({ grade: g }))} wanted={grade} all={false} />
      {list.length === 0 && (
        <p className="mt-4">Lớp {grade} chưa có trò nào, em chọn lớp khác nhé.</p>
      )}
      <ul className="tq-luoi-choi">
        {list.map((kind) => (
          <li key={kind} className="tq-the-choi">
            <img src={GAMES[kind].cover} alt="" className="tq-bia-choi" />
            <div className="tq-chu-the-choi">
              <h2>{GAMES[kind].name}</h2>
              <p className="text-muc-nhat">{GAMES[kind].how}</p>
              <PrimaryLink
                to={`${gamesPath(subject)}/${GAMES[kind].slug}?lop=${grade}`}
                aria-label={`Chơi ${GAMES[kind].name}`}
              >
                Chơi
              </PrimaryLink>
            </div>
          </li>
        ))}
        <GardenCard garden={data.garden} />
      </ul>
    </section>
  );
}

/** Vườn lớn theo việc đã học, nghỉ mấy ngày cũng không héo. */
function GardenCard({ garden }: { garden: Garden }) {
  const { trees, step } = garden;
  return (
    <li className="tq-the-choi">
      <img src={GAME_ART.coverGarden} alt="" className="tq-bia-choi" />
      <div className="tq-chu-the-choi">
        <h2>Vườn quýt của em</h2>
        <p className="text-muc-nhat">
          Học xong một bài, làm xong một bài luyện hoặc chơi hết một ván là cây được tưới một lần.
        </p>
        <div className="mt-auto flex items-center gap-4">
          <span className="tq-cay-nho">
            <Tree step={step} />
          </span>
          <div className="grid min-w-0 flex-1 gap-1.5">
            <HealthBar done={step} total={TREE_STEPS} />
            <p>
              {trees > 0 && `${trees} cây đã chín quả. `}
              {stageOf(step)}, thêm {TREE_STEPS - step} lần tưới là chín.
            </p>
          </div>
        </div>
      </div>
    </li>
  );
}
