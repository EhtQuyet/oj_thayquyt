import { type CourseAction, type TeacherCourse, updateCourseBodySchema } from "@thayquyt/contracts";
import { Button, SelectField, TextAreaField, TextField } from "@thayquyt/ui";
import { type FormEvent, useCallback, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api } from "../../lib/api.ts";
import { duration, LESSON_TYPES } from "../../lib/course-labels.ts";
import { teaching } from "../../lib/teaching.ts";
import { useLeaveGuard } from "../../lib/use-leave-guard.ts";
import { useLoad } from "../../lib/use-load.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { LoadView } from "../../load-view.tsx";
import { FormFailure } from "../account/parts.tsx";
import { LanguageAndDifficulty, StatusText } from "./courses.tsx";
import { moveLesson, moveModule } from "./outline.ts";
import { TaskFailure, useTask } from "../../task.tsx";

export function TeachCoursePage() {
  const { id = "" } = useParams();
  const load = useCallback(() => teaching.course(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView state={state} retry={retry} what="khoá học">
      {(course) => <Editor key={course.id} initial={course} />}
    </LoadView>
  );
}

function Editor({ initial }: { initial: TeacherCourse }) {
  const [course, setCourse] = useState(initial);
  const [dirty, setDirty] = useState(false);
  useLeaveGuard(dirty);
  return (
    <>
      <title>{`${course.title} - Soạn khoá học`}</title>
      <p>
        <Link to="/soan">Các khoá đang soạn</Link>
      </p>
      <h1 className="mt-1 text-3xl wrap-anywhere">{course.title}</h1>
      <Workflow course={course} unsaved={dirty} onChange={setCourse} />
      <div className="mt-8 grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <Outline course={course} onChange={setCourse} />
        <Info course={course} unsaved={dirty} onChange={setCourse} onDirty={setDirty} />
      </div>
    </>
  );
}

const ACTIONS: Record<CourseAction, string> = {
  submit: "Gửi duyệt",
  withdraw: "Rút lại để sửa",
  reject: "Trả lại",
  publish: "Xuất bản",
  archive: "Cất khoá này",
  restore: "Lấy ra soạn tiếp",
};

function Workflow({
  course,
  unsaved,
  onChange,
}: {
  course: TeacherCourse;
  unsaved: boolean;
  onChange: (course: TeacherCourse) => void;
}) {
  const { busy, failure, run } = useTask();
  const [rejecting, setRejecting] = useState(false);
  const act = (action: CourseAction, note?: string) =>
    run(async () => {
      onChange(await teaching.transition(course.id, action, note));
      setRejecting(false);
    });

  function press(action: CourseAction) {
    if (action === "reject") return setRejecting(true);
    const warning =
      course.liveVersion === null
        ? `Cất khoá "${course.title}"? Bạn lấy ra soạn tiếp được.`
        : `Cất khoá "${course.title}"? ${course.learnerCount} người đang học sẽ không mở được bài nữa. Tiến độ của họ vẫn được giữ.`;
    if (action === "archive" && !window.confirm(warning)) return;
    void act(action);
  }
  function sendBack(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void act("reject", String(new FormData(event.currentTarget).get("note")));
  }

  return (
    <section aria-label="Trạng thái" className="mt-3 border-y border-ke py-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <StatusText course={course} />
        <div className="flex flex-wrap gap-3 sm:ml-auto">
          {course.actions.map((action) => {
            const main = action === "submit" || action === "publish";
            return (
              <Button
                key={action}
                variant={main ? "primary" : "secondary"}
                disabled={busy || (main && unsaved)}
                onClick={() => press(action)}
              >
                {ACTIONS[action]}
              </Button>
            );
          })}
        </div>
      </div>
      {unsaved && <p className="mt-2">Lưu thông tin khoá trước rồi mới gửi đi được.</p>}
      {course.liveVersion !== null && (
        <p className="mt-2">
          {course.learnerCount} người đã vào học.{" "}
          <Link to={`/khoa-hoc/${course.slug}`}>Xem trang học sinh đang thấy</Link>
        </p>
      )}
      {course.reviewNote && (
        <p className="mt-2 whitespace-pre-line wrap-anywhere">
          <strong>Người duyệt nhắn:</strong> {course.reviewNote}
        </p>
      )}
      {rejecting && course.actions.includes("reject") && (
        <form onSubmit={sendBack} className="mt-3 grid max-w-xl gap-3">
          <TextAreaField name="note" label="Cần sửa gì?" rows={3} maxLength={1000} required />
          <div className="flex gap-3">
            <Button type="submit" variant="danger" disabled={busy}>
              Trả lại cho giáo viên
            </Button>
            <Button variant="secondary" onClick={() => setRejecting(false)}>
              Thôi
            </Button>
          </div>
        </form>
      )}
      <TaskFailure failure={failure} />
    </section>
  );
}

function Info({
  course,
  unsaved,
  onChange,
  onDirty,
}: {
  course: TeacherCourse;
  unsaved: boolean;
  onChange: (course: TeacherCourse) => void;
  onDirty: (dirty: boolean) => void;
}) {
  const levels = useLoad(api.educationLevels).state;
  const { errors, failure, pending, status, onSubmit } = useSubmit({
    schema: updateCourseBodySchema,
    read: ({ outcomes, language, ...values }) => ({
      ...values,
      language: language || null,
      outcomes: String(outcomes)
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
    }),
    async send(input) {
      onChange(await teaching.updateCourse(course.id, input));
      onDirty(false);
    },
  });
  const outcomesError = Object.entries(errors).find(([path]) => path.startsWith("outcomes"))?.[1];
  // Danh sách cấp học tải xong sau; luôn có sẵn cấp hiện tại để ô không bị trống.
  const choices = levels.status === "ready" ? levels.data : [course.educationLevel];

  return (
    <section aria-labelledby="thong-tin">
      <h2 id="thong-tin" className="text-xl">
        Thông tin khoá
      </h2>
      <form
        noValidate
        onSubmit={(e) => void onSubmit(e)}
        onChange={() => onDirty(true)}
        className="mt-4"
      >
        <fieldset disabled={!course.editable || pending} className="grid min-w-0 gap-4">
          <TextField
            name="title"
            label="Tên khoá"
            maxLength={120}
            defaultValue={course.title}
            error={errors.title}
          />
          <TextAreaField
            name="summary"
            label="Tóm tắt"
            rows={2}
            maxLength={200}
            hint="Một câu, hiện ở danh sách khoá học."
            defaultValue={course.summary}
            error={errors.summary}
          />
          <TextAreaField
            name="description"
            label="Mô tả"
            rows={5}
            maxLength={5000}
            hint="Khoá dành cho ai, học những gì, cần biết trước gì."
            defaultValue={course.description}
            error={errors.description}
          />
          <TextAreaField
            name="outcomes"
            label="Học xong làm được gì"
            rows={4}
            hint="Mỗi dòng một ý, ví dụ: Viết chương trình tính tổng các chữ số."
            defaultValue={course.outcomes.join("\n")}
            error={outcomesError}
          />
          <SelectField
            key={choices.length}
            name="educationLevel"
            label="Cấp học"
            defaultValue={course.educationLevel.code}
            error={errors.educationLevel}
          >
            {choices.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </SelectField>
          <LanguageAndDifficulty language={course.language ?? ""} difficulty={course.difficulty} />
          {failure && <FormFailure>{failure.message}</FormFailure>}
          <div className="flex items-center gap-4">
            <Button type="submit" variant="secondary">
              {pending ? "Đang lưu" : "Lưu thông tin"}
            </Button>
            <p role="status">{status === "done" && !unsaved && "Đã lưu"}</p>
          </div>
        </fieldset>
      </form>
    </section>
  );
}

const SMALL =
  "inline-flex min-h-(--cham) items-center px-2 text-troi underline cursor-pointer disabled:cursor-not-allowed disabled:text-muc-nhat disabled:no-underline";

function Outline({
  course,
  onChange,
}: {
  course: TeacherCourse;
  onChange: (course: TeacherCourse) => void;
}) {
  const navigate = useNavigate();
  const { busy, failure, run } = useTask();
  const { editable, modules } = course;
  const save = (work: () => Promise<TeacherCourse>) => run(async () => onChange(await work()));
  const reorder = (outline: ReturnType<typeof moveModule>) =>
    outline && void save(() => teaching.saveOutline(course.id, outline));

  function rename(id: string, current: string) {
    const title = window.prompt("Tên chương", current)?.trim();
    if (title && title !== current) void save(() => teaching.renameModule(id, title));
  }

  return (
    <section aria-labelledby="muc-luc" className="min-w-0">
      <h2 id="muc-luc" className="text-xl">
        Mục lục
      </h2>
      <TaskFailure failure={failure} />
      {modules.length === 0 && <p className="mt-3">Chưa có chương nào.</p>}
      {modules.map((module, m) => (
        <section key={module.id} className="mt-5" aria-label={`Chương ${module.title}`}>
          <div className="flex flex-wrap items-center justify-between gap-x-4 bg-nen px-3">
            <h3 className="min-w-0 py-2 text-base wrap-anywhere">
              Chương {m + 1}. {module.title}
            </h3>
            {editable && (
              <div className="flex flex-wrap">
                <MoveButtons
                  what={`chương ${module.title}`}
                  up={busy ? null : moveModule(course, m, -1)}
                  down={busy ? null : moveModule(course, m, 1)}
                  onMove={reorder}
                />
                <button
                  type="button"
                  className={SMALL}
                  disabled={busy}
                  onClick={() => rename(module.id, module.title)}
                >
                  Đổi tên
                </button>
                {module.lessons.length === 0 && (
                  <button
                    type="button"
                    className={SMALL}
                    disabled={busy}
                    onClick={() => void save(() => teaching.removeModule(module.id))}
                  >
                    Xoá
                  </button>
                )}
              </div>
            )}
          </div>
          <ol>
            {module.lessons.map((lesson, l) => (
              <li
                key={lesson.id}
                className="flex flex-wrap items-center justify-between gap-x-4 border-b border-ke px-3 py-1"
              >
                <div className="min-w-0">
                  <Link to={`/soan/bai/${lesson.id}`} className="wrap-anywhere">
                    {lesson.title}
                  </Link>{" "}
                  <span className="text-sm text-muc-nhat">
                    {lesson.blockCount === 0
                      ? "chưa có nội dung"
                      : `${LESSON_TYPES[lesson.type]}, ${duration(lesson.durationMinutes)}`}
                  </span>
                </div>
                {editable && (
                  <div className="flex">
                    <MoveButtons
                      what={`bài ${lesson.title}`}
                      up={busy ? null : moveLesson(course, m, l, -1)}
                      down={busy ? null : moveLesson(course, m, l, 1)}
                      onMove={reorder}
                    />
                    <button
                      type="button"
                      className={SMALL}
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(`Xoá bài "${lesson.title}"? Không lấy lại được.`)) {
                          void save(() => teaching.removeLesson(lesson.id));
                        }
                      }}
                    >
                      Xoá
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ol>
          {editable && (
            <AddRow
              label={`Thêm bài vào chương ${m + 1}`}
              placeholder="Tên bài mới"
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
        <div className="mt-6 border-t border-ke">
          <AddRow
            label="Thêm chương"
            placeholder="Tên chương mới"
            busy={busy}
            onAdd={(title) => save(() => teaching.addModule(course.id, title))}
          />
        </div>
      )}
    </section>
  );
}

function MoveButtons({
  what,
  up,
  down,
  onMove,
}: {
  what: string;
  up: ReturnType<typeof moveModule>;
  down: ReturnType<typeof moveModule>;
  onMove: (outline: ReturnType<typeof moveModule>) => void;
}) {
  return (
    <>
      <button
        type="button"
        className={SMALL}
        disabled={!up}
        aria-label={`Đưa ${what} lên`}
        onClick={() => onMove(up)}
      >
        Lên
      </button>
      <button
        type="button"
        className={SMALL}
        disabled={!down}
        aria-label={`Đưa ${what} xuống`}
        onClick={() => onMove(down)}
      >
        Xuống
      </button>
    </>
  );
}

function AddRow({
  label,
  placeholder,
  busy,
  onAdd,
}: {
  label: string;
  placeholder: string;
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
        className="tq-o-nhap max-w-sm min-w-0"
        aria-label={label}
        placeholder={placeholder}
        maxLength={120}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <Button type="submit" variant="secondary" className="shrink-0" disabled={busy}>
        Thêm
      </Button>
    </form>
  );
}
