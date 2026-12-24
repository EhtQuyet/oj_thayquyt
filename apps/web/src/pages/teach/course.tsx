import {
  type Language,
  languageSchema,
  type TeacherCourse,
  updateCourseBodySchema,
} from "@thayquyt/contracts";
import { Button, TextAreaField, TextField } from "@thayquyt/ui";
import { useCallback, useState } from "react";
import { Link, useParams } from "react-router";
import { DeskHead } from "../../page-head.tsx";
import { CourseCover } from "../../course-cover.tsx";
import { api } from "../../lib/api.ts";
import { teaching } from "../../lib/teaching.ts";
import { useLeaveGuard } from "../../lib/use-leave-guard.tsx";
import { useLoad } from "../../lib/use-load.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { LoadView } from "../../load-view.tsx";
import { FormFailure, LevelField } from "../account/parts.tsx";
import { LanguageAndDifficulty } from "./courses.tsx";
import { CourseAi } from "./course-ai.tsx";
import { Launch, Track } from "./launch.tsx";
import { OutlineEditor } from "./outline-editor.tsx";
import { readiness } from "./readiness.ts";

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

interface Cover {
  title: string;
  language: Language | null;
}

function Editor({ initial }: { initial: TeacherCourse }) {
  const [course, setCourse] = useState(initial);
  /** Bìa theo điều đang gõ; null khi form chưa sửa gì. */
  const [typed, setTyped] = useState<Cover | null>(null);
  /** Tăng lên khi AI điền nhãn vở, để form nhận chữ mới. */
  const [filled, setFilled] = useState(0);
  const leaveDialog = useLeaveGuard(typed !== null);
  const cover = typed ?? course;
  return (
    <>
      <title>{`${course.title} - Soạn khoá học`}</title>
      {leaveDialog}
      <DeskHead
        title={course.title}
        back={{ to: "/soan", label: "Xưởng khoá học" }}
        lead={<Track status={course.status} liveVersion={course.liveVersion} />}
      />
      <div className="mt-5 grid items-start gap-x-6 md:grid-cols-[14rem_minmax(0,1fr)]">
        <div aria-hidden="true" className="max-md:hidden">
          <CourseCover
            seed={course.id}
            title={cover.title || "Chưa có tên"}
            language={cover.language}
          />
        </div>
        <Launch
          status={course.status}
          actions={course.actions}
          reviewNote={course.reviewNote}
          checks={readiness(course)}
          unsaved={typed ? "Lưu nhãn vở trước rồi mới gửi đi được." : undefined}
          ready="Đèn xanh hết. Khoá sẵn sàng lên kệ."
          archive={{
            title: `Cất khoá "${course.title}"?`,
            text:
              course.liveVersion === null
                ? "Khoá rời khỏi danh sách đang soạn. Bạn lấy ra soạn tiếp được."
                : `${course.learnerCount} người đang học sẽ không mở được bài nữa. Tiến độ của họ vẫn được giữ.`,
          }}
          send={async (action, note) =>
            setCourse(await teaching.transition(course.id, action, note))
          }
        >
          {course.liveVersion !== null && (
            <p>
              {course.learnerCount} người đã vào học.{" "}
              <Link to={`/khoa-hoc/${course.slug}`}>Xem trang học sinh thấy</Link>
            </p>
          )}
        </Launch>
      </div>
      {course.editable && (
        <CourseAi
          course={course}
          unsaved={typed !== null}
          onChange={(next) => {
            setCourse(next);
            setFilled((n) => n + 1);
          }}
        />
      )}
      <div className="grid items-start gap-x-6 gap-y-8 pt-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <OutlineEditor course={course} onChange={setCourse} />
        <Label
          key={filled}
          course={course}
          unsaved={typed !== null}
          onChange={setCourse}
          onType={setTyped}
        />
      </div>
    </>
  );
}

/** Nhãn vở: thông tin in trên bìa và trang giới thiệu của khoá. */
function Label({
  course,
  unsaved,
  onChange,
  onType,
}: {
  course: TeacherCourse;
  unsaved: boolean;
  onChange: (course: TeacherCourse) => void;
  onType: (cover: Cover | null) => void;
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
      onType(null);
    },
  });
  const outcomesError = Object.entries(errors).find(([path]) => path.startsWith("outcomes"))?.[1];
  // Danh sách cấp học tải xong sau; luôn có sẵn cấp hiện tại để không bị trống.
  const choices = levels.status === "ready" ? levels.data : [course.educationLevel];

  return (
    <section aria-labelledby="nhan-vo" className="min-w-0">
      <h2 id="nhan-vo" className="text-2xl">
        Nhãn vở
      </h2>
      <form
        noValidate
        onSubmit={(e) => void onSubmit(e)}
        onChange={(e) => {
          const data = new FormData(e.currentTarget);
          onType({
            title: String(data.get("title")),
            language: languageSchema.safeParse(data.get("language")).data ?? null,
          });
        }}
        className="mt-4 tq-khung p-5"
      >
        <fieldset disabled={!course.editable || pending} className="grid min-w-0 gap-5">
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
            hint="Một câu, hiện dưới bìa vở."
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
          <LevelField
            levels={choices}
            defaultValue={course.educationLevel.code}
            error={errors.educationLevel}
          />
          <LanguageAndDifficulty language={course.language ?? ""} difficulty={course.difficulty} />
          {failure && <FormFailure>{failure.message}</FormFailure>}
          {course.editable && (
            <div className="flex items-center gap-4">
              <Button type="submit" variant="secondary" disabled={!unsaved}>
                {pending ? "Đang lưu" : "Lưu nhãn vở"}
              </Button>
              <p role="status">{unsaved ? "Chưa lưu" : status === "done" ? "Đã lưu" : undefined}</p>
            </div>
          )}
        </fieldset>
      </form>
    </section>
  );
}
