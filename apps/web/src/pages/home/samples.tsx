import { CodeLines } from "@thayquyt/ui";
import type { ReactNode } from "react";

function ScratchSample() {
  return (
    <div className="tq-khung o-ly p-6">
      <ul className="tq-khoi" aria-label="Các khối lệnh Scratch">
        <li className="bg-[var(--manh-mo-dau)]">khi bấm phím mũi tên phải</li>
        <li className="bg-[var(--manh-video)]">
          lặp lại <b>10</b> lần
          <ul>
            <li className="bg-[var(--manh-chu)]">
              di chuyển <b>10</b> bước
            </li>
          </ul>
        </li>
        <li className="bg-[var(--manh-mo-dau)]">
          nói <b>Bắt được rồi</b>
        </li>
      </ul>
    </div>
  );
}

function CodeSample() {
  return (
    <div className="tq-dem tq-khung">
      <CodeLines
        code={`int uocChungLonNhat(int a, int b) {
  while (b > 0) {
    int du = a % b;
    a = b;
    b = du;
  }
  return a;
}`}
      />
      <dl className="flex flex-wrap gap-x-8 border-t-3 border-ke px-5 py-2">
        <div className="flex gap-2">
          <dt className="text-muc-nhat">vào</dt>
          <dd>48 18</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-muc-nhat">ra</dt>
          <dd>6</dd>
        </div>
      </dl>
    </div>
  );
}

const SORTED = [3, 8, 12, 19, 27, 31, 45];
const ROUNDS = [
  { left: 0, right: 6 },
  { left: 4, right: 6 },
];

function BinarySearchSample() {
  return (
    <div className="tq-khung p-6">
      <p className="mb-4">Tìm 31 trong dãy đã sắp xếp:</p>
      <ol className="grid gap-4">
        {ROUNDS.map(({ left, right }, i) => {
          const middle = (left + right) / 2;
          return (
            <li key={left}>
              <div aria-hidden="true" className="grid grid-cols-7">
                {SORTED.map((value, at) => (
                  <span
                    key={value}
                    className={`-ml-[3px] grid h-11 place-items-center border-3 ${
                      at === middle
                        ? "border-muc bg-nang"
                        : at < left || at > right
                          ? "border-ke text-muc-nhat line-through"
                          : "border-muc"
                    }`}
                  >
                    {value}
                  </span>
                ))}
              </div>
              <p className="mt-1 text-sm">
                Lần {i + 1}: nhìn số ở giữa là {SORTED[middle]}
                {SORTED[middle] === 31 ? ", thấy rồi." : ", nhỏ hơn 31 nên bỏ nửa trái."}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export const LEVEL_CONTENT: Record<string, { does: string; sample: ReactNode }> = {
  "tieu-hoc": {
    does: "Kéo thả khối lệnh Scratch để làm trò chơi và truyện kể của riêng em.",
    sample: <ScratchSample />,
  },
  thcs: {
    does: "Viết C++ và Python, nộp bài cho máy chấm, luyện dần tới đề học sinh giỏi.",
    sample: <CodeSample />,
  },
  thpt: {
    does: "Học theo chương trình Tin học, thực hành lập trình và ôn thi tốt nghiệp.",
    sample: <BinarySearchSample />,
  },
};
