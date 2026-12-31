import {
  type JourneyChapter,
  type JourneyLevel,
  MAX_STARS,
  type Subject,
} from "@thayquyt/contracts";
import { JOURNEY_ART, ROAD_SPOTS } from "@thayquyt/ui";
import { type CSSProperties, type ReactNode, useCallback } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import { journey } from "../../lib/library.ts";
import { journeyLook } from "../../lib/journey-look.ts";
import { journeyPath, subjectName, WORLD_PATH } from "../../lib/subjects.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { ActionLink, PrimaryLink } from "../../primary-link.tsx";
import { dueText } from "../classes/parts.tsx";
import { Arena, GameBar } from "./screen.tsx";
import { bestChapter, isWon } from "./next.ts";
import { Stars } from "./stars.tsx";

/**
 * Các chặng của một môn, xếp thành một lớp: thanh trên, bản đồ con đường chạy hết bề ngang, bảng
 * thông tin của chặng ở dưới. Không khối nào đè lên khối nào.
 */
export function JourneyPage({ subject }: { subject: Subject }) {
  const load = useCallback(() => journey.list(subject), [subject]);
  const { state, retry } = useLoad(load);
  const wanted = useSearchParams()[0].get("chang");
  const { region, crystal, guardian, background } = journeyLook(subject);
  return (
    <>
      <title>{`Hành trình ${subjectName(subject)} - ThayQuyt`}</title>
      <GameBar
        title={region.name}
        lead={subjectName(subject)}
        back={{ to: WORLD_PATH, label: "Bản đồ" }}
        mark={<img src={crystal} alt="" width={36} height={44} />}
      />
      <LoadView state={state} retry={retry} what="bản đồ hành trình" page>
        {(chapters) => {
          const chapter = chapters.find((c) => c.id === wanted) ?? bestChapter(chapters);
          return chapter ? (
            <Chapter key={chapter.id} subject={subject} chapter={chapter}>
              {chapters.length > 1 && (
                <Picker subject={subject} chapters={chapters} current={chapter.id} />
              )}
            </Chapter>
          ) : (
            <Arena
              scene={background}
              ground={
                <>
                  <img src={JOURNEY_ART.quytThink} alt="" />
                  <img src={guardian} alt="" />
                </>
              }
            >
              <div className="grid gap-4">
                <h2 className="text-2xl">{region.name} chưa mở</h2>
                <p className="text-lg">
                  Môn {subjectName(subject)} chưa có chặng nào. Em đi vùng khác trước nhé.
                </p>
                <ActionLink icon="signpost" to={WORLD_PATH} className="justify-self-start">
                  Xem vùng khác
                </ActionLink>
              </div>
            </Arena>
          );
        }}
      </LoadView>
    </>
  );
}

const passedOf = ({ levels }: JourneyChapter) => levels.filter((l) => l.stars > 0).length;

function Picker({
  subject,
  chapters,
  current,
}: {
  subject: Subject;
  chapters: JourneyChapter[];
  current: string;
}) {
  const { crystal } = journeyLook(subject);
  return (
    <nav aria-label="Các chặng" className="tq-cac-chang">
      {chapters.map((c) => (
        <Link
          key={c.id}
          to={`?chang=${c.id}`}
          preventScrollReset
          aria-current={c.id === current ? "true" : undefined}
          data-mo={!isWon(c) || undefined}
        >
          <img src={crystal} alt="" width={22} height={26} />
          <b>
            {c.title} lớp {c.grade}
          </b>
          <span aria-label={`Qua ${passedOf(c)} trên ${c.levels.length} ải`}>
            {passedOf(c)}/{c.levels.length}
          </span>
        </Link>
      ))}
    </nav>
  );
}

/** Ải nên đi tiếp: ải chưa qua đang dở, rồi tới ải mới đầu tiên. */
const nextLevel = (levels: JourneyLevel[]) => {
  const ahead = levels.filter((l) => l.stars === 0 && !l.locked);
  return ahead.find((l) => l.resume) ?? ahead[0];
};

