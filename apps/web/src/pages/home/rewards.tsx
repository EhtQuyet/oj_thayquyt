import { type Badge, levelOf, type PetHome, stageOf } from "@thayquyt/contracts";
import { JOURNEY_ART, Medal, REGION_ART } from "@thayquyt/ui";
import { Link } from "react-router";
import { BADGE_TEXTS } from "../../lib/achievements.ts";
import { journey } from "../../lib/library.ts";
import { petImage, STAGE_NAMES } from "../../lib/pet-look.ts";
import { WORLD_PATH } from "../../lib/subjects.ts";
import { dateOf } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { Panel } from "../../panel.tsx";

/** Lối vào Hành trình, kèm những gì em đang có trong game. Khách thì chỉ có lời mời. */
export function JourneyBand({ home }: { home?: PetHome | null }) {
  const pet = home?.pets.find((p) => p.active);
  return (
    <section
      className="tq-dai-game"
      aria-labelledby="dai-game"
      style={{ backgroundImage: `url(${REGION_ART.coding.scene})` }}
    >
      <h2 id="dai-game">
        <img
          src={JOURNEY_ART.logo}
          alt="Hành trình chinh phục kiến thức"
          width={800}
          height={265}
        />
      </h2>
      <img src={pet ? petImage(pet) : JOURNEY_ART.quytWalk} alt="" width={120} height={120} />
      <div>
        <div>
          <p className="font-bold wrap-anywhere">
            {pet
              ? `${pet.name} đang đợi em, ${STAGE_NAMES[stageOf(pet.growth)]?.toLowerCase()}`
              : home
                ? "Quả trứng đầu tiên đang đợi em"
                : "Vượt ải ở sáu vùng đất, lấy sao và nuôi thú cưng"}
          </p>
          {home && <Wallet coins={home.coins} />}
        </div>
        <Link to={WORLD_PATH} className="tq-nut tq-phu-dong" data-kieu="secondary">
          Vào game
        </Link>
      </div>
    </section>
  );
}

function Wallet({ coins }: { coins: number }) {
  const { state } = useLoad(journey.wallet);
  return (
    <p className="mt-0.5 flex flex-wrap gap-x-4 text-sm tabular-nums">
      {state.status === "ready" && (
        <>
          <span>Cấp {levelOf(state.data.xp).level}</span>
          <span>{state.data.stars} sao</span>
        </>
      )}
      <span>{coins} xu</span>
    </p>
  );
}

const SHOWN = 4;

/** Các huy hiệu vừa được, rồi tới huy hiệu em đang đi gần nhất. */
export function Badges({ list }: { list: Badge[] }) {
  const earned = list
    .filter((b) => b.earnedAt !== null)
    .sort((a, b) => Date.parse(b.earnedAt ?? "") - Date.parse(a.earnedAt ?? ""));
  const waiting = list
    .filter((b) => b.earnedAt === null)
    .sort((a, b) => b.done / b.need - a.done / a.need);
  // Luôn chừa một dòng cho huy hiệu đang đi tới.
  const shown = [...earned.slice(0, waiting.length > 0 ? SHOWN - 1 : SHOWN), ...waiting].slice(
    0,
    SHOWN,
  );
  return (
    <Panel
      icon="medal"
      title={`Huy hiệu, ${earned.length} trên ${list.length}`}
      more={{ to: "/tin-hoc/thanh-tich", label: "Tất cả" }}
    >
      <ul>
        {shown.map(({ code, done, need, earnedAt }) => {
          const { name, how, unit } = BADGE_TEXTS[code];
          return (
            <li key={code} className="flex items-center gap-3.5">
              <span className="tq-huy-nho">
                <Medal code={code} earned={earnedAt !== null} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold">{name}</p>
                <p className="text-sm text-muc-nhat">
                  {earnedAt
                    ? `Được ngày ${dateOf(earnedAt)}`
                    : need > 1
                      ? `${how}, còn ${need - done} ${unit}`
                      : how}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
