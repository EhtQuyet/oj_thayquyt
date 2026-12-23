import type { LanguageCode, ProblemDetail } from "@thayquyt/contracts";
import { Button, IconButton, useConfirm } from "@thayquyt/ui";
import { type CSSProperties, type KeyboardEvent, useCallback, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { Band } from "../../band.tsx";
import { readDraft, saveDraft, starter } from "../../lib/code-draft.ts";
import { FILE_NAMES, practice, seconds } from "../../lib/problems.ts";
import { useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { CodeArea } from "./code-area/index.tsx";
import { DifficultyMark } from "./difficulty.tsx";
import { StatementView } from "./statement.tsx";

export function ProblemPage() {
  const { slug = "" } = useParams();
  const load = useCallback((signal: AbortSignal) => practice.problem(slug, signal), [slug]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="bài tập">
      {(problem) => (problem ? <Workspace key={problem.id} problem={problem} /> : <Missing />)}
    </LoadView>
  );
}

function Missing() {
  return (
    <Band className="py-10">
      <h1 className="text-4xl">Không có bài này</h1>
      <p className="mt-3">
        Có thể bài đã được cất đi hoặc đường dẫn bị gõ sai.{" "}
        <Link to="/luyen-tap">Xem các bài đang mở</Link>
      </p>
    </Band>
  );
}

const PANES = { de: "Đề bài", code: "Code" };
type Pane = keyof typeof PANES;

/** Màn rộng: đề bên trái, code bên phải, kéo được vách. Màn hẹp: hai tab, không gỡ ô code. */
function Workspace({ problem }: { problem: ProblemDetail }) {
  const [pane, setPane] = useState<Pane>("de");
  const [left, setLeft] = useState(42);
  const hide = (name: Pane) => (pane === name ? "" : "max-lg:hidden");
  return (
    <>
      <title>{`${problem.title} - Luyện tập`}</title>
      <Band className="py-3">
        <div className="tq-rong flex flex-wrap items-center gap-x-6 gap-y-1">
          <Link to="/luyen-tap" className="inline-flex min-h-11 items-center">
            Luyện tập
          </Link>
          <h1 className="min-w-0 text-2xl wrap-anywhere sm:text-3xl">{problem.title}</h1>
          <ul className="flex flex-wrap gap-x-6 text-muc-nhat lg:ml-auto">
            <li>
              <DifficultyMark difficulty={problem.difficulty} />
            </li>
            <li>{seconds(problem.timeLimitMs)}</li>
            <li>{problem.memoryLimitMb} MB</li>
          </ul>
        </div>
      </Band>
      <nav aria-label="Phần đang xem" className="flex gap-6 border-b-3 border-ke lg:hidden">
        {(Object.keys(PANES) as Pane[]).map((name) => (
          <button
            key={name}
            type="button"
            className="tq-muc-loc cursor-pointer"
            aria-current={pane === name ? "true" : undefined}
            onClick={() => setPane(name)}
          >
            {PANES[name]}
          </button>
        ))}
      </nav>
      <div className="tq-rong tq-ban-lam mt-4" style={{ "--trai": `${left}%` } as CSSProperties}>
        <section
          aria-label="Đề bài"
          tabIndex={0}
          className={`min-w-0 lg:overflow-y-auto lg:pr-4 lg:pb-6 ${hide("de")}`}
        >
          <StatementView statement={problem.statement} scoring={problem.scoring} />
        </section>
        <Divider value={left} onChange={setLeft} />
        <div className={`min-h-0 min-w-0 ${hide("code")}`}>
          <CodePane problem={problem} />
        </div>
      </div>
    </>
  );
}

const clamp = (value: number) => Math.min(65, Math.max(25, value));

/** Vách kéo được bằng chuột, cảm ứng và phím mũi tên. */
function Divider({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  function onKeyDown(event: KeyboardEvent) {
    const step = { ArrowLeft: -3, ArrowRight: 3 }[event.key];
    if (!step) return;
    event.preventDefault();
    onChange(clamp(value + step));
  }
  return (
    <div
      ref={ref}
      role="separator"
      aria-orientation="vertical"
      aria-label="Bề rộng phần đề bài"
      aria-valuemin={25}
      aria-valuemax={65}
      aria-valuenow={Math.round(value)}
      tabIndex={0}
      className="tq-vach max-lg:hidden"
      onKeyDown={onKeyDown}
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => {
        const box = ref.current?.parentElement?.getBoundingClientRect();
        if (!box || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
        onChange(clamp(((e.clientX - box.left) / box.width) * 100));
      }}
    />
  );
}

function CodePane({ problem }: { problem: ProblemDetail }) {
  const session = useSession();
  const [language, setLanguage] = useState<LanguageCode>(problem.languages[0] ?? "cpp17");
  /** Tăng lên để dựng lại ô code từ bản nháp vừa thay. */
  const [round, setRound] = useState(0);
  const [kept, setKept] = useState(true);
  const [ask, dialog] = useConfirm();
  // Chờ biết ai đang ngồi máy rồi mới mở nháp, để không lẫn nháp của hai em.
  if (session.status === "loading") return null;
  const userId = session.status === "user" ? session.user.id : null;
  const key = { userId, problemId: problem.id, language };

  async function restart() {
    const yes = await ask({
      title: "Viết lại từ đầu?",
      text: `Code trong ${FILE_NAMES[language]} sẽ bị xoá và không lấy lại được.`,
      action: "Xoá code",
    });
    if (!yes) return;
    setKept(saveDraft(key, starter(language)));
    setRound(round + 1);
  }

  return (
    <section aria-label="Viết code" className="tq-dem tq-khung tq-khu-code">
      {dialog}
      <div className="flex items-stretch border-b-3 border-ke">
        <fieldset className="flex min-w-0 flex-1">
          <legend className="sr-only">Ngôn ngữ</legend>
          {problem.languages.map((code) => (
            <label key={code} className="tq-tab">
              <input
                type="radio"
                name="ngon-ngu"
                className="sr-only"
                checked={code === language}
                onChange={() => setLanguage(code)}
              />
              {FILE_NAMES[code]}
            </label>
          ))}
        </fieldset>
        <IconButton icon="trash" label="Viết lại từ đầu" onClick={() => void restart()} />
      </div>
      <CodeArea
        key={`${userId}:${language}:${round}`}
        language={language}
        value={readDraft(key)}
        onChange={(code) => setKept(saveDraft(key, code))}
      />
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t-3 border-ke p-3">
        <p role="status" className="min-w-0 flex-1 basis-56 text-sm text-muc-nhat">
          {kept
            ? "Máy chấm chưa mở nên chưa nộp được. Em cứ viết, code được giữ trên máy này."
            : "Trình duyệt không cho lưu. Chép code ra chỗ khác trước khi rời trang."}
        </p>
        <Button disabled>Nộp bài</Button>
      </div>
    </section>
  );
}