function Chapter({
  subject,
  chapter,
  children,
}: {
  subject: Subject;
  chapter: JourneyChapter;
  /** Dãy nút đổi chặng. */
  children: ReactNode;
}) {
  const { id, title, grade, summary, open, assigned, levels } = chapter;
  const { guardian, crystal, crystalName, background, road } = journeyLook(subject);
  const stars = levels.reduce((sum, l) => sum + l.stars, 0);
  const next = nextLevel(levels);
  const won = isWon(chapter);
  const base = journeyPath(subject);
  const quyt = won ? JOURNEY_ART.quytWin : JOURNEY_ART.quytStand;
  return (
    <section className="tq-man-chang" aria-labelledby={`chang-${id}`}>
      <div
        aria-hidden="true"
        className="tq-man-chang-canh"
        style={{ "--canh": `url("${background}")` } as CSSProperties}
      >
        <img src={quyt} alt="" />
        <img src={guardian} alt="" />
      </div>
      <div className="tq-man-chang-bang">
        {children}
        <div className="tq-man-chang-tin">
          <img src={quyt} alt="" />
          <div className="grid gap-2">
            <h2 id={`chang-${id}`} className="text-2xl">
              {title} lớp {grade}
            </h2>
            {summary && <p>{summary}</p>}
            {assigned && (
              <p>
                Thầy cô giao trong bài{" "}
                <Link to={`/bai-giao/${assigned.id}`} className="font-semibold">
                  {assigned.title}
                </Link>
                . {dueText(assigned.dueAt)}.
              </p>
            )}
            <div className="flex flex-wrap gap-x-8 gap-y-2">
              <p className="tq-so-chang">
                <img src={JOURNEY_ART.star} alt="" width={28} height={28} />
                <span>
                  <b>{stars}</b> trên {levels.length * MAX_STARS} sao
                </span>
              </p>
              <p className="tq-so-chang">
                <img src={crystal} alt="" width={28} height={36} data-mo={!won || undefined} />
                <span>{won ? `Em đã có ${crystalName}` : `Chưa có ${crystalName}`}</span>
              </p>
            </div>
            {!open && (
              <p className="text-muc-nhat">
                Học sinh chưa thấy chặng này, chơi thử không có XP.{" "}
                <Link to={`/soan/hanh-trinh/${id}`} className="font-semibold">
                  Soạn chặng
                </Link>
              </p>
            )}
          </div>
          <div className="tq-man-chang-tiep">
            {next ? (
              <>
                <p>
                  <span>
                    {next.kind === "boss" ? "Thần Hộ Môn" : `Ải ${levels.indexOf(next) + 1}`}
                  </span>
                  <b>{next.title}</b>
                  <span>{next.resume ? `Đang dở, đã xong ${next.resume} câu` : next.goal}</span>
                </p>
                <PrimaryLink to={`${base}/${next.id}`}>
                  {next.resume ? "Chơi tiếp" : next.kind === "boss" ? "Gặp Thần Hộ Môn" : "Vào ải"}
                </PrimaryLink>
              </>
            ) : (
              <p>
                <b>Em đã qua hết chặng này</b>
                <span>Chơi lại ải nào để lấy đủ sao?</span>
              </p>
            )}
          </div>
          <img src={guardian} alt="" />
        </div>
      </div>
      <Road painted={road} levels={levels} current={next?.id} base={base} />
    </section>
  );
}

/** Chia đều các ải lên sáu khoảng đất của ảnh, ải cuối luôn ở cuối đường. Quá sáu ải thì xếp danh sách. */
const spotsOf = (count: number) =>
  count > 1 && count <= ROAD_SPOTS.length
    ? Array.from(
        { length: count },
        (_, i) => ROAD_SPOTS[Math.round((i * (ROAD_SPOTS.length - 1)) / (count - 1))],
      )
    : undefined;

function Road({
  levels,
  current,
  base,
  painted,
}: {
  levels: JourneyLevel[];
  current: string | undefined;
  base: string;
  /** Ảnh con đường của vùng. */
  painted: string;
}) {
  const spots = spotsOf(levels.length);
  // Vừa qua một ải thì Quýt đi từ ải đó tới ải mới mở.
  const left = (useLocation().state as { from?: string } | null)?.from;
  const from = levels.findIndex((l) => l.id === left && l.stars > 0);
  const step = spots && from >= 0 ? spots[from] : undefined;
  return (
    <ol
      className="tq-duong"
      data-ve-san={spots ? "" : undefined}
      style={spots && ({ "--ban-do": `url("${painted}")` } as CSSProperties)}
    >
      {levels.map((level, i) => (
        <Node
          key={level.id}
          level={level}
          number={i + 1}
          spot={spots?.[i]}
          from={step}
          before={levels[i - 1]?.title}
          here={level.id === current}
          to={`${base}/${level.id}`}
        />
      ))}
    </ol>
  );
}

function Node({
  level: { title, goal, kind, stars, locked, resume },
  number,
  spot,
  from,
  before,
  here,
  to,
}: {
  level: JourneyLevel;
  number: number;
  /** Chỗ đứng trên bản đồ, theo phần trăm. */
  spot: readonly [number, number] | undefined;
  /** Chỗ Quýt vừa rời đi. */
  from: readonly [number, number] | undefined;
  before: string | undefined;
  here: boolean;
  to: string;
}) {
  const boss = kind === "boss";
  const image = boss
    ? JOURNEY_ART.levelBoss
    : locked
      ? JOURNEY_ART.levelLocked
      : stars > 0
        ? JOURNEY_ART.levelDone
        : JOURNEY_ART.levelOpen;
  const note = locked
    ? boss
      ? "Qua hết các ải để mở"
      : `Qua ải ${before ?? "trước"} để mở`
    : resume
      ? `Đang dở, đã xong ${resume} câu`
      : goal;
  return (
    <li
      className="tq-mot-ai"
      data-khoa={locked || undefined}
      data-dang={here || undefined}
      title={note}
      style={spot && ({ "--x": `${spot[0]}%`, "--y": `${spot[1]}%` } as CSSProperties)}
    >
      {here && (
        <img
          src={JOURNEY_ART.quytWalk}
          alt=""
          className="tq-dang-dung"
          data-toi={(from && spot && from !== spot) || undefined}
          style={
            from &&
            spot &&
            // Ảnh có khung 3:1 nên một phần trăm chiều cao bằng một phần ba phần trăm bề ngang.
            ({
              "--tu-x": `${from[0] - spot[0]}cqw`,
              "--tu-y": `${(from[1] - spot[1]) / 3}cqw`,
            } as CSSProperties)
          }
        />
      )}
      <div className="tq-moc">
        <img src={image} alt="" />
        {boss ? (
          locked && <img src={JOURNEY_ART.padlock} alt="" className="tq-khoa-nho" />
        ) : (
          <b aria-hidden="true">{number}</b>
        )}
      </div>
      <div className="tq-chu-ai">
        <h3>
          {locked ? (
            title
          ) : (
            <Link to={to} aria-current={here ? "step" : undefined}>
              {kind === "normal" && <span className="sr-only">Ải {number}: </span>}
              {title}
            </Link>
          )}
        </h3>
        {stars > 0 && <Stars count={stars} size={20} />}
        <p>{note}</p>
      </div>
    </li>
  );
}
