import { type StudentWork, type WorkEntry, isLibraryType } from "@thayquyt/contracts";
import { Button, CodeLines, IconButton, TextAreaField, TextField } from "@thayquyt/ui";
import { FormulaText } from "../../../formula-text.tsx";
import { useCallback, useEffect, useRef, useState } from "react";
import { Lamp } from "../../../lamp.tsx";
import { FileLink } from "../../../file-pick.tsx";
import { ITEM_TYPES, num, workLabel } from "../../../lib/class-labels.ts";
import { classDesk } from "../../../lib/classes.ts";
import { FILE_NAMES, readable } from "../../../lib/problems.ts";
import { useSession } from "../../../lib/session.ts";
import { submittedAt } from "../../../lib/time.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { LoadView } from "../../../load-view.tsx";
import { TaskFailure, useTask } from "../../../task.tsx";
import { ActionLink } from "../../../primary-link.tsx";
import { VerdictLamp } from "../../practice/results.tsx";

interface Props {
  itemId: string;
  userId: string;
  onClose: () => void;
  /** Mở bài kế tiếp đang chờ chấm; không có thì thôi. */
  onNext: (() => void) | null;
  onGraded: () => void;
}

/** Ngăn bên phải bảng theo dõi: bài một em đã nộp và chỗ cho điểm. */
export function WorkPanel(props: Props) {
  const { itemId, userId, onClose } = props;
  const load = useCallback(() => classDesk.work(itemId, userId), [itemId, userId]);
  const { state, retry } = useLoad(load);
  const panel = useRef<HTMLElement>(null);
  // Màn hẹp thì ngăn nằm dưới bảng, màn rộng thì nằm ngang bảng: đều đưa giáo viên tới đó.
  useEffect(() => {
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "start" });
  }, []);
  return (
    <aside
      ref={panel}
      tabIndex={-1}
      aria-label="Bài của học sinh"
      className="tq-khung min-w-0 scroll-mt-4 self-start p-5 lg:sticky lg:top-[calc(var(--dau)+1rem)] lg:max-h-[calc(100dvh-var(--dau)-2.5rem)] lg:overflow-y-auto"
    >
      <div className="float-right -mt-2 -mr-2">
        <IconButton icon="close" label="Đóng bài đang xem" onClick={onClose} />
      </div>
      <LoadView state={state} retry={retry} what="bài làm">
        {(work) =>
          work ? (
            <Work initial={work} {...props} />
          ) : (
            <p>Em này không còn trong lớp, hoặc mục này đã bị bỏ.</p>
          )
        }
      </LoadView>
    </aside>
  );
}

function Work({ initial, onNext, onGraded }: Props & { initial: StudentWork }) {
  const [work, setWork] = useState(initial);
  const { type, title, prompt, points, student, entries } = work;
  const { den, text } = workLabel(work.work, points);
  return (
    <>
      <h2 className="text-2xl wrap-anywhere">{student.displayName}</h2>
      <p className="wrap-anywhere">
        {title} <span className="text-muc-nhat">({ITEM_TYPES[type]})</span>
      </p>
      <p className="mt-2">
        <Lamp den={den}>{text === "Chờ thầy cô chấm" ? "Chờ chấm" : text}</Lamp>
      </p>
      {prompt && prompt !== title && (
        <p className="mt-3 whitespace-pre-line wrap-anywhere text-muc-nhat">
          <FormulaText>{prompt}</FormulaText>
        </p>
      )}
      {entries.length === 0 ? (
        <p className="mt-5">Chưa nộp lần nào.</p>
      ) : (
        <Entries key={entries[0]?.id} work={work} />
      )}
      <GradeForm
        work={work}
        onNext={onNext}
        onSaved={(next) => {
          setWork(next);
          onGraded();
        }}
      />
    </>
  );
}

const entryScore = ({ score, total }: WorkEntry) =>
  score === null ? "Chưa có điểm" : `${num(score)} trên ${num(total)}`;

