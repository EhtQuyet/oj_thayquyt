import {
  type Block,
  blockSchema,
  type BlockType,
  type LessonFiles,
  type LessonType,
  type TeacherLesson,
  updateLessonBodySchema,
} from "@thayquyt/contracts";
import { Button, Chips, TextField } from "@thayquyt/ui";
import { type DragEvent, Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { ApiRequestError, fieldErrors } from "../../lib/api.ts";
import { LESSON_TYPES, options } from "../../lib/course-labels.ts";
import { teaching } from "../../lib/teaching.ts";
import { useLeaveGuard } from "../../lib/use-leave-guard.tsx";
import { useLoad } from "../../lib/use-load.ts";
import { withMotion } from "../../lib/with-motion.ts";
import { LessonBlocks } from "../../lesson-blocks.tsx";
import { LoadView } from "../../load-view.tsx";
import { TaskFailure, useTask } from "../../task.tsx";
import { AiDraft } from "./ai-draft.tsx";
import { PieceView } from "./piece-view.tsx";
import { attach, type Piece, PIECE_TYPES, PIECES, place, toPiece } from "./pieces.ts";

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

function BackLink({ lesson }: { lesson: TeacherLesson }) {
  return (
    <Link
      to={`/soan/khoa/${lesson.course.id}`}
      className="inline-flex min-h-11 min-w-0 items-center"
    >
      <span className="truncate">{lesson.course.title}</span>
    </Link>
  );
}

function ReadOnly({ lesson }: { lesson: TeacherLesson }) {
  return (
    <div className="tq-mo pb-8">
      <title>{`${lesson.title} - Xem bài`}</title>
      <h1 className="sr-only">Xem bài học</h1>
      {/* soi-bo-qua: h1, khu soạn có thanh riêng */}
      <BackLink lesson={lesson} />
      <p className="mt-1 mb-6 text-muc-nhat">
        Khoá đang chờ duyệt hoặc đã cất nên bài này chỉ xem được.
      </p>
      <Screen title={lesson.title} blocks={lesson.content.blocks} files={lesson.files} />
    </div>
  );
}

/** Màn hình học sinh: đúng những gì các em sẽ đọc. */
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
    <section aria-label="Màn hình học sinh" className="tq-khung tq-man-hinh">
      <div className="px-5 py-6 sm:px-8">
        <h2 className="mb-6 text-3xl wrap-anywhere">{title || "Bài chưa có tên"}</h2>
        {blocks.length === 0 && waiting === 0 && (
          <p className="text-muc-nhat">Ghép khối đầu tiên thì nội dung hiện ở đây.</p>
        )}
        <LessonBlocks blocks={blocks} files={files} active={active} />
        {waiting > 0 && (
          <p className="mt-5 text-muc-nhat">{waiting} khối chưa điền xong nên chưa hiện.</p>
        )}
      </div>
    </section>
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
  const [viewing, setViewing] = useState(false);
  const focusKey = useRef<number | null>(null);
  const { busy, failure, run } = useTask();
  const dirty = draft !== saved;
  const leaveDialog = useLeaveGuard(dirty);

  const { pieces } = draft;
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
    piece?.querySelector<HTMLElement>(".tq-ruot :is(input:not([type=radio]), textarea)")?.focus();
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
      setErrors(fieldErrors(issues));
      setViewing(false);
      const first = issues[0]?.path;
      if (first) document.getElementById(first)?.focus();
      return;
    }
    setErrors({});
    void run(async () => {
      try {
        await teaching.updateLesson(lesson.id, parsed.data);
        setSaved(draft);
        setRemoved(null);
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
    const piece = event.currentTarget.closest(".tq-manh");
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
  const failed = Object.keys(errors).length;
  const lamp = failed > 0 ? "do" : dirty ? "vang" : "xanh";

  return (
    <div className="pb-8">
      <title>{`${draft.title} - Soạn bài`}</title>
      <h1 className="sr-only">Soạn bài học</h1>
      {leaveDialog}
      <div className="my-3">
        <AiDraft
          fold
          kind="lesson"
          title={draft.title}
          about="AI ghép thêm vào cuối bài. Ảnh và video thì thầy cô tự thêm."
          makes={["Tiêu đề nhỏ", "Đoạn văn", "Đoạn code"]}
          ideas={["Biến là gì, khai báo int, lỗi hay gặp là quên gán giá trị."]}
          placeholder="Giải thích biến là gì bằng hình ảnh chiếc hộp có nhãn, cách khai báo int, một lỗi hay gặp là quên gán giá trị."
          options={{}}
          onDraft={({ blocks }) => {
            const added = blocks.map(toPiece);
            const keys = new Set(added.map((p) => p.key));
            arrange([...pieces, ...added]);
            return {
              text: `Đã ghép thêm ${added.length} khối vào cuối bài. Đọc lại, chạy thử các đoạn code rồi bấm Lưu bài.`,
              undo: () =>
                setDraft((d) => ({ ...d, pieces: d.pieces.filter((p) => !keys.has(p.key)) })),
            };
          }}
        />
      </div>
      <form
        noValidate
        className="tq-rong"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
            e.preventDefault();
            save();
          }
          if (e.altKey && activeIndex !== -1 && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
            e.preventDefault();
            focusKey.current = activeKey;
            move(activeIndex, e.key === "ArrowUp" ? -1 : 1);
          }
        }}
      >
        <div
          className="sticky top-(--dau) z-10 flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-muc bg-nen py-2"
          style={{ viewTransitionName: "thanh-may" }}
        >
          <div className="flex min-w-0 flex-1 basis-40">
            <BackLink lesson={lesson} />
          </div>
          <p role="status" className="flex items-center gap-2 text-sm">
            <span className="tq-led" data-den={lamp} />
            {busy
              ? "Đang lưu"
              : failed > 0
                ? `Còn ${failed} ô cần sửa`
                : dirty
                  ? "Chưa lưu"
                  : "Đã lưu"}
          </p>
          <Button variant="secondary" aria-pressed={viewing} onClick={() => setViewing(!viewing)}>
            {viewing ? "Lắp tiếp" : "Xem thử"}
          </Button>
          <Button type="submit" disabled={busy || !dirty} title="Ctrl+S">
            Lưu bài
          </Button>
        </div>
        <TaskFailure failure={failure} />

        <div
          className={
            viewing
              ? "mx-auto max-w-4xl pt-6"
              : "grid gap-x-8 gap-y-6 pt-6 lg:grid-cols-[12rem_minmax(0,1fr)_minmax(0,1fr)]"
          }
        >
          {!viewing && (
            <>
              <Tray
                hint={
                  activeIndex === -1
                    ? "Bấm để ghép vào cuối bài, hoặc kéo tới chỗ cần."
                    : `Bấm để ghép ngay sau khối ${activeIndex + 1}.`
                }
                onPick={insertAfterActive}
                onDragStart={(e, type) => startDrag(e, { type })}
                onDragEnd={endDrag}
              />
              <div
                className="isolate min-w-0"
                onDragOver={(e) => {
                  if (drag) e.preventDefault();
                }}
                onDrop={drop}
              >
                <div className="relative" style={{ zIndex: pieces.length + 1 }}>
                  <Opening draft={draft} errors={errors} onChange={change} />
                </div>
                {errors["content.blocks"] && (
                  <p className="mt-3 text-but-do">{errors["content.blocks"]}</p>
                )}
                <ol aria-label="Các khối của bài">
                  {pieces.map((piece, i) => (
                    <Fragment key={piece.key}>
                      {drag && slot === i && <li aria-hidden="true" className="tq-cho-tha" />}
                      <li
                        id={`khoi-${piece.key}`}
                        className="relative pt-[3px]"
                        // Khối trên nằm trước khối dưới để mấu ghép không bị che.
                        style={{
                          viewTransitionName: `khoi-${piece.key}`,
                          zIndex: pieces.length - i,
                        }}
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
                <div className="tq-manh mt-[3px]" data-loai="ket">
                  <strong>Học xong, sang bài tiếp</strong>
                </div>
                {removed && (
                  <p role="status" className="mt-4 flex flex-wrap items-center gap-3">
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
              </div>
            </>
          )}
          <div
            className={
              viewing
                ? ""
                : "hidden min-w-0 self-start lg:sticky lg:top-[calc(var(--dau)+5rem)] lg:block lg:max-h-[calc(100dvh-var(--dau)-6rem)] lg:overflow-y-auto"
            }
          >
            <Screen
              title={draft.title}
              blocks={shown.map((s) => s.block)}
              files={files}
              active={viewing ? undefined : shown.findIndex((s) => s.key === activeKey)}
              waiting={pieces.length - shown.length}
            />
          </div>
        </div>
      </form>
    </div>
  );
}

/** Khối mở đầu hình mũ, giống khối sự kiện của Scratch. */
function Opening({
  draft,
  errors,
  onChange,
}: {
  draft: Draft;
  errors: Record<string, string>;
  onChange: (next: Partial<Draft>) => void;
}) {
  return (
    <div className="tq-manh" data-loai="mo-dau">
      <p className="flex min-h-11 items-center px-4">Khi học sinh mở bài</p>
      <div className="tq-ruot grid gap-4">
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
      </div>
    </div>
  );
}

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
      aria-labelledby="khay-khoi"
      className="z-10 min-w-0 self-start bg-nen max-lg:order-last max-lg:sticky max-lg:bottom-(--day) max-lg:border-t max-lg:border-muc max-lg:py-2 lg:sticky lg:top-[calc(var(--dau)+5rem)]"
      style={{ viewTransitionName: "khay-khoi" }}
    >
      <h2 id="khay-khoi" className="font-chinh text-lg max-lg:sr-only">
        Khay khối
      </h2>
      <ul className="flex gap-2 max-lg:overflow-x-auto max-lg:pb-3 lg:mt-3 lg:flex-col lg:gap-4">
        {PIECE_TYPES.map((type) => (
          <li key={type} className="shrink-0">
            <button
              type="button"
              draggable
              className="tq-manh flex min-h-11 w-full cursor-grab items-center gap-2 px-3 py-0 text-left"
              data-loai={type}
              onClick={() => onPick(type)}
              onDragStart={(e) => onDragStart(e, type)}
              onDragEnd={onDragEnd}
            >
              <span aria-hidden="true" className="font-ma w-8 text-[0.9375rem]">
                {PIECES[type].mark}
              </span>
              <span className="sr-only">Ghép khối </span>
              {PIECES[type].name}
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-5 text-sm text-muc-nhat max-lg:hidden">{hint}</p>
      <p className="mt-3 text-sm text-muc-nhat max-lg:hidden">
        Ctrl+S để lưu. Alt+↑ hoặc Alt+↓ để đổi chỗ khối đang gõ.
      </p>
    </section>
  );
}
