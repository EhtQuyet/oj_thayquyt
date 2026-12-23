import { Button, VerdictPanel, type VerdictState } from "@thayquyt/ui";
import { useState } from "react";

interface Attempt {
  name: string;
  code: string;
  state: VerdictState;
  meta?: string;
  hint: string;
}

/** Kết quả dựng sẵn, không gọi máy chấm. Đề: đếm số chữ số của n, 0 ≤ n ≤ 10^18. */
const ATTEMPTS: Attempt[] = [
  {
    name: "Bản 1",
    code: "long long n;\nint dem = 0;\ncin >> n\nwhile (n > 0) {\n  dem++;\n  n /= 10;\n}\ncout << dem;",
    state: "COMPILATION_ERROR",
    hint: "Dòng 3 thiếu dấu ; ở cuối. Con bọ này chuyên gặm dấu chấm phẩy.",
  },
  {
    name: "Bản 2",
    code: "long long n;\nint dem = 0;\ncin >> n;\nwhile (n > 0) {\n  dem++;\n}\ncout << dem;",
    state: "TIME_LIMIT",
    meta: "quá 1 giây",
    hint: "Trong vòng lặp, n có nhỏ đi lần nào không? Nếu không thì ốc sên bò mãi.",
  },
  {
    name: "Bản 3",
    code: "long long n;\nint dem = 0;\ncin >> n;\nwhile (n > 0) {\n  dem++;\n  n /= 10;\n}\ncout << dem;",
    state: "WRONG_ANSWER",
    meta: "9/10 test",
    hint: "Gần xong rồi. Thử n = 0 xem chương trình in ra mấy.",
  },
  {
    name: "Bản 4",
    code: "long long n;\nint dem = 0;\ncin >> n;\ndo {\n  dem++;\n  n /= 10;\n} while (n > 0);\ncout << dem;",
    state: "ACCEPTED",
    meta: "10/10 test",
    hint: "Số 0 cũng có một chữ số. Bắt gọn.",
  },
];

export function JudgeDemo() {
  const [selected, setSelected] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const attempt = ATTEMPTS[selected] ?? ATTEMPTS[0];
  if (!attempt) return null;

  return (
    <section aria-labelledby="de-mau" className="min-w-0">
      <h2 id="de-mau" className="text-xl">
        Đếm số chữ số của n
      </h2>
      <p className="mt-1 text-sm text-muc-nhat">
        Ví dụ dựng sẵn. Chọn một bản code rồi nộp thử xem chuyện gì xảy ra.
      </p>
      <fieldset className="mt-4 flex flex-wrap gap-x-5">
        <legend className="sr-only">Chọn bản code</legend>
        {ATTEMPTS.map(({ name }, i) => (
          <label key={name} className="inline-flex min-h-11 cursor-pointer items-center gap-2">
            <input
              type="radio"
              name="ban-code"
              className="size-5 accent-troi"
              checked={i === selected}
              onChange={() => {
                setSelected(i);
                setSubmitted(false);
              }}
            />
            {name}
          </label>
        ))}
      </fieldset>
      <ol className="font-ma mt-2 overflow-x-auto border-y border-ke py-3 text-sm">
        {attempt.code.split("\n").map((line, i) => (
          <li key={i} className="flex gap-4 whitespace-pre">
            <span aria-hidden="true" className="w-5 shrink-0 text-right text-muc-nhat select-none">
              {i + 1}
            </span>
            <code>{line}</code>
          </li>
        ))}
      </ol>
      <Button className="mt-5" onClick={() => setSubmitted(true)}>
        Nộp thử
      </Button>
      <div className="mt-5 min-h-36" aria-live="polite">
        {submitted ? (
          <VerdictPanel state={attempt.state} meta={attempt.meta}>
            <p className="mt-1">{attempt.hint}</p>
          </VerdictPanel>
        ) : (
          <VerdictPanel state="PENDING" label="Bọ đang ngủ">
            <p className="mt-1">Nộp thử để xem trong bản code này có con gì.</p>
          </VerdictPanel>
        )}
      </div>
    </section>
  );
}
