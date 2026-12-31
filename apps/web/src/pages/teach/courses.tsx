import {
  createCourseInputSchema,
  type Difficulty,
  type EducationLevel,
  type Language,
  languageSchema,
  type Subject,
  gradesOf,
  type TeacherCourseSummary,
} from "@thayquyt/contracts";
import { ActionIcon, Button, Chips, TextField } from "@thayquyt/ui";
import { useTeachingSubject } from "../../lib/here.ts";
import { subjectName, readSubject, subjectOptions, subjectLine } from "../../lib/subjects.ts";
import { GradeField } from "../../subject-fields.tsx";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { CreateButton } from "../../create-button.tsx";
import { ListFrame, useQuickFind } from "../../list-frame.tsx";
import { DeskHead } from "../../page-head.tsx";
import { CourseCover } from "../../course-cover.tsx";
import { type CoverChoice, CoverPick } from "../../cover-pick.tsx";
import { api } from "../../lib/api.ts";
import { DIFFICULTIES, LANGUAGES, options } from "../../lib/course-labels.ts";
import { teaching } from "../../lib/teaching.ts";
import { useLoad } from "../../lib/use-load.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { LoadView } from "../../load-view.tsx";
import { FormFailure } from "../account/parts.tsx";
import { useCreateWithAi } from "./ai-draft.tsx";
import { StatusLamp, StatusTabs } from "./launch.tsx";

export function TeachCoursesPage() {
  const { state, retry } = useLoad(teaching.courses);
  const none = state.status === "ready" && state.data.length === 0;
  return (
    <>
      <title>Xưởng khoá học - ThayQuyt</title>
      <DeskHead
        title="Xưởng khoá học"
        lead={
          none
            ? "Đặt tên cho khoá đầu tiên. Bìa bên cạnh đổi theo lúc bạn chọn."
            : "Chọn một cuốn để soạn tiếp, hoặc đóng một cuốn mới."
        }
        actions={
          !none && (
            <CreateButton label="Khoá mới" wide>
              {() => <NewCourse />}
            </CreateButton>
          )
        }
      />
      {none ? (
        <div className="tq-khung mt-4 p-5 sm:p-7">
          <NewCourse />
        </div>
      ) : (
        <LoadView state={state} retry={retry} what="kệ sách">
          {(courses) => <Shelf courses={courses} />}
        </LoadView>
      )}
    </>
  );
}

function Shelf({ courses: all }: { courses: TeacherCourseSummary[] }) {
  const teaching = useTeachingSubject();
  const courses = teaching ? all.filter((c) => c.subject === teaching) : all;
  const [params] = useSearchParams();
  const wanted = params.get("trang-thai");
  const { found, box } = useQuickFind(courses);
  const shown = wanted ? found.filter((c) => c.status === wanted) : found;
  return (
    <ListFrame cards tabs={<StatusTabs items={courses} wanted={wanted} />} tools={box}>
      {shown.length === 0 && (
        <p>
          {teaching && courses.length === 0
            ? `Chưa có khoá ${subjectName(teaching)} nào.`
            : "Không có khoá nào khớp."}
        </p>
      )}
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {shown.map((course) => (
          <li key={course.id} className="tq-the">
            <CourseCover
              image={course.cover}
              title={course.title}
              subject={course.subject}
              language={course.language}
            />
            <div className="tq-the-than">
              <p className="tq-the-dong">
                {subjectLine(course)}, {course.educationLevel.name}
              </p>
              <h2 className="wrap-anywhere">
                <Link to={`/soan/khoa/${course.id}`} className="tq-phu-dong">
                  {course.title}
                </Link>
              </h2>
              {course.liveVersion !== null && course.status === "draft" && (
                <p className="text-sm">Học sinh đang thấy bản {course.liveVersion}</p>
              )}
              <p className="text-sm text-muc-nhat">{course.author} soạn</p>
            </div>
            <div className="tq-the-chan">
              <StatusLamp status={course.status} />
              <p className="tq-the-so">
                <span>
                  <ActionIcon name="people" />
                  {course.learnerCount} người học
                </span>
              </p>
            </div>
          </li>
        ))}
      </ul>
    </ListFrame>
  );
}

