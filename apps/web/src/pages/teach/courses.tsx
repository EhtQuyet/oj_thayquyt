import { createCourseInputSchema, type TeacherCourseSummary } from "@thayquyt/contracts";
import { Button, SelectField, TextField } from "@thayquyt/ui";
import { Link, useNavigate } from "react-router";
import { api } from "../../lib/api.ts";
import { DIFFICULTIES, LANGUAGES, options, STATUSES } from "../../lib/course-labels.ts";
import { teaching } from "../../lib/teaching.ts";
import { useLoad } from "../../lib/use-load.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { LoadView } from "../../load-view.tsx";
import { FormFailure } from "../account/parts.tsx";

export function TeachCoursesPage() {
  const { state, retry } = useLoad(teaching.courses);
  return (
    <>
      <title>Soạn khoá học - ThayQuyt</title>
      <h1 className="text-3xl">Soạn khoá học</h1>
      <div className="mt-6 grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <LoadView state={state} retry={retry} what="danh sách khoá">
            {(courses) => <CourseList courses={courses} />}
          </LoadView>
        </div>
        <NewCourse />
      </div>
    </>
  );
}

function CourseList({ courses }: { courses: TeacherCourseSummary[] }) {
  if (courses.length === 0) return <p>Chưa có khoá nào. Đặt tên khoá đầu tiên ở khung Khoá mới.</p>;
  return (
    <ul className="border-t border-ke">
      {courses.map((course) => (
        <li
          key={course.id}
          className="flex flex-wrap items-baseline justify-between gap-x-6 border-b border-ke py-3"
        >
          <div className="min-w-0">
            <Link to={`/soan/khoa/${course.id}`} className="font-semibold wrap-anywhere">
              {course.title}
            </Link>
            <p className="text-sm text-muc-nhat">
              {course.educationLevel.name}, {course.author} soạn, sửa ngày{" "}
              {new Date(course.updatedAt).toLocaleDateString("vi-VN")}
              {course.learnerCount > 0 && `, ${course.learnerCount} người học`}
            </p>
          </div>
          <StatusText course={course} />
        </li>
      ))}
    </ul>
  );
}

export function StatusText({
  course,
}: {
  course: Pick<TeacherCourseSummary, "status" | "liveVersion">;
}) {
  const { status, liveVersion } = course;
  return (
    <p>
      <strong>{STATUSES[status]}</strong>
      {liveVersion !== null && status !== "published" && (
        <span className="text-muc-nhat">, học sinh đang thấy bản {liveVersion}</span>
      )}
    </p>
  );
}

function NewCourse() {
  const navigate = useNavigate();
  const { state } = useLoad(api.educationLevels);
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: createCourseInputSchema,
    read: (values) => ({ ...values, language: values.language || null }),
    async send(input) {
      const course = await teaching.createCourse(input);
      await navigate(`/soan/khoa/${course.id}`);
    },
  });
  return (
    <section aria-labelledby="khoa-moi" className="border-t border-ke pt-3">
      <h2 id="khoa-moi" className="text-xl">
        Khoá mới
      </h2>
      <form noValidate onSubmit={(e) => void onSubmit(e)} className="mt-4 grid gap-4">
        <TextField name="title" label="Tên khoá" maxLength={120} error={errors.title} />
        <SelectField
          name="educationLevel"
          label="Cấp học"
          defaultValue=""
          error={errors.educationLevel}
        >
          <option value="">
            {state.status === "error" ? "Chưa tải được, hãy tải lại trang" : "Chọn cấp học"}
          </option>
          {state.status === "ready" &&
            state.data.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
        </SelectField>
        <LanguageAndDifficulty />
        {failure && <FormFailure>{failure.message}</FormFailure>}
        <Button type="submit" disabled={pending}>
          {pending ? "Đang tạo" : "Tạo khoá"}
        </Button>
      </form>
    </section>
  );
}

export function LanguageAndDifficulty({
  language = "",
  difficulty = "basic",
}: {
  language?: string;
  difficulty?: string;
}) {
  return (
    <>
      <SelectField name="language" label="Ngôn ngữ" defaultValue={language}>
        <option value="">Không gắn với ngôn ngữ nào</option>
        {options(LANGUAGES).map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </SelectField>
      <SelectField name="difficulty" label="Độ khó" defaultValue={difficulty}>
        {options(DIFFICULTIES).map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </SelectField>
    </>
  );
}
