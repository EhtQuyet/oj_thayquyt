import {
  type Block,
  blockSchema,
  type BlockType,
  type LessonFiles,
  type LessonType,
  type TeacherLesson,
  updateLessonBodySchema,
} from "@thayquyt/contracts";
import { Button, Chips, Icon, TextField } from "@thayquyt/ui";
import { FormulaBar } from "../../formula-bar.tsx";
import { aiIdeas } from "../../lib/ai-ideas.ts";
import { type DragEvent, Fragment, useCallback, useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useParams } from "react-router";
import { ApiRequestError, fieldErrors } from "../../lib/api.ts";
import { duration, LESSON_TYPES, options } from "../../lib/course-labels.ts";
import { teaching } from "../../lib/teaching.ts";
import { useLeaveGuard } from "../../lib/use-leave-guard.tsx";
import { useLoad } from "../../lib/use-load.ts";
import { withMotion } from "../../lib/with-motion.ts";
import { LessonBlocks } from "../../lesson-blocks.tsx";
import { LoadView } from "../../load-view.tsx";
import { DeskHead } from "../../page-head.tsx";
import { useTask } from "../../task.tsx";
import { AiDraft } from "./ai-draft.tsx";
import { PieceView } from "./piece-view.tsx";
import { attach, type Piece, PIECE_TYPES, PIECES, place, toPiece } from "./pieces.ts";
import { Part, StudentPreview } from "./use-editor.tsx";
import { usePanes, Workbench } from "./workbench.tsx";

