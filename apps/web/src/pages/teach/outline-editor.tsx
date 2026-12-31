import type { OutlineBody, TeacherCourse } from "@thayquyt/contracts";
import { Button, Icon, IconButton, useConfirm } from "@thayquyt/ui";
import { type DragEvent, useState } from "react";
import { Link, useNavigate } from "react-router";
import { duration, LESSON_TYPES } from "../../lib/course-labels.ts";
import { teaching } from "../../lib/teaching.ts";
import { withMotion } from "../../lib/with-motion.ts";
import { TaskFailure, useTask } from "../../task.tsx";
import { applyOutline, moveLesson, moveModule, placeLesson } from "./outline.ts";

type Module = TeacherCourse["modules"][number];
type Lesson = Module["lessons"][number];
interface Slot {
  moduleId: string;
  index: number;
}

/** Mục lục kéo thả được: bài trong chương, và bài từ chương này sang chương khác. */
export function OutlineEditor({
  course,
  onChange,
}: {
  course: TeacherCourse;
  onChange: (course: TeacherCourse) => void;
}) {
  const navigate = useNavigate();
  const { busy, failure, run } = useTask();
  const [ask, dialog] = useConfirm();
  const [dragging, setDragging] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const { editable, modules } = course;

  const save = (work: () => Promise<TeacherCourse>) => run(async () => onChange(await work()));

  /** Đổi chỗ ngay trên màn hình rồi mới lưu; lưu hỏng thì trả về thứ tự cũ. */
  async function reorder(outline: OutlineBody | null) {
    if (!outline || busy) return;
    withMotion(() => onChange(applyOutline(course, outline)));
    const done = await save(() => teaching.saveOutline(course.id, outline));
    if (!done) withMotion(() => onChange(course));
  }

  function over(event: DragEvent, moduleId: string, index: number) {
    if (!dragging) return;
    event.preventDefault();
    event.stopPropagation();
    const box = event.currentTarget.getBoundingClientRect();
    setSlot({ moduleId, index: event.clientY < box.top + box.height / 2 ? index : index + 1 });
  }
  function endDrag() {
    setDragging(null);
    setSlot(null);
  }
  function drop(event: DragEvent) {
    event.preventDefault();
    if (dragging && slot) {
      void reorder(placeLesson(course, dragging, slot.moduleId, slot.index));
    }
    endDrag();
  }

  async function removeLesson(lesson: Lesson) {
    const yes = await ask({
      title: `Xoá bài "${lesson.title}"?`,
      text:
        course.liveVersion === null
          ? "Nội dung bài này sẽ mất, không lấy lại được."
          : "Nội dung bài này sẽ mất, không lấy lại được. Học sinh vẫn đọc được bài tới lần xuất bản sau.",
      action: "Xoá bài",
    });
    if (yes) void save(() => teaching.removeLesson(lesson.id));
  }

  const starts = modules.map((_, m) =>
    modules.slice(0, m).reduce((n, other) => n + other.lessons.length, 1),
  );

  return (
    <section aria-labelledby="muc-luc" className="min-w-0">
      {dialog}
      <h2 id="muc-luc" className="text-xl">
        Mục lục
      </h2>
      {editable && modules.some((m) => m.lessons.length > 0) && (
        <p className="mt-1 text-sm text-muc-nhat max-sm:hidden pointer-coarse:hidden">
          Kéo tay nắm để đổi chỗ bài.
        </p>
      )}
      <TaskFailure failure={failure} />
      {modules.map((module, m) => (
        <section
          key={module.id}
          aria-label={`Chương ${m + 1}`}
          className="tq-khung mt-5 px-5 pt-3 pb-5"
          onDragOver={(e) => over(e, module.id, module.lessons.length)}
          onDrop={drop}
        >
          <ModuleHead
            module={module}
            number={m + 1}
            editable={editable}
            busy={busy}
            up={moveModule(course, m, -1)}
            down={moveModule(course, m, 1)}
            onMove={(outline) => void reorder(outline)}
            onRename={(title) => save(() => teaching.renameModule(module.id, title))}
            onRemove={() => void save(() => teaching.removeModule(module.id))}
          />
          <ol>
            {module.lessons.map((lesson, l) => {
              const here = slot?.moduleId === module.id ? slot.index : null;
              return (
                <li
                  key={lesson.id}
                  className="relative flex items-center gap-1 border-b border-ke py-1.5 sm:gap-2"
                  style={{ viewTransitionName: `bai-${lesson.id}` }}
                  data-tha={
                    dragging && (here === l || (l === module.lessons.length - 1 && here === l + 1))
                      ? here === l
                        ? "tren"
                        : "duoi"
                      : undefined
                  }
                  onDragOver={(e) => over(e, module.id, l)}
                >
                  {editable && (
                    <span
                      draggable={!busy}
                      title="Kéo để đổi chỗ"
                      className="cursor-grab py-3 text-muc-nhat max-sm:hidden pointer-coarse:hidden"
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", "bai");
                        const row = e.currentTarget.closest("li");
                        if (row) e.dataTransfer.setDragImage(row, 12, 20);
                        setDragging(lesson.id);
                      }}
                      onDragEnd={endDrag}
                    >
                      <Icon name="grip" />
                    </span>
                  )}
                  <span
                    aria-hidden="true"
                    className="tq-o shrink-0 max-sm:hidden"
                    data-trang-thai={lesson.blockCount === 0 ? "locked" : undefined}
                  >
                    {(starts[m] ?? 1) + l}
                  </span>
                  <Link
                    to={`/soan/bai/${lesson.id}`}
                    className="min-w-0 flex-1 px-2 py-1 text-muc no-underline hover:underline"
                  >
                    <span className="block wrap-anywhere">{lesson.title}</span>
                    <span className="block text-sm text-muc-nhat">
                      {lesson.blockCount === 0
                        ? "Chưa có khối nào"
                        : `${LESSON_TYPES[lesson.type]}, ${duration(lesson.durationMinutes)}, ${lesson.blockCount} khối`}
                    </span>
                  </Link>
                  {editable && (
                    <span className="flex shrink-0 text-muc-nhat">
                      <MoveButtons
                        what={`bài ${lesson.title}`}
                        busy={busy}
                        up={moveLesson(course, m, l, -1)}
                        down={moveLesson(course, m, l, 1)}
                        onMove={(outline) => void reorder(outline)}
                      />
                      <IconButton
                        icon="trash"
                        label={`Xoá bài ${lesson.title}`}
                        disabled={busy}
                        onClick={() => void removeLesson(lesson)}
                      />
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
          {module.lessons.length === 0 && dragging && (
            <div className="tq-cho-tha" aria-hidden="true" />
          )}
          {editable && (
            <AddRow
              label={`Tên bài mới ở chương ${m + 1}`}
              placeholder="Tên bài mới"
              action="Thêm bài"
              busy={busy}
              onAdd={(title) =>
                run(async () => {
                  const lesson = await teaching.addLesson(module.id, title);
                  await navigate(`/soan/bai/${lesson.id}`);
                })
              }
            />
          )}
        </section>
      ))}
      {editable && (
        <div className="mt-8 rounded-lg border border-dashed border-vien px-4 py-2">
          <AddRow
            label="Tên chương mới"
            placeholder={modules.length === 0 ? "Chương 1 nói về gì?" : "Tên chương mới"}
            action="Thêm chương"
            busy={busy}
            onAdd={(title) => save(() => teaching.addModule(course.id, title))}
          />
        </div>
      )}
    </section>
  );
}

function ModuleHead({
  module,
  number,
  editable,
  busy,
  up,
  down,
  onMove,
  onRename,
  onRemove,
}: {
  module: Module;
  number: number;
  editable: boolean;
  busy: boolean;
  up: OutlineBody | null;
  down: OutlineBody | null;
  onMove: (outline: OutlineBody) => void;
  onRename: (title: string) => Promise<boolean>;
  onRemove: () => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  if (draft !== null) {
    return (
      <form
        className="flex items-center gap-2 border-b border-muc pb-2"
        onSubmit={(e) => {
          e.preventDefault();
          const title = draft.trim();
          if (title === "" || title === module.title) return setDraft(null);
          void onRename(title).then((done) => done && setDraft(null));
        }}
        onKeyDown={(e) => e.key === "Escape" && setDraft(null)}
      >
        <input
          autoFocus
          className="tq-o-nhap min-w-0"
          aria-label={`Tên chương ${number}`}
          maxLength={120}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <Button icon="edit" type="submit" variant="secondary" disabled={busy} className="shrink-0">
          Đổi tên
        </Button>
      </form>
    );
  }
  return (
    <div className="flex items-center gap-2 border-b border-muc">
      <h3 className="min-w-0 flex-1 py-2 text-xl wrap-anywhere">
        Chương {number}. {module.title}
      </h3>
      {editable && (
        <span className="flex shrink-0 text-muc-nhat">
          <IconButton
            icon="edit"
            label={`Đổi tên chương ${module.title}`}
            disabled={busy}
            onClick={() => setDraft(module.title)}
          />
          <MoveButtons
            what={`chương ${module.title}`}
            busy={busy}
            up={up}
            down={down}
            onMove={onMove}
          />
          {module.lessons.length === 0 && (
            <IconButton
              icon="trash"
              label={`Xoá chương ${module.title}`}
              disabled={busy}
              onClick={onRemove}
            />
          )}
        </span>
      )}
    </div>
  );
}

function MoveButtons({
  what,
  busy,
  up,
  down,
  onMove,
}: {
  what: string;
  busy: boolean;
  up: OutlineBody | null;
  down: OutlineBody | null;
  onMove: (outline: OutlineBody) => void;
}) {
  return (
    <>
      <IconButton
        icon="up"
        label={`Đưa ${what} lên`}
        disabled={busy || !up}
        onClick={() => up && onMove(up)}
      />
      <IconButton
        icon="down"
        label={`Đưa ${what} xuống`}
        disabled={busy || !down}
        onClick={() => down && onMove(down)}
      />
    </>
  );
}

function AddRow({
  label,
  placeholder,
  action,
  busy,
  onAdd,
}: {
  label: string;
  placeholder: string;
  action: string;
  busy: boolean;
  onAdd: (title: string) => Promise<boolean>;
}) {
  const [title, setTitle] = useState("");
  return (
    <form
      className="flex gap-3 py-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim()) void onAdd(title.trim()).then((done) => done && setTitle(""));
      }}
    >
      <input
        className="tq-o-nhap min-w-0 flex-1"
        aria-label={label}
        placeholder={placeholder}
        maxLength={120}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <Button icon="plus" type="submit" variant="secondary" className="shrink-0" disabled={busy}>
        {action}
      </Button>
    </form>
  );
}
