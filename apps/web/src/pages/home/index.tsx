import type { Me } from "@thayquyt/contracts";
import { Link } from "react-router";
import { deskHome } from "../../desk-nav.tsx";
import { api } from "../../lib/api.ts";
import { community } from "../../lib/community.ts";
import type { Section } from "../../lib/khu.ts";
import { progress } from "../../lib/progress.ts";
import { useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { Panel } from "../../panel.tsx";
import { Homework } from "../learn/dashboard.tsx";
import { PostList } from "../posts/parts.tsx";
import { ErrorCabinet } from "./error-cabinet.tsx";
import { GuestHero, StaffHero } from "./heroes.tsx";
import { LEVEL_CONTENT } from "./samples.tsx";
import { ChallengePanel, ContestPanel, RecentPanel, TopPanel } from "./side.tsx";
import { Missions, Today } from "./today.tsx";

export function HomePage() {
  const session = useSession();
  if (session.status === "loading") return <div className="min-h-dvh" />;
  if (session.status !== "user") return <GuestHome />;
  const { user } = session;
  if (deskHome(user.roles) === null) return <StudentHome user={user} />;
  return (
    <>
      <StaffHero name={user.displayName} roles={user.roles} />
      <div className="tq-hai-cot">
        <Feed />
        <aside>
          <ContestPanel />
          <TopPanel />
          <RecentPanel />
        </aside>
      </div>
    </>
  );
}

/** Việc của em ở trên và bên trái; thi cử, xếp hạng và lời các bạn ở cột phụ. */
function StudentHome({ user }: { user: Me }) {
  const { state } = useLoad(progress.mine);
  const mine = state.status === "ready" ? state.data : null;
  return (
    <>
      <Today user={user} mine={mine} />
      <div className="tq-hai-cot">
        <div>
          <Homework />
          {mine && <Missions list={mine.missions} />}
          <Feed />
        </div>
        <aside>
          <ChallengePanel />
          <ContestPanel />
          <TopPanel />
          <RecentPanel />
        </aside>
      </div>
    </>
  );
}

function GuestHome() {
  return (
    <>
      <GuestHero />
      <div className="tq-hai-cot">
        <Feed />
        <aside>
          <ContestPanel />
          <Panel title="Có tài khoản thì được gì">
            <ul>
              <li>Nộp bài và xem kết quả từng test</li>
              <li>Thi contest, có rating và bảng xếp hạng</li>
              <li>Mục tiêu mỗi ngày, nhiệm vụ tuần và tháng</li>
              <li>Hỏi bài, bình luận bằng biệt danh</li>
            </ul>
          </Panel>
        </aside>
      </div>
      <section aria-labelledby="cap-hoc" className="pt-14">
        <h2 id="cap-hoc" className="text-3xl">
          Em đang học cấp nào?
        </h2>
        <EducationLevels />
      </section>
      <ErrorCabinet />
    </>
  );
}

const POSTS_SHOWN = 5;
const newest = () => community.posts(new URLSearchParams());

function Feed() {
  const { state, retry } = useLoad(newest);
  return (
    <Panel title="Bảng tin" more={{ to: "/bang-tin", label: "Tất cả bài" }}>
      <LoadView state={state} retry={retry} what="bảng tin">
        {({ data }) =>
          data.length === 0 ? (
            <p className="px-5 py-4 text-muc-nhat">Chưa có bài viết nào.</p>
          ) : (
            <PostList items={data.slice(0, POSTS_SHOWN)} />
          )
        }
      </LoadView>
    </Panel>
  );
}

const LEVEL_SECTIONS: Record<string, Section> = {
  "tieu-hoc": "scratch",
  thcs: "luyen-tap",
  thpt: "dang-hoc",
};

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
        <li
          key={id}
          data-khu={LEVEL_SECTIONS[code] ?? "chung"}
          className="tq-khung flex min-w-0 flex-col overflow-clip"
        >
          <div className="border-b border-ke p-5">
            <h3 className="text-xl">
              <Link to={`/khoa-hoc?level=${code}`} className="no-underline hover:underline">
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
