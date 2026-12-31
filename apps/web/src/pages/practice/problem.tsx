import type { LanguageCode, ProblemDetail } from "@thayquyt/contracts";
import { ActionIcon, Icon, Button, IconButton, useConfirm } from "@thayquyt/ui";
import {
  type CSSProperties,
  type KeyboardEvent,
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router";
import { Comments } from "../../comments.tsx";
import {
  adoptDrafts,
  carryDrafts,
  draftLanguage,
  readDraft,
  saveDraft,
  starter,
} from "../../lib/code-draft.ts";
import { type Outcome, type Program, useBench, useJudgeOnline } from "../../lib/judging.ts";
import { useMenuHere } from "../../lib/here.ts";
import {
  isTesting,
  ORIGIN_BACK,
  originBody,
  originMenu,
  originUrl,
  useOrigin,
} from "../../lib/origin.ts";
import { FILE_NAMES, practice, seconds } from "../../lib/problems.ts";
import { useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
import { NotHere } from "../../not-here.tsx";
import { LoadView } from "../../load-view.tsx";
import { OriginNote } from "../../origin-note.tsx";
import { Bench } from "./bench.tsx";
import { CodeArea } from "./code-area/index.tsx";
import { DifficultyMark } from "./difficulty.tsx";
import { ScratchArea } from "./scratch-area.tsx";
import { SolutionBox } from "./solution.tsx";
import { VideoList } from "../../video.tsx";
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
    <NotHere title="Không có bài này">
      Có thể bài đã được cất đi hoặc đường dẫn bị gõ sai.{" "}
      <Link to="/tin-hoc/luyen-tap">Xem các bài đang mở</Link>
    </NotHere>
  );
}

const PANES = { de: "Đề bài", code: "Code", ketQua: "Kết quả" };
type Pane = keyof typeof PANES;