function NewCourse() {
  const subject = useTeachingSubject() ?? "informatics";
  const navigate = useNavigate();
  const { state, retry } = useLoad(api.educationLevels);
  const [cover, setCover] = useState<{
    title: string;
    subject: Subject;
    language: Language | null;
  }>({ title: "", subject, language: "cpp" });
  const [picture, setPicture] = useState<CoverChoice | null>(null);
  const { next, plain, aiButton } = useCreateWithAi();
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: createCourseInputSchema,
    read: (values) => ({
      ...values,
      grade: values.grade || null,
      language: values.language || null,
    }),
    async send(input) {
      const course = await teaching.createCourse({
        ...input,
        coverId: picture && (await picture.fileId()),
      });
      await navigate(next(`/soan/khoa/${course.id}`));
    },
  });
  return (
    <form
      noValidate
      aria-label="Khoá mới"
      className="grid items-start gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_17rem]"
      onSubmit={(e) => void onSubmit(e)}
      onChange={(e) => {
        const data = new FormData(e.currentTarget);
        setCover({
          title: String(data.get("title")),
          subject: readSubject(data.get("subject")) ?? "informatics",
          language: languageSchema.safeParse(data.get("language")).data ?? null,
        });
      }}
    >
      <div className="grid gap-5">
        <TextField
          name="title"
          label="Tên khoá"
          placeholder="Nhập môn C++ cho lớp 8"
          maxLength={120}
          error={errors.title}
        />
        {state.status === "error" ? (
          <div role="alert">
            <p className="mb-2">Chưa tải được danh sách cấp học.</p>
            <Button variant="secondary" onClick={retry}>
              Tải lại
            </Button>
          </div>
        ) : (
          <CourseFacts
            levels={state.status === "ready" ? state.data : []}
            initial={{ subject, grade: null, language: "cpp" }}
            errors={errors}
          />
        )}
        <fieldset className="min-w-0" disabled={pending}>
          <legend className="font-medium">Ảnh bìa</legend>
          <p className="mt-1 mb-3 text-sm text-muc-nhat">
            Không chọn thì máy lấy bìa hợp với tên, ngôn ngữ và môn.
          </p>
          {picture && (
            <div className="tq-bia-xem mb-3 max-w-64 lg:hidden">
              <CourseCover {...cover} image={picture.url} />
            </div>
          )}
          <CoverPick current={picture?.url ?? null} onPick={setPicture} />
        </fieldset>
        {failure && <FormFailure>{failure.message}</FormFailure>}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={pending} onClick={plain}>
            {pending ? "Đang đóng vở" : "Tạo khoá"}
          </Button>
          {aiButton(pending)}
        </div>
      </div>
      <div aria-hidden="true" className="max-lg:hidden lg:sticky lg:top-20">
        <div className="tq-khung overflow-clip">
          <CourseCover
            image={picture?.url ?? null}
            title={cover.title}
            subject={cover.subject}
            language={cover.language}
          />
          <p className="p-4 font-semibold wrap-anywhere">{cover.title || "Tên khoá hiện ở đây"}</p>
        </div>
      </div>
    </form>
  );
}

/** Môn, cấp, lớp, ngôn ngữ và độ khó. Các ô phụ thuộc nhau nên giữ chung một chỗ. */
export function CourseFacts({
  levels,
  initial,
  errors,
}: {
  levels: Pick<EducationLevel, "code" | "name">[];
  initial: {
    subject: Subject;
    level?: string;
    grade: number | null;
    language: Language | null;
    difficulty?: Difficulty;
  };
  errors: Record<string, string | undefined>;
}) {
  const [subject, setSubject] = useState(initial.subject);
  const [level, setLevel] = useState(initial.level ?? "");
  const [grade, setGrade] = useState(initial.grade === null ? null : String(initial.grade));
  return (
    <>
      <Chips
        name="subject"
        legend="Môn"
        options={subjectOptions()}
        value={subject}
        onChange={(value) => setSubject(value as Subject)}
      />
      <Chips
        name="educationLevel"
        legend="Cấp học"
        options={levels.map((l) => ({ value: l.code, label: l.name }))}
        value={level}
        onChange={(value) => {
          setLevel(value);
          if (!gradesOf(value).includes(Number(grade))) setGrade(null);
        }}
        error={errors.educationLevel && "Chọn một cấp học"}
      />
      {level && (
        <div className="max-w-60">
          <GradeField value={grade} level={level} onChange={setGrade} error={errors.grade} />
        </div>
      )}
      {subject === "informatics" && (
        <Chips
          name="language"
          legend="Ngôn ngữ"
          options={[...options(LANGUAGES), { value: "", label: "Không dùng code" }]}
          defaultValue={initial.language ?? ""}
        />
      )}
      <Chips
        name="difficulty"
        legend="Độ khó"
        options={options(DIFFICULTIES)}
        defaultValue={initial.difficulty ?? "basic"}
      />
    </>
  );
}