export function TeachLessonPage() {
  const { id = "" } = useParams();
  const load = useCallback(() => teaching.lesson(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="bài học">
      {(lesson) =>
        lesson.editable ? (
          <Workshop key={lesson.id} lesson={lesson} />
        ) : (
          <ReadOnly lesson={lesson} />
        )
      }
    </LoadView>
  );
}

const back = ({ course }: TeacherLesson) => ({
  to: `/soan/khoa/${course.id}`,
  label: course.title,
});
const lead = (type: LessonType, minutes: number) =>
  `Bài ${LESSON_TYPES[type].toLowerCase()}, học ${duration(minutes)}.`;

function ReadOnly({ lesson }: { lesson: TeacherLesson }) {
  const { title, type, durationMinutes, content, files } = lesson;
  return (
    <>
      <title>{`${title} - Xem bài`}</title>
      <DeskHead
        title={title}
        icon="book"
        back={back(lesson)}
        lead={`${lead(type, durationMinutes)} Khoá đang chờ duyệt hoặc đã cất nên bài này chỉ xem được.`}
      />
      <div className="mt-4 max-w-4xl">
        <Screen title={title} blocks={content.blocks} files={files} />
      </div>
    </>
  );
}

/** Đúng những gì các em sẽ đọc. */
function Screen({
  title,
  blocks,
  files,
  active,
  waiting = 0,
}: {
  title: string;
  blocks: Block[];
  files: LessonFiles;
  active?: number;
  waiting?: number;
}) {
  return (
    <StudentPreview title={title}>
      <div className="tq-man-hinh">
        {blocks.length === 0 && waiting === 0 && (
          <p className="text-muc-nhat">Thêm khối đầu tiên thì nội dung hiện ở đây.</p>
        )}
        <LessonBlocks blocks={blocks} files={files} active={active} />
        {waiting > 0 && (
          <p className="mt-5 text-muc-nhat">{waiting} khối chưa điền xong nên chưa hiện.</p>
        )}
      </div>
    </StudentPreview>
  );
}

interface Draft {
  title: string;
  type: LessonType;
  durationMinutes: string;
  pieces: Piece[];
}
/** Thứ đang được kéo: khối mới từ khay, hoặc khối đã ghép. */
type Drag = { type: BlockType } | { key: number };

function Workshop({ lesson }: { lesson: TeacherLesson }) {
  const [draft, setDraft] = useState<Draft>(() => ({
    title: lesson.title,
    type: lesson.type,
    durationMinutes: String(lesson.durationMinutes),
    pieces: lesson.content.blocks.map(toPiece),
  }));
  // Bản nháp là dữ liệu bất biến nên khác tham chiếu nghĩa là có sửa.
  const [saved, setSaved] = useState(draft);
  // Chỉ thêm, không bớt: lấy lại khối đã bỏ thì ảnh vẫn còn.
  const [files, setFiles] = useState(lesson.files);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [activeKey, setActiveKey] = useState<number | null>(null);
  const [removed, setRemoved] = useState<{ piece: Piece; index: number } | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const focusKey = useRef<number | null>(null);
  const panes = usePanes(
    { "noi-dung": ["content"], "thong-tin": ["title", "type", "durationMinutes"] },
    "noi-dung",
  );
  const formId = useId();
  const { busy, failure, run } = useTask();
  const dirty = draft !== saved;
  const leaveDialog = useLeaveGuard(dirty);

  const { pieces } = draft;
  const { subject } = lesson.course;
  const coding = subject === "informatics";
  const activeIndex = pieces.findIndex((p) => p.key === activeKey);
  const change = (next: Partial<Draft>) => setDraft((d) => ({ ...d, ...next }));

  function arrange(next: Piece[]) {
    withMotion(() => {
      // Lỗi được đánh số theo vị trí khối, đổi vị trí thì không còn đúng.
      setErrors({});
      setDrag(null);
      setSlot(null);
      change({ pieces: next });
    });
  }
  function insert(block: Block, at: number) {
    const piece = toPiece(block);
    focusKey.current = piece.key;
    setActiveKey(piece.key);
    setRemoved(null);
    arrange([...pieces.slice(0, at), piece, ...pieces.slice(at)]);
  }
  const insertAfterActive = (type: BlockType) =>
    insert(PIECES[type].empty(), activeIndex === -1 ? pieces.length : activeIndex + 1);
  // Tải tệp mất vài giây, trong lúc đó thầy cô có thể đã sửa hay dời khối, nên sửa trên bản mới nhất.
  const replaceBlock = (key: number, next: (block: Block) => Block) =>
    setDraft((d) => ({
      ...d,
      pieces: d.pieces.map((p) => (p.key === key ? { ...p, block: next(p.block) } : p)),
    }));
  function move(index: number, step: -1 | 1) {
    if (pieces[index + step]) arrange(place(pieces, index, step === 1 ? index + 2 : index - 1));
  }
  function remove(index: number) {
    const piece = pieces[index];
    if (!piece) return;
    setRemoved({ piece, index });
    arrange(pieces.filter((p) => p !== piece));
  }

  // Khối vừa thêm thì đặt con trỏ vào ô đầu tiên để gõ luôn.
  useEffect(() => {
    if (focusKey.current === null) return;
    const piece = document.getElementById(`khoi-${focusKey.current}`);
    focusKey.current = null;
    piece?.querySelector<HTMLElement>(":is(input:not([type=radio]), textarea)")?.focus();
  }, [pieces]);

  function save() {
    if (busy || !dirty) return;
    const { title, type, durationMinutes } = draft;
    const parsed = updateLessonBodySchema.safeParse({
      title,
      type,
      durationMinutes,
      content: { blocks: pieces.map((p) => p.block) },
    });
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message,
      }));
      const first = issues[0]?.path;
      // Mở đúng phần có ô sai trước, ô đang ẩn thì không đặt con trỏ vào được.
      flushSync(() => {
        setErrors(fieldErrors(issues));
        if (first) panes.reveal(first);
      });
      if (first) document.getElementById(first)?.focus();
      return;
    }
    setErrors({});
    void run(async () => {
      try {
        await teaching.updateLesson(lesson.id, parsed.data);
        setSaved(draft);
        setRemoved(null);
        panes.markAi([]);
      } catch (error) {
        if (error instanceof ApiRequestError) setErrors(error.fields);
        throw error;
      }
    });
  }

  function dragOver(event: DragEvent, index: number) {
    if (!drag) return;
    event.preventDefault();
    const box = event.currentTarget.getBoundingClientRect();
    setSlot(event.clientY < box.top + box.height / 2 ? index : index + 1);
  }
  function drop(event: DragEvent) {
    event.preventDefault();
    const at = slot ?? pieces.length;
    if (!drag) return;
    if ("type" in drag) return insert(PIECES[drag.type].empty(), at);
    arrange(
      place(
        pieces,
        pieces.findIndex((p) => p.key === drag.key),
        at,
      ),
    );
  }
  function startDrag(event: DragEvent, what: Drag) {
    event.dataTransfer.effectAllowed = "copyMove";
    // Firefox chỉ bắt đầu kéo khi có dữ liệu.
    event.dataTransfer.setData("text/plain", "khoi");
    const piece = event.currentTarget.closest(".tq-khoi-bai");
    if (piece) event.dataTransfer.setDragImage(piece, 16, 16);
    setDrag(what);
  }
  function endDrag() {
    setDrag(null);
    setSlot(null);
  }

  // Số thứ tự trong màn xem thử khác số khối vì khối chưa điền xong không hiện.
  const shown = pieces.flatMap((piece) => {
    const parsed = blockSchema.safeParse(piece.block);
    return parsed.success ? [{ key: piece.key, block: parsed.data }] : [];
  });
  return (
    <>
      <title>{`${draft.title} - Soạn bài`}</title>
      {leaveDialog}
      <Workbench
        title={draft.title || "Bài chưa có tên"}
        icon="book"
        back={back(lesson)}
        lead={lead(draft.type, Number(draft.durationMinutes) || 0)}
        panes={panes}
        errors={errors}
        save={{ form: formId, label: "Lưu bài", busy, unsaved: dirty, failure }}
        preview={
          <Screen
            title={draft.title}
            blocks={shown.map((s) => s.block)}
            files={files}
            active={shown.findIndex((s) => s.key === activeKey)}
            waiting={pieces.length - shown.length}
          />
        }
        ai={
          <AiDraft
            kind="lesson"
            title={draft.title}
            about="AI thêm vào cuối bài. Ảnh và video thì thầy cô tự thêm."
            makes={["Tiêu đề nhỏ", "Đoạn văn", ...(coding ? ["Đoạn code"] : ["Công thức"])]}
            ideas={aiIdeas(subject).lesson}
            placeholder="Dạy điều gì, muốn ví dụ thế nào, các em hay nhầm ở đâu."
            options={{ subject }}
            onDraft={({ blocks }) => {
              const added = blocks.map(toPiece);
              const keys = new Set(added.map((p) => p.key));
              arrange([...pieces, ...added]);
              panes.markAi(["noi-dung"]);
              return {
                text: `Đã thêm ${added.length} khối vào cuối bài. ${coding ? "Đọc lại, chạy thử các đoạn code" : "Đọc lại, tính lại các ví dụ"} rồi bấm Lưu bài.`,
                undo: () => {
                  setDraft((d) => ({ ...d, pieces: d.pieces.filter((p) => !keys.has(p.key)) }));
                  panes.markAi([]);
                },
              };
            }}
          />
        }
        frame={(body) => (
          <form
            id={formId}
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
                e.preventDefault();
                save();
              }
              if (
                e.altKey &&
                activeIndex !== -1 &&
                (e.key === "ArrowUp" || e.key === "ArrowDown")
              ) {
                e.preventDefault();
                focusKey.current = activeKey;
                move(activeIndex, e.key === "ArrowUp" ? -1 : 1);
              }
            }}
          >
            {body}
          </form>
        )}
        parts={{
          "noi-dung": {
            label: "Nội dung",
            count: pieces.length,
            body: (
              <FormulaBar subject={subject}>
                <div
                  onDragOver={(e) => {
                    if (drag) e.preventDefault();
                  }}
                  onDrop={drop}
                >
                  {errors["content.blocks"] && (
                    <p className="mb-3 text-but-do">{errors["content.blocks"]}</p>
                  )}
                  {pieces.length === 0 && (
                    <div className="tq-khung p-6">
                      <h2 className="text-xl">Bài chưa có nội dung</h2>
                      <p className="mt-1 text-muc-nhat">
                        Bài học ghép từ nhiều khối: đoạn văn, đoạn code, ảnh, video. Bấm một loại ở
                        thanh dưới để bắt đầu.
                      </p>
                    </div>
                  )}
                  <ol aria-label="Các khối của bài" className="grid gap-3">
                    {pieces.map((piece, i) => (
                      <Fragment key={piece.key}>
                        {drag && slot === i && <li aria-hidden="true" className="tq-cho-tha" />}
                        <li
                          id={`khoi-${piece.key}`}
                          className="min-w-0"
                          style={{ viewTransitionName: `khoi-${piece.key}` }}
                          onFocus={() => setActiveKey(piece.key)}
                          onDragOver={(e) => dragOver(e, i)}
                        >
                          <PieceView
                            piece={piece}
                            index={i}
                            count={pieces.length}
                            active={piece.key === activeKey}
                            dragging={drag !== null && "key" in drag && drag.key === piece.key}
                            errors={errors}
                            files={files}
                            onChange={(block) => replaceBlock(piece.key, () => block)}
                            onFile={(file) => {
                              setFiles((all) => ({ ...all, [file.id]: file }));
                              replaceBlock(piece.key, (now) => attach(now, file));
                            }}
                            onMove={(step) => move(i, step)}
                            onCopy={() => insert(piece.block, i + 1)}
                            onRemove={() => remove(i)}
                            onDragStart={(e) => startDrag(e, { key: piece.key })}
                            onDragEnd={endDrag}
                          />
                        </li>
                      </Fragment>
                    ))}
                    {drag && slot === pieces.length && (
                      <li aria-hidden="true" className="tq-cho-tha" />
                    )}
                  </ol>
                  {removed && (
                    <p role="status" className="mt-3 flex flex-wrap items-center gap-3">
                      Đã bỏ khối {PIECES[removed.piece.block.type].name}.
                      <Button
                        variant="secondary"
                        onClick={() => {
                          const { piece, index } = removed;
                          setRemoved(null);
                          arrange([...pieces.slice(0, index), piece, ...pieces.slice(index)]);
                        }}
                      >
                        Lấy lại
                      </Button>
                    </p>
                  )}
                  <Tray
                    hint={
                      activeIndex === -1 || pieces.length === 0
                        ? "Thêm vào cuối bài"
                        : `Thêm sau khối ${activeIndex + 1}`
                    }
                    onPick={insertAfterActive}
                    onDragStart={(e, type) => startDrag(e, { type })}
                    onDragEnd={endDrag}
                  />
                </div>
              </FormulaBar>
            ),
          },
          "thong-tin": {
            label: "Thông tin bài",
            body: <Info draft={draft} errors={errors} onChange={change} />,
          },
        }}
      />
    </>
  );
}

