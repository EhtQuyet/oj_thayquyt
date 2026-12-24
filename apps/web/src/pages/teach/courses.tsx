import {
  createCourseInputSchema,
  type Language,
  languageSchema,
  type TeacherCourseSummary,
} from "@thayquyt/contracts";
import { Button, Chips, TextField } from "@thayquyt/ui";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { DeskHead } from "../../page-head.tsx";
import { CourseCover, SeedArt } from "../../course-cover.tsx";
import { api } from "../../lib/api.ts";
import { DIFFICULTIES, LANGUAGES, options } from "../../lib/course-labels.ts";
import { teaching } from "../../lib/teaching.ts";
import { useLoad } from "../../lib/use-load.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { LoadView } from "../../load-view.tsx";
import { FormFailure, LevelField } from "../account/parts.tsx";
import { useCreateWithAi } from "./ai-draft.tsx";
import { StatusLamp, StatusTabs } from "./launch.tsx";

export function TeachCoursesPage() {
  const { state, retry } = useLoad(teaching.courses);
  const [creating, setCreating] = useState(false);
  const none = state.status === "ready" && state.data.length === 0;
  const open = creating || none;
  return (
    <>
      <title>Xưởng khoá học - ThayQuyt</title>
      <DeskHead
        title="Xưởng khoá học"
        lead={
          none
            ? "Đặt tên cho khoá đầu tiên. Bìa sách bên cạnh đổi theo lúc bạn gõ."
            : "Chọn một cuốn để soạn tiếp, hoặc đóng một cuốn mới."
        }
        actions={
          !none && (
            <Button
              variant={open ? "secondary" : "primary"}
              aria-expanded={open}
              onClick={() => setCreating(!creating)}
            >
              {open ? "Để sau" : "Khoá mới"}
            </Button>
          )
        }
      />
      {open && <NewCourse />}
      {!none && (
        <div className="pt-5">
          <LoadView state={state} retry={retry} what="kệ sách">
            {(courses) => <Shelf courses={courses} />}
          </LoadView>
        </div>
      )}
    </>
  );
}

function Shelf({ courses }: { courses: TeacherCourseSummary[] }) {
  const [params] = useSearchParams();
  const wanted = params.get("trang-thai");
  const shown = wanted ? courses.filter((c) => c.status === wanted) : courses;
  return (
    <>
      <StatusTabs items={courses} wanted={wanted} />
      {shown.length === 0 && <p className="mt-6">Không có khoá nào ở trạng thái này.</p>}
      <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {shown.map((course) => (
          <li key={course.id} className="tq-the">
            <SeedArt seed={course.id} />
            <div className="flex flex-1 flex-col items-start gap-1.5 p-5">
              <StatusLamp status={course.status} />
              <h2 className="mt-1 text-lg wrap-anywhere">
                <Link to={`/soan/khoa/${course.id}`} className="tq-phu-dong">
                  {course.title}
                </Link>
              </h2>
              {course.liveVersion !== null && course.status === "draft" && (
                <p className="text-sm">Học sinh đang thấy bản {course.liveVersion}</p>
              )}
              <p className="mt-auto text-sm text-muc-nhat">
                {course.educationLevel.name}, {course.author} soạn. {course.learnerCount} người học.
              </p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function NewCourse() {
  const navigate = useNavigate();
  const { state, retry } = useLoad(api.educationLevels);
  const [cover, setCover] = useState<{ title: string; language: Language | null }>({
    title: "",
    language: "cpp",
  });
  const { next, plain, aiButton } = useCreateWithAi();
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: createCourseInputSchema,
    read: (values) => ({ ...values, language: values.language || null }),
    async send(input) {
      const course = await teaching.createCourse(input);
      await navigate(next(`/soan/khoa/${course.id}`));
    },
  });
  return (
    <form
      noValidate
      aria-label="Khoá mới"
      className="mt-5 grid items-start gap-x-12 tq-khung gap-y-8 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_17rem]"
      onSubmit={(e) => void onSubmit(e)}
      onChange={(e) => {
        const data = new FormData(e.currentTarget);
        setCover({
          title: String(data.get("title")),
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
          <LevelField
            levels={state.status === "ready" ? state.data : []}
            error={errors.educationLevel && "Chọn một cấp học"}
          />
        )}
        <LanguageAndDifficulty language="cpp" />
        {failure && <FormFailure>{failure.message}</FormFailure>}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={pending} onClick={plain}>
            {pending ? "Đang đóng vở" : "Tạo khoá"}
          </Button>
          {aiButton(pending)}
        </div>
      </div>
      <div aria-hidden="true" className="max-lg:hidden">
        <CourseCover
          seed="moi"
          title={cover.title || "Tên khoá hiện ở đây"}
          language={cover.language}
        />
      </div>
    </form>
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
      <Chips
        name="language"
        legend="Ngôn ngữ"
        options={[...options(LANGUAGES), { value: "", label: "Không dùng code" }]}
        defaultValue={language}
      />
      <Chips
        name="difficulty"
        legend="Độ khó"
        options={options(DIFFICULTIES)}
        defaultValue={difficulty}
      />
    </>
  );
}
