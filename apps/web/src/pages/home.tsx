import { Button } from "@thayquyt/ui";
import { api } from "../lib/api.ts";
import { useLoad } from "../lib/use-load.ts";
import { JudgeDemo } from "./judge-demo.tsx";

const LEVEL_CONTENT: Record<string, { does: string; sample: string }> = {
  "tieu-hoc": {
    does: "Kéo thả khối lệnh Scratch để làm trò chơi và truyện kể của riêng em.",
    sample: "Bài mẫu: cho chú mèo chạy theo phím mũi tên",
  },
  thcs: {
    does: "Viết C++ và Python, nộp bài cho máy chấm, luyện dần tới đề học sinh giỏi.",
    sample: "Bài mẫu: đếm số chữ số của n",
  },
  thpt: {
    does: "Học theo chương trình Tin học, thực hành lập trình và ôn thi tốt nghiệp.",
    sample: "Bài mẫu: tìm kiếm nhị phân trên dãy đã sắp xếp",
  },
};

export function HomePage() {
  return (
    <>
      <section className="grid gap-x-12 gap-y-8 py-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:py-16">
        <div>
          <h1 className="text-4xl sm:text-5xl">Viết code, nộp thử, bắt bọ</h1>
          <p className="mt-5 max-w-prose text-lg">
            ThayQuyt là chỗ học Scratch, C++ và Python miễn phí cho học sinh từ tiểu học tới THPT.
            Code sai thì có một con bọ ló ra và chỉ chỗ để em sửa.
          </p>
        </div>
        <JudgeDemo />
      </section>
      <section aria-labelledby="cap-hoc" className="border-t-2 border-muc pt-8">
        <h2 id="cap-hoc" className="text-2xl">
          Em đang học cấp nào?
        </h2>
        <EducationLevels />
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
    <ul className="mt-2">
      {state.data.map(({ id, code, name }) => (
        <li
          key={id}
          className="grid gap-x-8 gap-y-1 border-b border-ke py-6 md:grid-cols-[10rem_minmax(0,1fr)_minmax(0,1fr)] md:items-baseline"
        >
          <h3 className="text-2xl">{name}</h3>
          <p>{LEVEL_CONTENT[code]?.does}</p>
          <p className="text-muc-nhat">{LEVEL_CONTENT[code]?.sample}</p>
        </li>
      ))}
    </ul>
  );
}