function Info({
  draft,
  errors,
  onChange,
}: {
  draft: Draft;
  errors: Record<string, string>;
  onChange: (next: Partial<Draft>) => void;
}) {
  return (
    <Part title="Thông tin bài" note="Hiện ở mục lục của khoá và đầu trang bài học.">
      <TextField
        name="title"
        label="Tên bài"
        maxLength={120}
        value={draft.title}
        onChange={(e) => onChange({ title: e.target.value })}
        error={errors.title}
      />
      <div className="flex flex-wrap gap-x-8 gap-y-4">
        <Chips
          name="type"
          legend="Loại bài"
          options={options(LESSON_TYPES)}
          value={draft.type}
          onChange={(type) => onChange({ type: type as LessonType })}
        />
        <div className="w-28">
          <TextField
            name="durationMinutes"
            label="Số phút học"
            type="number"
            min={1}
            max={300}
            value={draft.durationMinutes}
            onChange={(e) => onChange({ durationMinutes: e.target.value })}
            error={errors.durationMinutes}
          />
        </div>
      </div>
    </Part>
  );
}

/** Thanh thêm khối, dính ở đáy màn hình để bài dài vẫn với tới. Bấm để thêm, hoặc kéo vào chỗ cần. */
function Tray({
  hint,
  onPick,
  onDragStart,
  onDragEnd,
}: {
  hint: string;
  onPick: (type: BlockType) => void;
  onDragStart: (event: DragEvent, type: BlockType) => void;
  onDragEnd: () => void;
}) {
  return (
    <section
      aria-label="Thêm khối"
      className="tq-khung tq-khay"
      title="Alt+↑ hoặc Alt+↓ để đổi chỗ khối đang gõ"
      style={{ viewTransitionName: "khay-khoi" }}
    >
      <p className="text-sm text-muc-nhat">{hint}</p>
      <ul>
        {PIECE_TYPES.map((type) => (
          <li key={type}>
            <button
              type="button"
              draggable
              data-loai={type}
              onClick={() => onPick(type)}
              onDragStart={(e) => onDragStart(e, type)}
              onDragEnd={onDragEnd}
            >
              <span className="tq-loai">
                <Icon name={PIECES[type].icon} />
              </span>
              <span className="sr-only">Ghép khối </span>
              {PIECES[type].name}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
