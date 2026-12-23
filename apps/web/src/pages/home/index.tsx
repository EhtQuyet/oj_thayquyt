import { Button } from "@thayquyt/ui";
import { Link } from "react-router";
import { api } from "../../lib/api.ts";
import { useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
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
  return (
    <>
      <section className="tq-dem tq-tran">
        <div className="grid gap-x-14 gap-y-10 pt-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:pt-14">
          <div className="lg:self-center lg:pb-14">
            <h1 className="text-5xl sm:text-6xl">
              <span className="block">Viết code,</span> <span className="block">nộp thử,</span>{" "}
              <span className="block text-quyt">bắt bọ</span>
            </h1>
            <p className="mt-6 max-w-prose text-lg">
              ThayQuyt là chỗ học Scratch, C++ và Python miễn phí cho học sinh từ tiểu học tới THPT.
              Code sai thì có một con bọ ló ra và chỉ chỗ để em sửa.
            </p>
            {session.status !== "user" && (
              <Link to="/dang-ky" className="tq-nut mt-8 border-vien text-muc no-underline">
                Tạo tài khoản
              </Link>
            )}
          </div>
          <JudgeMachine />
        </div>
      </section>

      <section aria-labelledby="cap-hoc" className="pt-14">
        <h2 id="cap-hoc" className="text-3xl">
          Em đang học cấp nào?
        </h2>
        <EducationLevels />
      </section>

      <section aria-labelledby="ben-trong" className="pt-14">
        <h2 id="ben-trong" className="text-3xl">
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
        <p className="mt-8 max-w-prose text-sm text-muc-nhat">
          Máy chấm này đang được lắp. Bản ở đầu trang là mô phỏng để em thử trước.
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
