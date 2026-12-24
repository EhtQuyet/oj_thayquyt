import { Art, Button } from "@thayquyt/ui";
import { Link } from "react-router";
import { Band } from "../../band.tsx";
import { deskHome } from "../../desk-nav.tsx";
import { api } from "../../lib/api.ts";
import { type Section, SECTIONS } from "../../lib/khu.ts";
import { useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
import { Homework } from "../learn/dashboard.tsx";
import { ErrorCabinet } from "./error-cabinet.tsx";
import { GuestHero, StaffHero, StudentHero } from "./heroes.tsx";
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
  const guest = user === null && session.status !== "loading";
  return (
    <>
      {guest && <GuestHero />}
      {session.status === "loading" && <Band className="tq-dem min-h-104">{null}</Band>}
      {user && student && <StudentHero name={user.displayName} />}
      {user && !student && <StaffHero name={user.displayName} roles={user.roles} />}

      {session.status !== "loading" && <Doors guest={guest} student={student} />}
      {student && (
        <div className="mt-6">
          <Homework />
        </div>
      )}

      {guest && (
        <>
          <section aria-labelledby="cap-hoc" className="pt-14">
            <h2 id="cap-hoc" className="text-3xl sm:text-4xl">
              Em đang học cấp nào?
            </h2>
            <EducationLevels />
          </section>
          <ErrorCabinet />
          <section aria-labelledby="ben-trong" className="pt-14">
            <h2 id="ben-trong" className="text-3xl sm:text-4xl">
              Bấm Nộp bài rồi thì sao?
            </h2>
            <ol className="tq-khung tq-day mt-5 p-6 lg:p-8">
              {STAGES.map(({ name, text }) => (
                <li key={name}>
                  <h3 className="text-lg">{name}</h3>
                  <p className="mt-1 text-muc-nhat">{text}</p>
                </li>
              ))}
            </ol>
            <p className="mt-5">
              Muốn nộp thật thì <Link to="/luyen-tap">chọn một bài ở Luyện tập</Link>.
            </p>
          </section>
        </>
      )}
    </>
  );
}

const DOORS: { to: string; section: Section; name: string; text: string }[] = [
  { to: "/khoa-hoc", section: "khoa-hoc", name: "Khoá học", text: "Học theo từng bài, miễn phí" },
  { to: "/luyen-tap", section: "luyen-tap", name: "Luyện tập", text: "Viết code, máy chấm ngay" },
  { to: "/scratch", section: "scratch", name: "Scratch", text: "Tự làm trò chơi, phim hoạt hình" },
  {
    to: "/thanh-tich/bang-xep-hang",
    section: "xep-hang",
    name: "Xếp hạng",
    text: "Bục tuần này đang có ai",
  },
];

/**
 * Lối vào các khu, mỗi lối một màu và một hình giống hệt đầu trang bên trong. Khách chưa xem được
 * xếp hạng; học sinh ở màn hẹp đã có các mục này ở thanh dưới nên nhường chỗ cho bài cần nộp.
 */
function Doors({ guest, student }: { guest: boolean; student: boolean }) {
  const doors = guest ? DOORS.filter((d) => d.section !== "xep-hang") : DOORS;
  return (
    <nav
      aria-label="Các khu"
      className={`mt-5 grid gap-4 ${guest ? "md:grid-cols-3" : "sm:grid-cols-2 xl:grid-cols-4"} ${student ? "max-lg:hidden" : ""}`}
    >
      {doors.map(({ to, section, name, text }) => (
        <Link key={to} to={to} data-khu={section} className="tq-cua">
          <span className="min-w-0">
            <span className="block font-tieu text-xl font-bold">{name}</span>
            <span className="block">{text}</span>
          </span>
          <Art name={SECTIONS[section].art} size={64} />
        </Link>
      ))}
    </nav>
  );
}

const LEVEL_SECTIONS: Record<string, Section> = {
  "tieu-hoc": "scratch",
  thcs: "luyen-tap",
  thpt: "dang-hoc",
};

function EducationLevels() {
  const { state, retry } = useLoad(api.educationLevels);

  if (state.status === "loading") {
    return (
      <p role="status" className="tq-cho">
        Đang tải danh sách cấp học
      </p>
    );
  }
  if (state.status === "error") {
    return (
      <div role="alert" className="tq-khung mt-5 p-6">
        <p className="mb-4">Chưa tải được danh sách cấp học. Kiểm tra mạng rồi thử lại.</p>
        <Button variant="secondary" onClick={retry}>
          Tải lại
        </Button>
      </div>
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
          <div className="bg-khu p-5 text-(--tren-quyt)">
            <h3 className="text-2xl">
              <Link to={`/khoa-hoc?level=${code}`} className="text-inherit">
                {name}
              </Link>
            </h3>
            <p className="mt-1">{LEVEL_CONTENT[code]?.does}</p>
          </div>
          <div className="flex flex-1 flex-col justify-center p-4">
            {LEVEL_CONTENT[code]?.sample}
          </div>
        </li>
      ))}
    </ul>
  );
}