/** Màn rộng: đề bên trái, code và kết quả bên phải, kéo được vách. Màn hẹp: một hàng tab, có cả Bình luận, không gỡ ô code. */
function Workspace({ problem }: { problem: ProblemDetail }) {
  const [pane, setPane] = useState<Pane>("de");
  const [left, setLeft] = useState(42);
  const session = useSession();
  const online = useJudgeOnline();
  const origin = useOrigin();
  useMenuHere(originMenu(origin));
  const { outcome, sending, pending, send } = useBench(problem.id, originBody(origin));
  /** Phần kết quả đang nói về việc gì, và ở màn rộng có đang mở không. */
  const [bench, setBench] = useState<{ kind: Outcome["kind"]; open: boolean }>({
    kind: "submission",
    open: false,
  });
  const [stdin, setStdin] = useState(problem.statement.samples[0]?.input ?? "");
  const code = useRef<CodeHandle>(null);
  const [params, setParams] = useSearchParams();
  const talking = params.get("muc") === TALK && !isTesting(origin);
  const talk = (on: boolean) => {
    const next = new URLSearchParams(params);
    if (on) next.set("muc", TALK);
    else next.delete("muc");
    setParams(next, { replace: true });
  };
  const userId = session.status === "user" ? session.user.id : null;
  // Đang thi thì cất video: tên video đã đủ gợi ý bài dùng kiến thức nào.
  const videos = isTesting(origin) ? [] : (problem.statement.videos ?? []);
  const [watching, setWatching] = useState<number | null>(null);
  const shelf = useRef<HTMLElement>(null);
  /** Vừa bấm từ phần kết quả: chờ phần đề hiện ra rồi mới cuộn tới video. */
  const [jump, setJump] = useState(0);
  const jumped = useRef(0);
  useEffect(() => {
    if (jump === jumped.current || talking) return;
    shelf.current?.scrollIntoView?.({ block: "nearest" });
    jumped.current = jump;
  }, [jump, talking]);
  function watch(index: number) {
    setPane("de");
    setWatching(index);
    if (talking) talk(false);
    setJump(jump + 1);
  }

  function start(kind: Outcome["kind"]) {
    const program = code.current?.read();
    if (!program) return;
    setBench({ kind, open: true });
    setPane("ketQua");
    void send(kind, { ...program, stdin });
  }
  // Khách chưa nộp được nên chưa có kết quả nào để xem.
  const panes = (Object.keys(PANES) as Pane[]).filter((name) => userId || name !== "ketQua");
  const hide = (name: Pane) => (pane === name ? "" : "max-lg:hidden");
  return (
    <>
      <title>{`${problem.title} - Luyện tập`}</title>
      <div className="tq-mo tq-rong tq-dau-bai">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
          <Link
            to={origin ? originUrl(origin) : "/tin-hoc/luyen-tap"}
            className="tq-nut tq-nut-nho gap-2"
            data-kieu="secondary"
          >
            <ActionIcon name="left" />
            {origin ? ORIGIN_BACK[origin.kind] : "Luyện tập"}
          </Link>
          <h1 className="min-w-0 text-2xl wrap-anywhere sm:text-3xl">{problem.title}</h1>
          {/* Màn rộng thì nằm cùng hàng với tên bài, để không đẩy ô code xuống. */}
          {origin && userId && (
            <div className="min-w-0 max-lg:order-last max-lg:w-full lg:-my-1 lg:w-0 lg:flex-1">
              <OriginNote
                origin={origin}
                round={outcome?.kind === "submission" ? (outcome.value?.id ?? "") : ""}
              />
            </div>
          )}
          <ul className="flex flex-wrap items-center gap-x-5 lg:ml-auto">
            {/* Phòng thi không có hình vui, và độ khó là gợi ý không cần thiết lúc đó. */}
            {!isTesting(origin) && (
              <li>
                <DifficultyMark difficulty={problem.difficulty} />
              </li>
            )}
            <li>{seconds(problem.timeLimitMs)}</li>
            <li>{problem.memoryLimitMb} MB</li>
          </ul>
        </div>
      </div>
      <nav aria-label="Phần đang xem" className="tq-tab-lam mt-3 lg:hidden">
        {panes.map((name) => (
          <button
            key={name}
            type="button"
            className="tq-muc-loc cursor-pointer"
            aria-current={pane === name && !(name === "de" && talking) ? "true" : undefined}
            onClick={() => {
              setPane(name);
              if (name === "de" && talking) talk(false);
            }}
          >
            {PANES[name]}
          </button>
        ))}
        {!isTesting(origin) && (
          <button
            type="button"
            className="tq-muc-loc cursor-pointer"
            aria-current={pane === "de" && talking ? "true" : undefined}
            onClick={() => {
              setPane("de");
              if (!talking) talk(true);
            }}
          >
            Bình luận
          </button>
        )}
      </nav>
      <div className="tq-rong tq-ban-lam mt-4" style={{ "--trai": `${left}%` } as CSSProperties}>
        <section
          aria-label="Đề bài"
          tabIndex={0}
          className={`tq-khung min-w-0 p-5 lg:overflow-y-auto ${hide("de")}`}
        >
          {/* Đang thi thì không có bình luận, vì ở đó dễ lộ cách làm. */}
          {!isTesting(origin) && <StatementTabs talking={talking} />}
          {talking ? (
            <Comments target={{ problemId: problem.id }} />
          ) : (
            <>
              <StatementView
                statement={problem.statement}
                checker={problem.checker}
                scoring={problem.scoring}
              />
              {videos.length > 0 && (
                <section
                  ref={shelf}
                  id="video-on-lai"
                  className="mt-8 max-w-[68ch] border-t border-ke pt-6"
                >
                  <h2 className="text-xl">Video ôn lại</h2>
                  <p className="mb-3 text-muc-nhat">
                    Kiến thức cần cho bài này, chưa phải lời giải.
                  </p>
                  <VideoList videos={videos} watching={watching} onWatch={setWatching} />
                </section>
              )}
              {problem.hasSolution && !isTesting(origin) && (
                <SolutionBox slug={problem.slug} signedIn={userId !== null} />
              )}
            </>
          )}
        </section>
        <Divider value={left} onChange={setLeft} />
        <div className="tq-cot-code" data-mo={(userId !== null && bench.open) || undefined}>
          <div className={`min-h-0 min-w-0 ${hide("code")}`}>
            {/* Chờ biết ai đang ngồi máy rồi mới mở nháp, để không lẫn nháp của hai em. */}
            {session.status !== "loading" && (
              <CodePane
                key={userId}
                ref={code}
                userId={userId}
                problem={problem}
                sending={sending}
                pending={pending}
                online={online}
                onStart={start}
              />
            )}
          </div>
          {userId !== null && (
            <div className={`min-h-0 min-w-0 ${hide("ketQua")} ${bench.open ? "" : "lg:hidden"}`}>
              <Bench
                problem={problem}
                outcome={outcome}
                pending={pending}
                online={online}
                trying={bench.kind === "run"}
                practising={origin?.kind !== "exam"}
                onward={origin === null}
                review={
                  videos.length > 0 && (
                    <div>
                      <p className="mb-2">Chưa rõ chỗ nào thì xem lại:</p>
                      <div className="flex flex-wrap gap-2">
                        {videos.map(({ title }, i) => (
                          <Button
                            key={i}
                            variant="secondary"
                            className="gap-2 text-left"
                            onClick={() => watch(i)}
                          >
                            <span className="shrink-0">
                              <Icon name="play" />
                            </span>
                            <span className="min-w-0 wrap-anywhere">{title}</span>
                          </Button>
                        ))}
                      </div>
                    </div>
                  )
                }
                stdin={stdin}
                onStdin={setStdin}
                onRun={() => start("run")}
                onClose={() => setBench({ ...bench, open: false })}
              />
            </div>
          )}
        </div>
      </div>
    </>
  );
}