function Entries({ work: { type, entries } }: { work: StudentWork }) {
  const [openId, setOpenId] = useState(entries[0]?.id);
  const open = entries.find((e) => e.id === openId);
  return (
    <section aria-label="Các lần nộp" className="mt-5">
      <ul className="max-h-48 overflow-y-auto border-y border-ke">
        {entries.map((e, i) => (
          <li key={e.id} className="border-b border-ke last:border-b-0">
            <button
              type="button"
              aria-pressed={e.id === openId}
              className="tq-dong-chon"
              onClick={() => setOpenId(e.id)}
            >
              <span className="min-w-0 flex-1">
                {type === "journey" ? "Qua ải gần nhất" : `Lần ${entries.length - i}`},{" "}
                {submittedAt(e.submittedAt)}
                {e.late && " (trễ)"}
              </span>
              {type === "problem" ? (
                <VerdictLamp verdict={e.verdict} />
              ) : (
                ["quiz", "scratch", "journey"].includes(type) && <span>{entryScore(e)}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {open && <Content type={type} entry={open} />}
    </section>
  );
}

function Content({ type, entry }: { type: StudentWork["type"]; entry: WorkEntry }) {
  const { id, content, file, languageCode } = entry;
  if (type === "quiz") {
    return (
      <p className="mt-3">
        <ActionLink icon="quiz" to={`/soan/luot/${id}`}>
          Xem từng câu của lần này
        </ActionLink>
      </p>
    );
  }
  if (type === "journey") {
    return (
      <p className="mt-3">
        <ActionLink icon="signpost" to="?muc=hanh-trinh">
          Xem số sao từng ải
        </ActionLink>
      </p>
    );
  }
  const toRubric = type === "scratch" && (
    <ActionLink icon="grade" to={`/soan/cham/${id}`}>
      Mở và chấm theo tiêu chí
    </ActionLink>
  );
  if (file) {
    return (
      <div className="mt-3 grid justify-items-start">
        <FileLink file={file} />
        {toRubric}
      </div>
    );
  }
  if (content === null) return null;
  if (type === "problem") {
    return (
      <div className="tq-dem tq-khung mt-4 bg-nen">
        <p className="border-b border-ke bg-giay px-4 py-1">
          {languageCode && FILE_NAMES[languageCode]}, {entryScore(entry)} điểm test
        </p>
        <CodeLines code={readable(languageCode, content)} />
      </div>
    );
  }
  if (type === "text") {
    return <p className="tq-doc mt-4 whitespace-pre-line wrap-anywhere">{content}</p>;
  }
  return (
    <div className="mt-3 grid justify-items-start">
      <a
        href={content}
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-11 items-center wrap-anywhere"
      >
        {content}
      </a>
      {toRubric}
    </div>
  );
}

function GradeForm({
  work,
  onNext,
  onSaved,
}: {
  work: StudentWork;
  onNext: Props["onNext"];
  onSaved: (work: StudentWork) => void;
}) {
  const session = useSession();
  const auto = isLibraryType(work.type);
  const [score, setScore] = useState(work.manualScore === null ? "" : String(work.manualScore));
  const [feedback, setFeedback] = useState(work.feedback);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string>();
  const { busy, failure, run } = useTask();
  const changed = () => setSaved(false);

  function save() {
    // Giáo viên hay gõ dấu phẩy thập phân.
    const typed = score.trim().replace(",", ".");
    const value = typed === "" ? null : Number(typed);
    const wrong =
      value === null ? !auto : !Number.isFinite(value) || value < 0 || value > work.points;
    setError(wrong ? `Từ 0 tới ${work.points} điểm` : undefined);
    if (wrong) return;
    void run(async () => {
      const next = await classDesk.grade(work.itemId, work.student.id, { score: value, feedback });
      setSaved(true);
      onSaved(next);
    });
  }
  return (
    <form
      noValidate
      aria-label="Cho điểm"
      className="mt-6 grid gap-4 border-t border-ke pt-4"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <TextField
        name="score"
        label={auto ? `Sửa điểm (trên ${work.points})` : `Điểm (trên ${work.points})`}
        hint={auto ? "Bỏ trống thì dùng điểm tự chấm." : undefined}
        inputMode="decimal"
        autoComplete="off"
        value={score}
        onChange={(e) => {
          setScore(e.target.value);
          changed();
        }}
        error={error}
      />
      <TextAreaField
        name="feedback"
        label="Lời phê"
        rows={3}
        maxLength={2000}
        className="tq-tu-gian"
        value={feedback}
        onChange={(e) => {
          setFeedback(e.target.value);
          changed();
        }}
      />
      {feedback.trim() && (
        <div>
          <p className="border-b border-ke text-muc-nhat">Học sinh sẽ thấy</p>
          <p className="mt-2 text-muc-nhat">
            {session.status === "user" ? session.user.displayName : "Thầy cô"} nhắn
          </p>
          <p className="tq-doc whitespace-pre-line wrap-anywhere">{feedback.trim()}</p>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant={saved ? "secondary" : "primary"} disabled={busy || saved}>
          {busy ? "Đang lưu" : saved ? "Đã lưu" : "Lưu điểm"}
        </Button>
        {onNext && (
          <Button variant={saved ? "primary" : "secondary"} onClick={onNext}>
            Bài chờ chấm kế tiếp
          </Button>
        )}
        <span role="status" className="sr-only">
          {saved && "Đã lưu điểm"}
        </span>
      </div>
      <TaskFailure failure={failure} />
    </form>
  );
}
