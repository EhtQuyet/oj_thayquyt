import { CODING_SUBJECT, type Me, type PetHome } from "@thayquyt/contracts";
import { ART, GAME_ART } from "@thayquyt/ui";
import { useState } from "react";
import { Link } from "react-router";
import { deskHome } from "../../desk-nav.tsx";
import { achievements } from "../../lib/achievements.ts";
import { api } from "../../lib/api.ts";
import { isTeacher } from "../../lib/classes.ts";
import { community } from "../../lib/community.ts";
import { judging } from "../../lib/judging.ts";
import { pets } from "../../lib/library.ts";
import { progress } from "../../lib/progress.ts";
import { useSession } from "../../lib/session.ts";
import { type LoadState, useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { Book } from "../catalog/index.tsx";
import { Panel } from "../../panel.tsx";
import { Loading } from "../../loading.tsx";
import { Homework } from "../learn/homework.tsx";
import { PostRows } from "../posts/parts.tsx";
import { ReviewStrip } from "../subjects/review-strip.tsx";
import { Calendar } from "./calendar.tsx";
import { ErrorCabinet } from "./error-cabinet.tsx";
import { GuestHero, StaffHero } from "./heroes.tsx";
import { Quests } from "./quests.tsx";
import { Badges, JourneyBand } from "./rewards.tsx";
import { LEVEL_CONTENT } from "./samples.tsx";
import { RecentPanel, TopPanel } from "./side.tsx";
import { Teaching } from "./teaching.tsx";
import { Activity, Solve, Study, Suggested, Welcome } from "./today.tsx";
import { Tree } from "./tree.tsx";

/** Trang chủ của môn Tin học. */
export function HomePage() {
  const session = useSession();
  if (session.status === "loading") return <Loading page>Đang tải</Loading>;
  if (session.status !== "user") return <GuestHome />;
  const { user } = session;
  if (deskHome(user.roles) === null) return <StudentHome user={user} />;
  return <StaffHome user={user} />;
}

const nextProblem = () => judging.next();
const ready = <T,>(state: LoadState<T>) => (state.status === "ready" ? state.data : null);

/** Từ trên xuống: học tiếp và cây của em, nhiệm vụ, việc gần hạn, game, phần thưởng, sau cùng là tin. */
function StudentHome({ user }: { user: Me }) {
  const mine = ready(useLoad(progress.mine).state);
  const points = ready(useLoad(achievements.mine).state);
  const tried = ready(useLoad(judging.tried).state);
  const { state: next } = useLoad(nextProblem);
  const problem = ready(next);
  const loaded = ready(useLoad(pets.home).state);
  /** Nhà thú cưng sau khi nhận xu của nhiệm vụ. */
  const [changed, setChanged] = useState<PetHome | null>(null);
  const home = changed ?? loaded;
  return (
    <>
      <title>Tin học - ThayQuyt</title>
      <Welcome
        user={user}
        mine={mine}
        points={points}
        solved={tried && tried.filter((p) => p.solved).length}
      />
      <div className="tq-hang-chinh">
        <Study />
        {mine && <Tree initial={mine} />}
      </div>
      <ReviewStrip subject={CODING_SUBJECT} onlyDue />
      {mine && <Quests list={mine.missions} home={home} onHome={setChanged} />}
      <div className="tq-viec-hoc">
        <Homework subject={CODING_SUBJECT} limit={3} />
        <Calendar student limit={3} />
        <Solve next={next} />
      </div>
      <JourneyBand home={home} />
      <div className="tq-hang-doi">
        {problem && tried && <Suggested next={problem} tried={tried} />}
        {points && points.badges.length > 0 && <Badges list={points.badges} />}
        <TopPanel />
        {points && <Activity entries={points.recent} />}
      </div>
      <div className="tq-hang-doi">
        <NewsList />
        <RecentPanel limit={3} />
      </div>
    </>
  );
}

/** Thầy cô: việc đang chờ, lớp và lịch dạy trước. Người soạn không dạy lớp nào thì thấy lịch thi. */
function StaffHome({ user }: { user: Me }) {
  return (
    <>
      <title>Tin học - ThayQuyt</title>
      <StaffHero name={user.displayName} roles={user.roles} />
      {isTeacher(user.roles) ? (
        <>
          <Teaching />
          <div className="tq-hang-doi">
            <TopPanel />
            <RecentPanel limit={4} />
          </div>
          <div className="tq-hang-doi">
            <NewsList />
          </div>
        </>
      ) : (
        <>
          <div className="tq-hang-doi">
            <TopPanel />
            <div>
              <Calendar limit={2} />
              <NewsList />
            </div>
          </div>
          <div className="tq-hang-doi">
            <RecentPanel limit={3} />
          </div>
        </>
      )}
    </>
  );
}

const SHELF = 3;
const openCourses = () => api.courses(new URLSearchParams({ subject: CODING_SUBJECT }));

/** Vài khoá thật đang mở. Chưa có khoá nào thì không chiếm chỗ. */
function OpenCourses() {
  const { state } = useLoad(openCourses);
  if (state.status !== "ready" || state.data.data.length === 0) return null;
  return (
    <section aria-labelledby="khoa-mo" className="pt-12">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 id="khoa-mo" className="text-2xl sm:text-3xl">
          Khoá học đang mở
        </h2>
        <ActionLink icon="book" to="/tin-hoc/khoa-hoc">
          Tất cả khoá học
        </ActionLink>
      </div>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {state.data.data.slice(0, SHELF).map((course) => (
          <Book key={course.slug} course={course} mine={undefined} />
        ))}
      </ul>
    </section>
  );
}

function GuestHome() {
  return (
    <>
      <title>Tin học - ThayQuyt</title>
      <GuestHero />
      <OpenCourses />
      <section aria-labelledby="cap-hoc" className="pt-12">
        <h2 id="cap-hoc" className="text-2xl sm:text-3xl">
          Em đang học cấp nào?
        </h2>
        <EducationLevels />
      </section>
      <ErrorCabinet />
      <section aria-labelledby="co-tai-khoan" className="pt-12">
        <h2 id="co-tai-khoan" className="text-2xl sm:text-3xl">
          Có tài khoản thì được gì?
        </h2>
        <ul className="tq-loi-ich">
          {PERKS.map(({ image, name, text }) => (
            <li key={name}>
              <img src={image} alt="" loading="lazy" />
              <div>
                <h3>{name}</h3>
                <p className="text-muc-nhat">{text}</p>
              </div>
            </li>
          ))}
        </ul>
        <JourneyBand />
      </section>
      <div className="tq-hang-doi">
        <Calendar guest />
      </div>
      <div className="tq-hang-doi">
        <NewsList />
      </div>
    </>
  );
}

const PERKS = [
  {
    image: GAME_ART.tree6,
    name: "Một cây quýt của riêng em",
    text: "Ngày nào có học thì cây lớn thêm, từ hạt tới lúc chín quả.",
  },
  {
    image: ART.cup,
    name: "Huy hiệu, cấp và bảng xếp hạng",
    text: "Học xong bài, giải đúng bài code thì được XP. Thi contest thì có rating.",
  },
  {
    image: ART.basket,
    name: "Nhiệm vụ mỗi ngày",
    text: "Mục tiêu nhỏ hôm nay, mốc thưởng theo tuần và theo tháng.",
  },
];

const POSTS_SHOWN = 3;
const newest = () => community.posts(new URLSearchParams());

/** Vài bài mới nhất của bảng tin, chỉ tên bài. */
function NewsList() {
  const { state, retry } = useLoad(newest);
  return (
    <Panel icon="news" title="Bảng tin" more={{ to: "/tin-hoc/bang-tin", label: "Tất cả bài" }}>
      <LoadView state={state} retry={retry} what="bảng tin">
        {({ data }) => <PostRows items={data.slice(0, POSTS_SHOWN)} />}
      </LoadView>
    </Panel>
  );
}

function EducationLevels() {
  const { state, retry } = useLoad(api.educationLevels);

  if (state.status !== "ready") {
    return (
      <LoadView state={state} retry={retry} what="danh sách cấp học">
        {() => null}
      </LoadView>
    );
  }
  if (state.data.length === 0) return <p className="py-8">Chưa có chương trình nào được mở.</p>;

  return (
    <ul className="mt-5 grid gap-5 lg:grid-cols-3">
      {state.data.map(({ id, code, name }) => (
        <li key={id} className="tq-khung flex min-w-0 flex-col overflow-clip">
          <div className="border-b border-ke p-5">
            <h3 className="text-xl">
              <Link to={`/tin-hoc/khoa-hoc?level=${code}`} className="no-underline hover:underline">
                {name}
              </Link>
            </h3>
            <p className="mt-1 text-muc-nhat">{LEVEL_CONTENT[code]?.does}</p>
          </div>
          <div className="flex flex-1 flex-col justify-center p-4">
            {LEVEL_CONTENT[code]?.sample}
          </div>
        </li>
      ))}
    </ul>
  );
}
