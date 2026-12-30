import { languageSchema, type TeacherCourse, updateCourseBodySchema } from "@thayquyt/contracts";
import { TextAreaField, TextField } from "@thayquyt/ui";
import { readSubject } from "../../lib/subjects.ts";
import { useCallback, useState } from "react";
import { useParams } from "react-router";
import { CourseCover } from "../../course-cover.tsx";
import { ImagePick } from "../../image-pick.tsx";
import { api } from "../../lib/api.ts";
import { teaching } from "../../lib/teaching.ts";
import { useLeaveGuard } from "../../lib/use-leave-guard.tsx";
import { useLoad } from "../../lib/use-load.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { LoadView } from "../../load-view.tsx";
import { CourseFacts } from "./courses.tsx";
import { CourseAi } from "./course-ai.tsx";
import { Standing, usePublish } from "./launch.tsx";
import { OutlineEditor } from "./outline-editor.tsx";
import { readiness } from "./readiness.ts";
import { Part, StudentPreview } from "./use-editor.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { usePanes, Workbench } from "./workbench.tsx";

export function TeachCoursePage() {
  const { id = "" } = useParams();
  const load = useCallback(() => teaching.course(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="khoá học">
      {(course) => <Editor key={course.id} initial={course} />}
    </LoadView>
  );
}

type Section = "muc-luc" | "gioi-thieu";
const FIELDS: Record<Section, string[]> = {
  "muc-luc": [],
  "gioi-thieu": [
    "title",
    "summary",
    "description",
    "outcomes",
    "subject",
    "educationLevel",
    "grade",
    "language",
    "difficulty",
  ],
};
const FORM = "gioi-thieu-khoa";

/** Phần học sinh thấy của form giới thiệu. */
type Cover = Pick<
  TeacherCourse,
  "title" | "subject" | "language" | "summary" | "description" | "outcomes"
>;
const lines = (text: unknown) =>
  String(text)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

function Editor({ initial }: { initial: TeacherCourse }) {
  const [course, setCourse] = useState(initial);
  /** Bìa theo điều đang gõ; null khi form chưa sửa gì. */
  const [typed, setTyped] = useState<Cover | null>(null);
  /** Tăng lên khi AI điền phần giới thiệu, để form nhận chữ mới. */
  const [filled, setFilled] = useState(0);
  const panes = usePanes<Section>(FIELDS, "muc-luc");
  const leaveDialog = useLeaveGuard(typed !== null);
  const form = useSubmit({
    schema: updateCourseBodySchema,
    read: ({ outcomes, language, grade, ...values }) => ({
      ...values,
      grade: grade || null,
      language: language || null,
      outcomes: lines(outcomes),
    }),
    async send(input) {
      setCourse(await teaching.updateCourse(course.id, input));
      setTyped(null);
    },
    onInvalid: () => panes.open("gioi-thieu"),
  });
  const publish = usePublish({
    status: course.status,
    actions: course.actions,
    reviewNote: course.reviewNote,
    unsaved: typed !== null,
    archive: {
      title: `Cất khoá "${course.title}"?`,
      text:
        course.liveVersion === null
          ? "Khoá rời khỏi danh sách đang soạn. Bạn lấy ra soạn tiếp được."
          : `${course.learnerCount} người đang học sẽ không mở được bài nữa. Tiến độ của họ vẫn được giữ.`,
    },
    send: async (action, note) => setCourse(await teaching.transition(course.id, action, note)),
  });
  return (
    <>
      <title>{`${course.title} - Soạn khoá học`}</title>
      {leaveDialog}
      <Workbench
        title={course.title}
        back={{ to: "/soan", label: "Xưởng khoá học" }}
        lead={
          <Standing status={course.status} liveVersion={course.liveVersion}>
            {course.liveVersion !== null && (
              <>
                <span>{course.learnerCount} người đã vào học</span>
                <ActionLink icon="book" small to={`/khoa-hoc/${course.slug}`}>
                  Xem trang học sinh thấy
                </ActionLink>
              </>
            )}
          </Standing>
        }
        actions={publish.buttons}
        notices={publish.notices}
        panes={panes}
        todos={publish.checking ? readiness(course) : []}
        errors={form.errors}
        save={
          course.editable
            ? {
                form: FORM,
                label: "Lưu giới thiệu",
                busy: form.pending,
                unsaved: typed !== null,
                idle: panes.active === "muc-luc" ? "Mục lục tự lưu" : undefined,
                failure: form.failure && { message: form.failure.message, issues: [] },
              }
            : null
        }
        ai={
          course.editable ? (
            <CourseAi
              course={course}
              unsaved={typed !== null}
              onChange={(next) => {
                setCourse(next);
                setFilled((n) => n + 1);
              }}
            />
          ) : null
        }
        preview={<CoursePreview seed={course.slug} cover={typed ?? course} course={course} />}
        parts={{
          "muc-luc": {
            label: "Mục lục",
            count: course.modules.reduce((sum, m) => sum + m.lessons.length, 0),
            body: <OutlineEditor course={course} onChange={setCourse} />,
          },
          "gioi-thieu": {
            label: "Giới thiệu",
            body: (
              <>
                <CoverPart course={course} onChange={setCourse} />
                <Label key={filled} course={course} form={form} onType={setTyped} />
              </>
            ),
          },
        }}
      />
    </>
  );
}

/** Trang giới thiệu khoá, rút gọn: bìa, mô tả, học xong làm được gì, các chương. */
function CoursePreview({
  seed,
  cover,
  course,
}: {
  seed: string;
  cover: Cover;
  course: TeacherCourse;
}) {
  return (
    <StudentPreview title={cover.title || "Chưa có tên"}>
      <div className="grid items-start gap-5 sm:grid-cols-[11rem_minmax(0,1fr)]">
        <div aria-hidden="true" className="max-sm:hidden">
          <CourseCover
            image={course.cover}
            seed={seed}
            subject={cover.subject}
            language={cover.language}
          />
        </div>
        <div className="grid gap-3">
          <p className="font-semibold wrap-anywhere">{cover.summary || "Chưa có tóm tắt"}</p>
          <p className="whitespace-pre-line wrap-anywhere">
            {cover.description || "Chưa có mô tả"}
          </p>
        </div>
      </div>
      {cover.outcomes.length > 0 && (
        <>
          <h3 className="mt-6 mb-2 text-xl">Học xong làm được gì</h3>
          <ul className="list-disc pl-5">
            {cover.outcomes.map((line, i) => (
              <li key={i} className="wrap-anywhere">
                {line}
              </li>
            ))}
          </ul>
        </>
      )}
      <h3 className="mt-6 mb-2 text-xl">Mục lục</h3>
      {course.modules.length === 0 && <p>Chưa có chương nào.</p>}
      <ol className="grid gap-3">
        {course.modules.map((m) => (
          <li key={m.id}>
            <p className="font-semibold wrap-anywhere">{m.title}</p>
            <ul className="list-disc pl-5">
              {m.lessons.map((lesson) => (
                <li key={lesson.id} className="wrap-anywhere">
                  {lesson.title}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </StudentPreview>
  );
}

/** Ảnh bìa, lưu ngay khi chọn. Nằm ngoài biểu mẫu để không tính là đang sửa dở. */
function CoverPart({
  course,
  onChange,
}: {
  course: TeacherCourse;
  onChange: (course: TeacherCourse) => void;
}) {
  const save = async (coverId: string | null) =>
    onChange(await teaching.updateCourse(course.id, { coverId }));
  return (
    <Part
      title="Ảnh bìa"
      note="Ảnh ngang, đẹp nhất là 1200 × 675. Không có thì dùng bìa mặc định theo môn."
    >
      <div className="grid items-center gap-5 sm:grid-cols-[16rem_minmax(0,1fr)]">
        <div className="tq-bia-xem">
          <CourseCover
            image={course.cover}
            seed={course.slug}
            subject={course.subject}
            language={course.language}
          />
        </div>
        {course.editable && (
          <ImagePick
            purpose="course_cover"
            label={course.cover ? "Đổi ảnh bìa" : "Tải ảnh bìa"}
            onPicked={(file) => save(file.id)}
            onRemove={course.cover ? () => save(null) : undefined}
          />
        )}
      </div>
    </Part>
  );
}

/** Thông tin in trên trang giới thiệu của khoá. */
function Label({
  course,
  form: { errors, pending, onSubmit },
  onType,
}: {
  course: TeacherCourse;
  form: ReturnType<typeof useSubmit>;
  onType: (cover: Cover) => void;
}) {
  const levels = useLoad(api.educationLevels).state;
  const outcomesError = Object.entries(errors).find(([path]) => path.startsWith("outcomes"))?.[1];
  // Danh sách cấp học tải xong sau; luôn có sẵn cấp hiện tại để không bị trống.
  const choices = levels.status === "ready" ? levels.data : [course.educationLevel];

  return (
    <form
      id={FORM}
      noValidate
      onSubmit={(e) => void onSubmit(e)}
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
          e.preventDefault();
          e.currentTarget.requestSubmit();
        }
      }}
      onChange={(e) => {
        const data = new FormData(e.currentTarget);
        onType({
          title: String(data.get("title")),
          summary: String(data.get("summary")),
          description: String(data.get("description")),
          outcomes: lines(data.get("outcomes")),
          subject: readSubject(data.get("subject")) ?? course.subject,
          language: languageSchema.safeParse(data.get("language")).data ?? null,
        });
      }}
    >
      <fieldset disabled={!course.editable || pending} className="min-w-0">
        <Part title="Giới thiệu" note="Hiện ở kệ khoá học và trang giới thiệu của khoá.">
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
            className="tq-tu-gian"
            hint="Một câu, hiện dưới ảnh bìa."
            defaultValue={course.summary}
            error={errors.summary}
          />
          <TextAreaField
            name="description"
            label="Mô tả"
            rows={4}
            maxLength={5000}
            className="tq-tu-gian"
            hint="Khoá dành cho ai, học những gì, cần biết trước gì."
            defaultValue={course.description}
            error={errors.description}
          />
          <TextAreaField
            name="outcomes"
            label="Học xong làm được gì"
            rows={3}
            className="tq-tu-gian"
            hint="Mỗi dòng một ý, ví dụ: Viết chương trình tính tổng các chữ số."
            defaultValue={course.outcomes.join("\n")}
            error={outcomesError}
          />
          <CourseFacts
            levels={choices}
            initial={{ ...course, level: course.educationLevel.code }}
            errors={errors}
          />
        </Part>
      </fieldset>
    </form>
  );
}
