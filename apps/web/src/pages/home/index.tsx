import { CODING_SUBJECT, type Me } from "@thayquyt/contracts";
import { Link } from "react-router";
import { deskHome } from "../../desk-nav.tsx";
import { achievements } from "../../lib/achievements.ts";
import { api } from "../../lib/api.ts";
import { community } from "../../lib/community.ts";
import { judging } from "../../lib/judging.ts";
import { progress } from "../../lib/progress.ts";
import { useSession } from "../../lib/session.ts";
import { type LoadState, useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { Book } from "../catalog/index.tsx";
import { Panel } from "../../panel.tsx";
import { Loading } from "../../loading.tsx";
import { Homework } from "../learn/homework.tsx";
import { PostList } from "../posts/parts.tsx";
import { ReviewStrip } from "../subjects/review-strip.tsx";
import { ErrorCabinet } from "./error-cabinet.tsx";
import { GuestHero, StaffHero } from "./heroes.tsx";
import { LEVEL_CONTENT } from "./samples.tsx";
import { ContestPanel, RecentPanel, TopPanel } from "./side.tsx";
import { Activity, Goal, Missions, Solve, Study, Suggested, Welcome } from "./today.tsx";

/** Trang chủ của môn Tin học. */
export function HomePage() {
  const session = useSession();
  if (session.status === "loading") return <Loading page>Đang tải</Loading>;
  if (session.status !== "user") return <GuestHome />;
  const { user } = session;
  if (deskHome(user.roles) === null) return <StudentHome user={user} />;
  return (
    <>
      <title>Tin học - ThayQuyt</title>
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

const nextProblem = () => judging.next();
const ready = <T,>(state: LoadState<T>) => (state.status === "ready" ? state.data : null);

/** Từ trên xuống: em đang tới đâu, học tiếp và bài phải nộp, rồi mới tới gợi ý và tin tức. */
function StudentHome({ user }: { user: Me }) {
  const mine = ready(useLoad(progress.mine).state);
  const points = ready(useLoad(achievements.mine).state);
  const tried = ready(useLoad(judging.tried).state);
  const { state: next } = useLoad(nextProblem);
  const problem = ready(next);
  return (
    <>
      <title>Tin học - ThayQuyt</title>
      <Welcome
        user={user}
        mine={mine}
        points={points}
        solved={tried && tried.filter((p) => p.solved).length}
      />
      <ReviewStrip subject={CODING_SUBJECT} onlyDue />
      {/* Có bài cần nộp thì nó đứng cột phải, cao bằng hai ô bên trái; không có thì hai ô đứng ngang hàng. */}
      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <Study />
        <Homework subject={CODING_SUBJECT} className="md:row-span-2" />
        <Solve next={next} />
      </div>
      <div className="tq-hai-cot">
        <div>
          {problem && tried && <Suggested next={problem} tried={tried} />}
          {points && <Activity entries={points.recent} />}
          {mine && <Missions list={mine.missions} />}
          <Feed compact />
        </div>
        <aside>
          {mine && <Goal initial={mine} />}
          <ContestPanel />
          <TopPanel />
          <RecentPanel />
        </aside>
      </div>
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
      <div className="pt-7">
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
      </div>
      <ErrorCabinet />
    </>
  );
}

const POSTS_SHOWN = 5;
const COMPACT_SHOWN = 3;
const newest = () => community.posts(new URLSearchParams());

/** `compact`: vài tin gọn, không ảnh bìa lớn. */
function Feed({ compact = false }: { compact?: boolean }) {
  const { state, retry } = useLoad(newest);
  return (
    <Panel title="Bảng tin" more={{ to: "/tin-hoc/bang-tin", label: "Tất cả bài" }}>
      <LoadView state={state} retry={retry} what="bảng tin">
        {({ data }) =>
          data.length === 0 ? (
            <p className="px-5 py-4 text-muc-nhat">Chưa có bài viết nào.</p>
          ) : (
            <PostList
              compact={compact}
              items={data.slice(0, compact ? COMPACT_SHOWN : POSTS_SHOWN)}
            />
          )
        }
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
