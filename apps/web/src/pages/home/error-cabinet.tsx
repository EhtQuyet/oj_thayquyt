import type { Verdict } from "@thayquyt/contracts";
import { CodeLines, VERDICTS } from "@thayquyt/ui";
import { useState } from "react";

interface Specimen {
  verdict: Verdict;
  task: string;
  code: string;
  /** Dòng có lỗi, tính từ 1. */
  line: number;
  why: string;
  fix: string;
}

const FIRST: Specimen = {
  verdict: "WRONG_ANSWER",
  task: "In ra số lớn hơn trong hai số",
  code: `int a, b, lon = 0;
cin >> a >> b;
if (a > lon) lon = a;
if (b > lon) lon = b;
cout << lon;`,
  line: 1,
  why: "Thử với -5 và -3: máy in ra 0. Biến lon bắt đầu từ 0 nên số âm không bao giờ vượt qua được.",
  fix: "Cho lon bắt đầu bằng a. Trước khi nộp, thử cả số âm, số 0 và hai số bằng nhau.",
};

const SPECIMENS: Specimen[] = [
  FIRST,
  {
    verdict: "TIME_LIMIT",
    task: "Đếm số ước của n",
    code: `long long n, dem = 0;
cin >> n;
for (long long i = 1; i <= n; i++)
  if (n % i == 0) dem++;
cout << dem;`,
    line: 3,
    why: "Với n bằng một nghìn tỉ, vòng lặp phải quay đúng một nghìn tỉ lần. Kết quả đúng, nhưng đợi rất lâu.",
    fix: "Ước luôn đi thành cặp: i và n / i. Chỉ cần thử i tới căn bậc hai của n, tức là một triệu lần.",
  },
  {
    verdict: "MEMORY_LIMIT",
    task: "Đếm đường đi trên bảng n × n",
    code: `cin >> n;
vector<vector<int>> f(n, vector<int>(n, 1));
for (int i = 1; i < n; i++)
  for (int j = 1; j < n; j++)
    f[i][j] = (f[i-1][j] + f[i][j-1]) % 1000;
cout << f[n-1][n-1];`,
    line: 2,
    why: "Với n bằng 20 000, bảng có 400 triệu ô, mỗi ô 4 byte: hết khoảng 1,6 GB.",
    fix: "Mỗi hàng chỉ cần nhìn hàng ngay phía trên. Giữ hai hàng là đủ, không cần cả bảng.",
  },
  {
    verdict: "RUNTIME_ERROR",
    task: "Chia đều kẹo cho các bạn",
    code: `int keo, ban;
cin >> keo >> ban;
cout << keo / ban;`,
    line: 3,
    why: "Khi ban bằng 0 thì đây là phép chia cho 0. Chương trình ngã ngay tại chỗ, chưa kịp in gì.",
    fix: "Trước mỗi phép chia, hỏi xem số chia có bằng 0 được không. Có thì xử lý riêng.",
  },
  {
    verdict: "COMPILATION_ERROR",
    task: "Đếm từ 1 tới 5",
    code: `int dem = 0;
for (int i = 1; i <= 5; i++)
  Dem++;
cout << dem;`,
    line: 3,
    why: "Dem và dem là hai tên khác nhau. Máy chưa gặp Dem bao giờ nên không dịch tiếp được.",
    fix: "Đọc dòng báo lỗi đầu tiên: nó ghi rõ dòng số 3 và cái tên máy không quen.",
  },
];

/** Mỗi kiểu lỗi khi chấm là một nét mặt của quả quýt. Chọn một để xem lỗi nằm ở đâu và cách sửa. */
export function ErrorCabinet() {
  const [chosen, setChosen] = useState(FIRST);
  return (
    <section
      aria-labelledby="kieu-loi"
      className="grid gap-x-10 gap-y-6 pt-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
    >
      <div className="min-w-0">
        <h2 id="kieu-loi" className="text-3xl sm:text-4xl">
          Năm nét mặt em sẽ gặp
        </h2>
        <p className="mt-3 max-w-prose">
          Bài chưa đúng thì máy chấm báo một trong năm kiểu lỗi. Bấm vào từng quả để xem lỗi hay nằm
          ở đâu.
        </p>
        <fieldset className="mt-6 grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3">
          <legend className="sr-only">Chọn kiểu lỗi</legend>
          {SPECIMENS.map((specimen) => {
            const { label, short, image } = VERDICTS[specimen.verdict];
            return (
              <label key={specimen.verdict} className="tq-chon-quyt tq-chon-quyt-lon">
                <input
                  type="radio"
                  name="kieu-loi"
                  className="sr-only"
                  checked={specimen === chosen}
                  onChange={() => setChosen(specimen)}
                />
                <img src={image} alt="" width="80" height="80" />
                <span>{label}</span>
                <span className="font-ma text-muc-nhat">{short}</span>
              </label>
            );
          })}
        </fieldset>
      </div>
      <div
        aria-live="polite"
        className="tq-dem tq-khung flex min-h-112 min-w-0 flex-col self-start"
      >
        <h3 className="border-b border-ke px-5 py-3 font-chinh text-base">Bài: {chosen.task}</h3>
        <div className="flex-1">
          <CodeLines code={chosen.code} error={chosen.line} />
        </div>
        <dl className="grid gap-x-8 gap-y-4 border-t border-ke p-5 xl:grid-cols-2">
          <div>
            <dt className="font-semibold">Lỗi nằm ở dòng {chosen.line}</dt>
            <dd className="mt-1">{chosen.why}</dd>
          </div>
          <div>
            <dt className="font-semibold">Cách sửa</dt>
            <dd className="mt-1">{chosen.fix}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
