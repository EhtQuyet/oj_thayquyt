import {
  JOURNEY_QUESTIONS,
  JOURNEY_XP,
  MAX_LEVELS,
  type SaveJourneyBody,
  saveJourneyBodySchema,
  type TeacherJourney,
} from "@thayquyt/contracts";
import {
  Button,
  Chips,
  Dialog,
  IconButton,
  JOURNEY_ART,
  SelectField,
  TextAreaField,
  TextField,
} from "@thayquyt/ui";
import { useCallback, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { journeyDesk } from "../../../lib/library.ts";
import { gradeOptions, journeyPath, subjectInfo, subjectName } from "../../../lib/subjects.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { LoadView } from "../../../load-view.tsx";
import { NotHere } from "../../../not-here.tsx";
import { DeskHead } from "../../../page-head.tsx";
import { ActionLink } from "../../../primary-link.tsx";
import { TaskFailure, useTask } from "../../../task.tsx";
import { LibraryPicker } from "../classes/library.tsx";
import { ShareLamp, useShareSteps } from "../share.tsx";
import { type Errors, Part, removeAt, replaceAt, useEditor } from "../use-editor.tsx";

export function TeachJourneyPage() {
  const { id = "" } = useParams();
  const load = useCallback(() => journeyDesk.read(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="chặng hành trình">
      {(chapter) =>
        chapter ? (
          <Editor key={chapter.id} initial={itemOf(chapter)} />
        ) : (
          <NotHere title="Không có chặng này">
            Có thể chặng của người khác hoặc đã bị xoá.{" "}
            <Link to="/soan/hanh-trinh">Về các chặng của bạn</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

/** Ải đang soạn: thêm tên và số câu của bộ câu hỏi để hiện, không gửi đi. */
type DraftLevel = SaveJourneyBody["levels"][number] & {
  quiz?: { title: string; count?: number; mine: boolean } | null;
  used?: boolean;
};
type Draft = Omit<SaveJourneyBody, "levels"> & { levels: DraftLevel[] };
type Item = Omit<TeacherJourney, "levels"> & { levels: DraftLevel[] };
const itemOf = (chapter: TeacherJourney): Item => ({
  ...chapter,
  levels: chapter.levels.map((l) => ({ ...l, quizId: l.quiz?.id ?? null })),
});

function Editor({ initial }: { initial: Item }) {
  const editor = useEditor<Item, Draft, typeof saveJourneyBodySchema>({
    initial,
    schema: saveJourneyBodySchema,
    send: async (content) => itemOf(await journeyDesk.save(initial.id, content)),
  });
  const { item: chapter, setItem, content, errors, edit, unsaved } = editor;
  const stepsOf = useShareSteps();
  const { busy, failure, run } = useTask();
  const navigate = useNavigate();
  const ready = chapter.missing.length === 0;
  return (
    <>
      <title>{`${chapter.title} - Soạn hành trình`}</title>
      {editor.leaveDialog}
      <DeskHead
        icon="signpost"
        title={chapter.title}
        back={{ to: "/soan/hanh-trinh", label: "Hành trình" }}
        lead={`${subjectName(chapter.subject)} lớp ${chapter.grade}. ${
          chapter.usedCount > 0
            ? `Đang nằm trong ${chapter.usedCount} bài giao.`
            : "Giao cho lớp ở trang bài giao, mục Hành trình."
        }`}
        actions={
          chapter.levels.length > 0 && (
            <>
              <ActionLink icon="check" to={`/soan/duyet/hanh-trinh/${chapter.id}`}>
                Duyệt câu hỏi
              </ActionLink>
              {subjectInfo(chapter.subject)?.open && (
                <ActionLink icon="view" to={`${journeyPath(chapter.subject)}?chang=${chapter.id}`}>
                  Chơi thử
                </ActionLink>
              )}
            </>
          )
        }
      >
        <div className="mt-3 border-t border-ke pt-3">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <ShareLamp share={chapter.share} />
            {stepsOf(chapter).map(({ action, label }) => (
              <Button
                key={action}
                icon={action === "open" ? "check" : "close"}
                variant="secondary"
                disabled={busy || (action === "open" && (unsaved || !ready))}
                onClick={() =>
                  void run(async () => {
                    const { share } = await journeyDesk.share(chapter.id, action);
                    if (!chapter.own && share === "private") await navigate("/soan/hanh-trinh");
                    else setItem({ ...chapter, share });
                  })
                }
              >
                {label}
              </Button>
            ))}
            {!ready && (
              <div className="min-w-0 flex-1 basis-60">
                <p>Còn thiếu trước khi giao hoặc mở:</p>
                <ul className="list-disc pl-5">
                  {chapter.missing.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <TaskFailure failure={failure} />
        </div>
      </DeskHead>
      <form {...editor.formProps} className="max-w-4xl pt-4">
        {editor.saveBar}
        <div className="grid min-w-0 gap-6 pt-6">
          <About content={content} errors={errors} edit={edit} />
          <Levels content={content} errors={errors} edit={edit} unsaved={unsaved} />
        </div>
      </form>
    </>
  );
}

interface EditProps {
  content: Draft;
  errors: Errors;
  edit: (change: Partial<Draft>) => void;
}

function About({ content, errors, edit }: EditProps) {
  return (
    <Part title="Chặng">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
        <TextField
          name="title"
          label="Tên chặng"
          maxLength={80}
          value={content.title}
          onChange={(e) => edit({ title: e.target.value })}
          error={errors.title}
        />
        <SelectField
          name="grade"
          label="Lớp"
          value={String(content.grade)}
          onChange={(e) => edit({ grade: Number(e.target.value) })}
          error={errors.grade}
        >
          {gradeOptions().map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </SelectField>
      </div>
      <TextAreaField
        name="summary"
        label="Giới thiệu"
        hint="Một hai câu học sinh đọc trước khi lên đường. Có thể bỏ trống."
        rows={2}
        maxLength={200}
        className="tq-tu-gian"
        value={content.summary}
        onChange={(e) => edit({ summary: e.target.value })}
        error={errors.summary}
      />
      <Chips
        name="freeOrder"
        legend="Thứ tự các ải"
        options={[
          { value: "lan-luot", label: "Qua ải trước mới mở ải sau" },
          { value: "tu-do", label: "Chọn ải nào trước cũng được" },
        ]}
        value={content.freeOrder ? "tu-do" : "lan-luot"}
        onChange={(v) => edit({ freeOrder: v === "tu-do" })}
      />
    </Part>
  );
}

function Levels({ content: { levels }, errors, edit, unsaved }: EditProps & { unsaved: boolean }) {
  const [picking, setPicking] = useState<number | null>(null);
  const hasBoss = levels.at(-1)?.kind === "boss";
  const normal = hasBoss ? levels.length - 1 : levels.length;
  const change = (i: number, to: Partial<DraftLevel>) => edit({ levels: replaceAt(levels, i, to) });
  const move = (from: number, to: number) => {
    const next = [...levels];
    next.splice(to, 0, ...next.splice(from, 1));
    edit({ levels: next });
  };
  const blank = (kind: "normal" | "boss"): DraftLevel => ({
    kind,
    title: "",
    goal: "",
    quizId: null,
  });
  return (
    <Part
      title="Các ải"
      note={`Mỗi lượt chơi bốc ${JOURNEY_QUESTIONS} câu trong bộ câu hỏi của ải. Soạn dư câu thì lượt sau các em gặp câu khác. Lần đầu qua ải được ${JOURNEY_XP.normal} XP, thắng Thần Hộ Môn được ${JOURNEY_XP.boss} XP.`}
    >
      {errors.levels && <p className="text-but-do">{errors.levels}</p>}
      <ol className={levels.length > 0 ? "tq-ds" : ""}>
        {levels.map((level, i) => {
          const boss = level.kind === "boss";
          const name = level.title || (boss ? "Thần Hộ Môn" : `ải ${i + 1}`);
          return (
            <li key={level.id ?? `moi-${i}`}>
              <div className="flex items-center gap-3">
                <img
                  src={boss ? JOURNEY_ART.levelBoss : JOURNEY_ART.levelOpen}
                  alt=""
                  width={44}
                  height={40}
                  className="object-contain"
                />
                <h3 className="min-w-0 flex-1 text-lg">{boss ? "Thần Hộ Môn" : `Ải ${i + 1}`}</h3>
                <div className="flex shrink-0">
                  {!boss && (
                    <>
                      <IconButton
                        icon="up"
                        label={`Đưa ${name} lên`}
                        disabled={i === 0}
                        onClick={() => move(i, i - 1)}
                      />
                      <IconButton
                        icon="down"
                        label={`Đưa ${name} xuống`}
                        disabled={i >= normal - 1}
                        onClick={() => move(i, i + 1)}
                      />
                    </>
                  )}
                  <IconButton
                    icon="trash"
                    label={level.used ? "Có người đã chơi nên không bỏ được" : `Bỏ ${name}`}
                    disabled={level.used}
                    onClick={() => edit({ levels: removeAt(levels, i) })}
                  />
                </div>
              </div>
              <div className="mt-2 grid gap-4 sm:grid-cols-2">
                <TextField
                  name={`levels.${i}.title`}
                  label="Tên"
                  placeholder={boss ? "Golem Phân Số" : "Rút gọn phân số"}
                  maxLength={60}
                  value={level.title}
                  onChange={(e) => change(i, { title: e.target.value })}
                  error={errors[`levels.${i}.title`]}
                />
                <TextField
                  name={`levels.${i}.goal`}
                  label="Mục tiêu"
                  placeholder={boss ? "Tổng hợp cả chặng" : "Rút gọn về phân số tối giản"}
                  maxLength={120}
                  value={level.goal}
                  onChange={(e) => change(i, { goal: e.target.value })}
                  error={errors[`levels.${i}.goal`]}
                />
              </div>
              <Questions
                level={level}
                unsaved={unsaved}
                error={errors[`levels.${i}.quizId`]}
                onPick={() => setPicking(i)}
                onMix={() => change(i, { quizId: null, quiz: null })}
              />
            </li>
          );
        })}
      </ol>
      {levels.length < MAX_LEVELS && (
        <div className="flex flex-wrap gap-3">
          <Button
            icon="plus"
            variant="secondary"
            onClick={() =>
              edit({
                levels: [...levels.slice(0, normal), blank("normal"), ...levels.slice(normal)],
              })
            }
          >
            Thêm ải
          </Button>
          {!hasBoss && (
            <Button
              icon="plus"
              variant="secondary"
              onClick={() => edit({ levels: [...levels, blank("boss")] })}
            >
              Thêm Thần Hộ Môn
            </Button>
          )}
        </div>
      )}
      {picking !== null && (
        <Dialog title="Chọn bộ câu hỏi" onClose={() => setPicking(null)}>
          <LibraryPicker
            type="quiz"
            label="Tìm bộ trắc nghiệm của bạn"
            empty="Không có bộ nào khớp mà chưa dùng trong chặng này."
            taken={levels.flatMap((l) => l.quizId ?? [])}
            onPick={({ id, title }) => {
              change(picking, { quizId: id, quiz: { title, mine: true } });
              setPicking(null);
            }}
          />
        </Dialog>
      )}
    </Part>
  );
}

/** Câu hỏi của một ải lấy từ đâu, và đi soạn chúng. */
function Questions({
  level: { kind, quiz, quizId },
  unsaved,
  error,
  onPick,
  onMix,
}: {
  level: DraftLevel;
  unsaved: boolean;
  error: string | undefined;
  onPick: () => void;
  onMix: () => void;
}) {
  const boss = kind === "boss";
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-md bg-nen px-4 py-3">
      <div className="min-w-0 flex-1 basis-60">
        <p className="wrap-anywhere">
          {quiz
            ? quiz.title
            : boss
              ? "Trộn câu của các ải trong chặng"
              : "Lưu bài thì ải này có một bộ câu hỏi trống để soạn"}
        </p>
        {quiz?.count !== undefined && (
          <p
            className={`text-sm ${quiz.count < JOURNEY_QUESTIONS ? "text-but-do" : "text-muc-nhat"}`}
          >
            {quiz.count} câu
            {quiz.count < JOURNEY_QUESTIONS && `, cần ít nhất ${JOURNEY_QUESTIONS}`}
          </p>
        )}
        {error && <p className="text-but-do">{error}</p>}
      </div>
      {quizId && !unsaved && (
        <ActionLink icon="edit" to={`/soan/trac-nghiem/${quizId}`}>
          Soạn câu hỏi
        </ActionLink>
      )}
      <Button variant="secondary" onClick={onPick}>
        {quiz ? "Đổi bộ khác" : boss ? "Dùng bộ riêng" : "Chọn bộ có sẵn"}
      </Button>
      {boss && quiz && (
        <Button variant="secondary" onClick={onMix}>
          Trộn các ải
        </Button>
      )}
    </div>
  );
}