const TALK = "binh-luan";

function StatementTabs({ talking }: { talking: boolean }) {
  const [params] = useSearchParams();
  const item = (label: string, muc: string | null) => {
    const next = new URLSearchParams(params);
    if (muc) next.set("muc", muc);
    else next.delete("muc");
    return (
      <Link
        to={`?${next}`}
        replace
        className="tq-muc-loc"
        aria-current={talking === (muc !== null) ? "true" : undefined}
      >
        {label}
      </Link>
    );
  };
  return (
    <nav aria-label="Phần của bài" className="mb-5 flex gap-1.5 max-lg:hidden">
      {item("Đề và lời giải", null)}
      {item("Bình luận", TALK)}
    </nav>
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

interface CodeHandle {
  /** Code đang có trên màn hình, để nút Chạy ở phần kết quả dùng đúng bản mới nhất. */
  read: () => Program;
}

interface CodePaneProps {
  ref: Ref<CodeHandle>;
  userId: string | null;
  problem: ProblemDetail;
  sending: boolean;
  pending: Outcome["kind"] | null;
  online: boolean | null;
  onStart: (kind: Outcome["kind"]) => void;
}

function CodePane({ ref, userId, problem, sending, pending, online, onStart }: CodePaneProps) {
  const { pathname, search } = useLocation();
  const [language, setLanguage] = useState<LanguageCode>(() => {
    if (userId) adoptDrafts(userId, problem.id);
    return draftLanguage({ userId, problemId: problem.id }, problem.languages);
  });
  /** Tăng lên để dựng lại ô code từ bản nháp vừa thay. */
  const [round, setRound] = useState(0);
  const [kept, setKept] = useState(true);
  const [ask, dialog] = useConfirm();
  const key = { userId, problemId: problem.id, language };
  // Trình duyệt chặn lưu thì nháp không đọc lại được, nên giữ thêm một bản trong bộ nhớ để nộp.
  const typed = useRef<Partial<Record<LanguageCode, string>>>({});
  useImperativeHandle(ref, () => ({
    read: () => ({
      languageCode: language,
      sourceCode: typed.current[language] ?? readDraft({ userId, problemId: problem.id, language }),
    }),
  }));

  /** Ô code tự giữ chữ của nó; phần Scratch thì không, nên giữ ở đây để vẽ lại khi đổi tệp. */
  const [project, setProject] = useState(() =>
    readDraft({ userId, problemId: problem.id, language: "scratch3" }),
  );
  const scratch = language === "scratch3";
  const empty = scratch && project === "";

  function edit(sourceCode: string) {
    if (scratch) setProject(sourceCode);
    typed.current[language] = sourceCode;
    setKept(saveDraft(key, sourceCode));
  }
  async function restart() {
    const yes = await ask({
      ...(scratch
        ? {
            title: "Bỏ dự án đã chọn?",
            text: "Tệp trên máy của em vẫn còn, chỉ bỏ khỏi trang này.",
            action: "Bỏ dự án",
          }
        : {
            title: "Viết lại từ đầu?",
            text: `Code trong ${FILE_NAMES[language]} sẽ bị xoá và không lấy lại được.`,
            action: "Xoá code",
          }),
    });
    if (!yes) return;
    edit(starter(language));
    setRound(round + 1);
  }

  return (
    <section aria-label="Viết code" className="tq-dem tq-khung tq-khu-code">
      {dialog}
      <div className="flex items-stretch border-b border-ke">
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
        {!empty && (
          <IconButton
            icon="trash"
            label={scratch ? "Bỏ dự án đã chọn" : "Viết lại từ đầu"}
            onClick={() => void restart()}
          />
        )}
      </div>
      {language === "scratch3" ? (
        <ScratchArea
          key={round}
          source={project}
          ask={problem.statement.scratchAsk ?? "word"}
          onChange={edit}
        />
      ) : (
        <CodeArea
          key={`${language}:${round}`}
          language={language}
          value={readDraft(key)}
          onChange={edit}
        />
      )}
      <div className="tq-tranh-quyt flex flex-wrap items-center gap-x-3 sm:gap-x-6 gap-y-3 border-t border-ke py-3 pl-3">
        {userId === null ? (
          <>
            <p className="min-w-0 flex-1 basis-56 text-sm text-muc-nhat">
              Đăng nhập để chạy thử và nộp. Code đang viết được mang theo.
            </p>
            <Link
              to="/dang-nhap"
              state={{ from: pathname + search }}
              className="tq-nut"
              data-kieu="primary"
              onClick={() => carryDrafts(problem.id)}
            >
              Đăng nhập
            </Link>
          </>
        ) : (
          <>
            {problem.allowCustomRun && (
              <Button
                variant="secondary"
                disabled={empty || pending !== null || online === false}
                onClick={() => onStart("run")}
              >
                Chạy thử
              </Button>
            )}
            {/* Màn hẹp: câu nhắc lên hàng riêng, hai nút luôn đứng cùng hàng. */}
            <p
              role="status"
              className={`min-w-0 flex-1 basis-40 text-sm text-muc-nhat max-sm:order-first max-sm:basis-full ${kept && online !== false ? "max-sm:hidden" : ""}`}
            >
              {online === false && !kept && (
                <span className="block">
                  Máy chấm đang nghỉ. Bài đã nộp sẽ được xếp hàng để chấm sau.
                </span>
              )}
              {!kept
                ? scratch
                  ? "Trình duyệt không cho lưu. Nộp luôn, hoặc lần sau chọn lại tệp."
                  : "Trình duyệt không cho lưu. Chép code ra chỗ khác trước khi rời trang."
                : online === false
                  ? "Máy chấm đang nghỉ. Em vẫn nộp được. Bài sẽ vào hàng đợi và tự chấm khi máy mở lại."
                  : empty
                    ? "Chọn tệp Scratch rồi nộp."
                    : `${scratch ? "Khối lệnh" : "Code"} được giữ trên máy này.`}
            </p>
            {/* Máy nghỉ thì cho nộp bản sửa mà không phải chờ bản trước chấm xong. */}
            <Button
              className="ml-auto"
              disabled={empty || sending || (pending !== null && online !== false)}
              onClick={() => onStart("submission")}
            >
              {sending && pending === "submission" ? "Đang nộp" : "Nộp bài"}
            </Button>
          </>
        )}
      </div>
    </section>
  );
}
