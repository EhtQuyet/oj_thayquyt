import {
  DAILY_TASKS,
  JOURNEY_REGIONS,
  type JourneyRegion,
  type JourneyWorld,
  regionOf,
} from "@thayquyt/contracts";
import { Dialog, JOURNEY_ART, PET_ART } from "@thayquyt/ui";
import { useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router";
import { regionArt } from "../../lib/journey-look.ts";
import { journey, pets } from "../../lib/library.ts";
import { petImage } from "../../lib/pet-look.ts";
import { useSession } from "../../lib/session.ts";
import { journeyPath, subjectInfo, subjectName } from "../../lib/subjects.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { PrimaryLink } from "../../primary-link.tsx";
import { GameBar, Pill } from "./screen.tsx";

type Chapter = JourneyWorld[number];
const inRegion = (world: JourneyWorld, region: JourneyRegion) =>
  world.filter((c) => regionOf(c.subject).code === region.code);
const chapterPath = ({ id, subject }: Chapter) => `${journeyPath(subject)}?chang=${id}`;
const GRADES: Record<string, [number, number]> = {
  "tieu-hoc": [1, 5],
  thcs: [6, 9],
  thpt: [10, 12],
};
/** Chặng nên đi tiếp: đang dở trước, rồi tới chặng mới đầu tiên. */
const nextOf = (world: JourneyWorld) =>
  world.find((c) => c.passed > 0 && !c.won) ?? world.find((c) => !c.won);
const stateOf = (c: Chapter) =>
  c.won ? "Đã có tinh thể" : c.passed > 0 ? `Qua ${c.passed} trên ${c.levels} ải` : "Chưa đi";

/** Màn mở đầu của game: bản đồ sáu vùng đất, gom chặng của mọi môn đang mở. */
export function WorldPage() {
  const { state, retry } = useLoad(journey.world);
  const world =
    state.status === "ready" ? state.data.filter((c) => subjectInfo(c.subject)?.open) : [];
  const open = world.filter((c) => c.open);
  const session = useSession();
  const level = session.status === "user" ? session.user.student?.educationLevel.code : undefined;
  const [from, to] = GRADES[level ?? ""] ?? [1, 12];
  const fit = open.filter((c) => c.grade >= from && c.grade <= to);
  return (
    <>
      <title>Hành trình chinh phục kiến thức - ThayQuyt</title>
      <GameBar
        floating
        title={<img src={JOURNEY_ART.logo} alt="Hành trình chinh phục kiến thức" />}
      >
        {state.status === "ready" && (
          <Pill image={regionArt("english").crystal} name="Tinh thể">
            {`${open.filter((c) => c.won).length}/${open.length}`}
          </Pill>
        )}
      </GameBar>
      <LoadView state={state} retry={retry} what="bản đồ thế giới" page>
        {() => <WorldMap world={world} next={nextOf(fit) ?? nextOf(open) ?? nextOf(world)} />}
      </LoadView>
    </>
  );
}

function WorldMap({ world, next }: { world: JourneyWorld; next: Chapter | undefined }) {
  const [params, setParams] = useSearchParams();
  const picked = JOURNEY_REGIONS.find((r) => r.code === params.get("vung"));
  const here = next && regionOf(next.subject).code;
  const map = useRef<HTMLUListElement>(null);
  // Màn hẹp chỉ thấy một phần bản đồ: mở ra ở đúng vùng em đang đi.
  useEffect(() => {
    map.current
      ?.querySelector(`[data-vung="${here ?? "literature"}"]`)
      ?.scrollIntoView?.({ inline: "center", block: "center" });
  }, [here]);
  return (
    <>
      <div className="tq-the-gioi" tabIndex={0} role="region" aria-label="Bản đồ, kéo để xem hết">
        <div>
          <img src={JOURNEY_ART.world} alt="" width={2560} height={1440} />
          <ul ref={map}>
            {JOURNEY_REGIONS.map((region) => (
              <Sign
                key={region.code}
                region={region}
                chapters={inRegion(world, region)}
                here={region.code === here}
              />
            ))}
          </ul>
        </div>
      </div>
      <div className="tq-game-day">
        <PetLink />
        <div className="tq-game-tiep">
          {next ? (
            <>
              <div className="min-w-0 flex-1">
                <p className="font-semibold wrap-anywhere">
                  {next.title} lớp {next.grade}
                </p>
                <p className="text-sm text-muc-nhat">
                  {subjectName(next.subject)}. {stateOf(next)}
                </p>
              </div>
              <PrimaryLink to={chapterPath(next)}>
                {next.passed > 0 ? "Đi tiếp" : "Lên đường"}
              </PrimaryLink>
            </>
          ) : world.length > 0 ? (
            <p>Em đã lấy đủ tinh thể. Bấm vào một vùng để chơi lại.</p>
          ) : (
            <p>
              Các vùng đất chưa mở chặng nào. Thầy cô mở chặng đầu tiên là em lên đường được ngay.
            </p>
          )}
        </div>
      </div>
      {picked && (
        <Dialog
          title={picked.name}
          onClose={() => setParams({}, { replace: true, preventScrollReset: true })}
        >
          <Region region={picked} chapters={inRegion(world, picked)} />
        </Dialog>
      )}
    </>
  );
}

/** Lối vào nhà thú cưng, báo luôn có thưởng đang chờ nhận. Chưa đọc được thì vẫn vào được. */
function PetLink() {
  const { state } = useLoad(pets.home);
  const home = state.status === "ready" ? state.data : null;
  const pet = home?.pets.find((p) => p.active);
  const waiting = home?.tasks.some((t) => !t.claimed && t.done >= DAILY_TASKS[t.task].need);
  return (
    <Link to="/hanh-trinh/thu-cung" className="tq-game-thu">
      <img src={pet ? petImage(pet) : PET_ART.cat[0]} alt="" width={64} height={64} />
      <span>
        <b>{pet?.name ?? "Thú cưng"}</b>
        <span>
          {waiting
            ? "Có thưởng chờ em nhận"
            : home?.pets.length === 0
              ? "Chọn quả trứng đầu tiên"
              : "Nhiệm vụ hôm nay"}
        </span>
      </span>
    </Link>
  );
}

/** Biển tên trên bản đồ, bấm vào thì mở danh sách chặng của vùng. */
function Sign({
  region,
  chapters,
  here,
}: {
  region: JourneyRegion;
  chapters: JourneyWorld;
  here: boolean;
}) {
  const open = chapters.filter((c) => c.open);
  return (
    <li data-vung={region.code}>
      {here && <img src={JOURNEY_ART.quytWalk} alt="Em đang ở đây" width={84} height={84} />}
      {chapters.length > 0 ? (
        <Link to={`?vung=${region.code}`} preventScrollReset>
          <b>{region.name}</b>
          <span>
            {open.length > 0
              ? `${open.filter((c) => c.won).length} trên ${open.length} tinh thể`
              : "Chỉ thầy cô thấy"}
          </span>
        </Link>
      ) : (
        <p>
          <b>{region.name}</b>
          <span>Chưa mở</span>
        </p>
      )}
    </li>
  );
}

function Region({ region, chapters }: { region: JourneyRegion; chapters: JourneyWorld }) {
  const { guardian, crystal } = regionArt(region.code);
  return (
    <>
      <div className="flex items-center gap-4">
        <img src={guardian} alt="" width={112} height={112} className="object-contain" />
        <p>
          <b>{region.guardian}</b> canh giữ vùng này. Thắng Thần Hộ Môn của mỗi chặng thì được một
          tinh thể.
        </p>
      </div>
      <ul className="mt-4 grid gap-1">
        {chapters.map((c) => (
          <li key={c.id}>
            <Link to={chapterPath(c)} className="tq-dong-tinh-the" data-mo={!c.won || undefined}>
              <img src={crystal} alt="" width={28} height={34} />
              <span className="min-w-0 flex-1">
                <b className="wrap-anywhere">
                  {c.title} lớp {c.grade}
                </b>
                <span>
                  {subjectName(c.subject)}. {c.open ? stateOf(c) : "Học sinh chưa thấy"}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
