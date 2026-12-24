import { Button, CodeLines, VerdictPanel } from "@thayquyt/ui";
import { useEffect, useRef, useState } from "react";
import { judge, type Judgement, PROGRAMS, type Step, type TestResult, TESTS } from "./programs.ts";

const STEP_MS = 420;
const TEST_MS = 75;
/** Lượt máy tự chạy thì nhanh hơn, xem hết trong khoảng 5 giây. */
const DEMO_STEP_MS = 210;
/** Bản gần đúng nhất: chỉ hỏng khi n = 0. */
const FIRST_PROGRAM = 2;
const FIRST_INPUT = "2026";
/** Bản lặp mãi thì dừng ở đây; đủ để thấy n không đổi. */
const MAX_SHOWN_STEPS = 60;

const TEST_TEXT: Record<TestResult, string> = {
  ACCEPTED: "đúng",
  WRONG_ANSWER: "sai",
  TIME_LIMIT: "quá giờ",
};

type Mode =
  | { name: "idle" }
  | { name: "stepping"; steps: Step[]; at: number; endless: boolean; demo?: boolean }
  | { name: "judging"; result: Judgement; shown: number; demo?: boolean };

/** Máy chấm mô phỏng, chạy hoàn toàn trong trình duyệt. Kết quả là tính ra thật, không viết sẵn. */
export function JudgeMachine() {
  const [selected, setSelected] = useState(FIRST_PROGRAM);
  const [input, setInput] = useState(FIRST_INPUT);
  const [mode, setMode] = useState<Mode>({ name: "idle" });
  const program = PROGRAMS[selected] ?? PROGRAMS[0];

  const demo = "demo" in mode && mode.demo === true;
  const box = useRef<HTMLElement>(null);
  /** Người xem đã đụng vào máy, hoặc máy đã tự chạy: từ đây chỉ chạy khi được bấm. */
  const settled = useRef(false);

  // Tự chạy đúng một lần khi máy hiện ra trên màn hình, để khách thấy ngay nó làm gì.
  useEffect(() => {
    const target = box.current;
    if (!target || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        if (settled.current) return;
        settled.current = true;
        const run = PROGRAMS[FIRST_PROGRAM]?.run;
        if (run) {
          setMode({
            name: "stepping",
            steps: [...run(BigInt(FIRST_INPUT))],
            at: 0,
            endless: false,
            demo: true,
          });
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  const running =
    (mode.name === "stepping" && mode.at < mode.steps.length - 1) ||
    (mode.name === "judging" && mode.shown < mode.result.tests.length);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(
      () =>
        setMode((m) => {
          if (m.name === "stepping") {
            if (m.demo && m.at === m.steps.length - 2 && program) {
              return { name: "judging", result: judge(program), shown: 0, demo: true };
            }
            return { ...m, at: m.at + 1 };
          }
          if (m.name === "judging") return { ...m, shown: m.shown + 1 };
          return m;
        }),
      mode.name === "judging" ? TEST_MS : demo ? DEMO_STEP_MS : STEP_MS,
    );
    return () => clearInterval(timer);
  }, [running, mode.name, demo, program]);

  if (!program) return null;
  const { run } = program;

  function submit() {
    if (program) setMode({ name: "judging", result: judge(program), shown: 0 });
  }
  function stepThrough() {
    if (!run) return submit();
    const steps: Step[] = [];
    let endless = false;
    for (const step of run(BigInt(input))) {
      if (steps.length === MAX_SHOWN_STEPS) {
        endless = true;
        break;
      }
      steps.push(step);
    }
    setMode({ name: "stepping", steps, at: 0, endless });
  }

  const step = mode.name === "stepping" ? mode.steps[mode.at] : undefined;
  const stepping = mode.name === "stepping" && running;
  const result = mode.name === "judging" ? mode.result : undefined;
  const finished = result && !running ? result : undefined;

  return (
    <section
      ref={box}
      aria-labelledby="may-cham"
      className="min-w-0"
      onPointerDown={() => (settled.current = true)}
      onFocus={() => (settled.current = true)}
    >
      <h2 id="may-cham" className="font-chinh text-lg">
        Bài mẫu: đếm số chữ số của n
      </h2>
      <div className="tq-dem tq-khung mt-3 bg-nen">
        <fieldset className="flex min-w-0 border-b border-ke bg-giay">
          <legend className="sr-only">Chọn bản code</legend>
          {PROGRAMS.map(({ file }, i) => (
            <label key={file} className="tq-tab">
              <input
                type="radio"
                name="ban-code"
                className="sr-only"
                checked={i === selected}
                onChange={() => {
                  setSelected(i);
                  setMode({ name: "idle" });
                }}
              />
              {file}
            </label>
          ))}
        </fieldset>

        <div className="grid sm:grid-cols-[minmax(0,1fr)_13rem]">
          <CodeLines
            code={program.code}
            active={step?.line}
            error={finished ? program.errorLine : undefined}
          />
          <div className="grid grid-cols-3 border-t border-ke sm:grid-cols-1 sm:border-t-0 sm:border-l">
            <Cell name="n" value={step?.n?.toString()} />
            <Cell name="dem" value={step?.dem?.toString()} />
            <Cell name="màn hình" value={step?.output} />
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3 border-t border-ke p-3 sm:p-4">
          <div>
            <label htmlFor="n-nhap" className="block text-sm text-muc-nhat">
              Nhập n
            </label>
            <input
              id="n-nhap"
              inputMode="numeric"
              autoComplete="off"
              className="tq-o-nhap mt-1 max-w-36"
              value={input}
              onChange={(e) => {
                setInput(e.target.value.replace(/\D/g, "").slice(0, 18));
                setMode({ name: "idle" });
              }}
            />
          </div>
          {stepping ? (
            <Button variant="secondary" onClick={() => setMode({ name: "idle" })}>
              Dừng lại
            </Button>
          ) : (
            <Button variant="secondary" disabled={input === ""} onClick={stepThrough}>
              Chạy từng dòng
            </Button>
          )}
          <Button
            variant="secondary"
            className="sm:ml-auto"
            disabled={result && running}
            onClick={submit}
          >
            Nộp thử
          </Button>
        </div>

        <ol aria-label="Kết quả từng test" className="grid grid-cols-10 border-t border-ke">
          {TESTS.map((_, i) => {
            const test =
              mode.name === "judging" && i < mode.shown ? mode.result.tests[i] : undefined;
            return (
              <li key={i} className="tq-den" data-test={test}>
                <span className="sr-only">Test </span>
                {i + 1}
                <span className="sr-only">{test ? TEST_TEXT[test] : "chưa chạy"}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="min-h-44" aria-live={demo ? "off" : "polite"}>
        {finished ? (
          <Receipt judgement={finished} hint={program.hint} />
        ) : (
          <p className="py-4 text-sm text-muc-nhat">
            {mode.name === "stepping" && !running
              ? mode.endless
                ? `Đã ${MAX_SHOWN_STEPS} bước mà n vẫn là ${input}. Vòng lặp này không bao giờ dừng.`
                : `Chạy xong sau ${mode.steps.length} bước, in ra ${step?.output}.`
              : "Bản mô phỏng chạy ngay trong trình duyệt. Đổi n rồi chạy từng dòng, hoặc nộp thử qua 10 test."}
          </p>
        )}
      </div>
    </section>
  );
}

function Cell({ name, value }: { name: string; value?: string }) {
  return (
    <div className="min-w-0 border-r border-ke px-4 py-2 last:border-r-0 sm:border-r-0 sm:border-b sm:last:border-b-0">
      <p className="text-sm text-muc-nhat">{name}</p>
      <p className="min-h-8 truncate text-xl text-nang">
        {value || <span className="text-muc-nhat">–</span>}
      </p>
    </div>
  );
}

function Receipt({ judgement: { tests, verdict }, hint }: { judgement: Judgement; hint: string }) {
  const passed = tests.filter((t) => t === "ACCEPTED").length;
  return (
    <div className="tq-khe">
      <div className="tq-giay tq-phieu">
        <VerdictPanel
          state={verdict}
          meta={tests.length > 0 ? `${passed}/${tests.length} test` : undefined}
        >
          <p className="mt-1">{hint}</p>
        </VerdictPanel>
      </div>
    </div>
  );
}
