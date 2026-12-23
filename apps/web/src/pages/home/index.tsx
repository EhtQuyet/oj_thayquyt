import { Button } from "@thayquyt/ui";
import { Link } from "react-router";
import { Band } from "../../band.tsx";
import { deskHome } from "../../desk-nav.tsx";
import { api } from "../../lib/api.ts";
import { useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
import { Homework } from "../learn/dashboard.tsx";
import { BugCabinet } from "./bug-cabinet.tsx";
import { GuestHero, StaffHero, StudentHero } from "./heroes.tsx";
import { JudgeMachine } from "./judge-machine.tsx";
import { LEVEL_CONTENT } from "./samples.tsx";

const STAGES = [
  { name: "Lưu code", text: "Bài được lưu trước khi chấm. Máy chấm có hỏng thì bài vẫn còn." },
  { name: "Xếp hàng", text: "Cả lớp nộp cùng lúc thì chấm lần lượt, không ai bị rớt." },
  { name: "Vào phòng kín", text: "Code chạy trong hộp cách ly: không có mạng, có giới hạn giờ." },
  { name: "Thử từng test", text: "Máy đưa dữ liệu vào và so kết quả in ra với đáp án." },
  { name: "In phiếu", text: "Đúng bao nhiêu test, sai kiểu gì, nên xem lại chỗ nào." },
];

export function HomePage() {
  const session = useSession();
  const user = session.status === "user" ? session.user : null;
  const student = user !== null && deskHome(user.roles) === null;
  return (
    <>
      {!user && session.status !== "loading" && <GuestHero />}
      {session.status === "loading" && <Band className="tq-dem min-h-104">{null}</Band>}
      {user && student && <StudentHero name={user.displayName} />}
      {user && !student && <StaffHero name={user.displayName} roles={user.roles} />}

      {student && <Homework />}
      <BugCabinet />
      {user && (
        <section
          aria-labelledby="thu-may"
          className="grid gap-x-14 gap-y-6 pt-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
        >
          <div>
            <h2 id="thu-may" className="text-3xl sm:text-4xl">
              Thử bắt một con
            </h2>
            <p className="mt-3 max-w-prose">
              Bốn bản code của cùng một bài, ba bản có bọ. Chạy từng dòng để thấy nó làm gì, rồi nộp
              thử xem máy chấm bắt được ở test nào.
            </p>
          </div>
          <JudgeMachine />
        </section>
      )}

      {!student && (
        <section aria-labelledby="cap-hoc" className="pt-16">
          <h2 id="cap-hoc" className="text-3xl sm:text-4xl">
            Em đang học cấp nào?
          </h2>
          <EducationLevels />
        </section>
      )}

      <section aria-labelledby="ben-trong" className="pt-16">
        <h2 id="ben-trong" className="text-3xl sm:text-4xl">
          Bấm Nộp bài rồi thì sao?
        </h2>
        <ol className="tq-day mt-8">
          {STAGES.map(({ name, text }) => (
            <li key={name}>
              <h3 className="text-lg">{name}</h3>
              <p className="mt-1 text-muc-nhat">{text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-6">
          Muốn nộp thật thì <Link to="/luyen-tap">chọn một bài ở Luyện tập</Link>.
        </p>
      </section>
    </>
  );
}

function EducationLevels() {
  const { state, retry } = useLoad(api.educationLevels);

  if (state.status === "loading") {
    return (
      <p role="status" className="py-8 text-muc-nhat">
        Đang tải danh sách cấp học
      </p>
    );
  }
  if (state.status === "error") {
    return (
      <div role="alert" className="py-6">
        <p className="mb-4">Chưa tải được danh sách cấp học. Kiểm tra mạng rồi thử lại.</p>
        <Button variant="secondary" onClick={retry}>
          Tải lại
        </Button>
      </div>
    );
  }
  if (state.data.length === 0) return <p className="py-8">Chưa có chương trình nào được mở.</p>;

  return (
    <ul className="mt-4">
      {state.data.map(({ id, code, name }) => (
        <li
          key={id}
          className="grid gap-x-14 gap-y-5 border-b border-ke py-8 last:border-b-0 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
        >
          <div>
            <h3 className="text-2xl">{name}</h3>
            <p className="mt-2 max-w-prose">{LEVEL_CONTENT[code]?.does}</p>
          </div>
          <div className="min-w-0">{LEVEL_CONTENT[code]?.sample}</div>
        </li>
      ))}
    </ul>
  );
}
