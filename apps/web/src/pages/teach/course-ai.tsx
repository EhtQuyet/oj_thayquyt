import type { Drafts, TeacherCourse } from "@thayquyt/contracts";
import { Button, Chips, IconButton } from "@thayquyt/ui";
import { useState } from "react";
import { teaching } from "../../lib/teaching.ts";
import { TaskFailure, useTask } from "../../task.tsx";
import { AiDraft } from "./ai-draft.tsx";
import { removeAt } from "./use-editor.tsx";

type Outline = Drafts["course"];

/**
 * AI lên khung khoá. Mục lục lưu ngay từng thao tác chứ không có bản nháp như các bài khác,
 * nên khung được bày ra cho xem và bỏ bớt trước, bấm ghép mới ghi vào khoá.
 */
export function CourseAi({
  course,
  unsaved,
  onChange,
}: {
  course: TeacherCourse;
  /** Nhãn vở đang sửa dở. */
  unsaved: boolean;
  onChange: (course: TeacherCourse) => void;
}) {
  const [count, setCount] = useState("4");
  const [outline, setOutline] = useState<Outline | null>(null);
  const { busy, failure, run } = useTask();
  const lessons = outline?.modules.reduce((sum, m) => sum + m.lessons.length, 0) ?? 0;

  async function apply({ summary, description, outcomes, modules }: Outline) {
    let left = modules;
    let made: string | null = null;
    await run(async () => {
      try {
        // Chỉ điền ô đang trống, không đè lên chữ thầy cô đã viết.
        await teaching.updateCourse(course.id, {
          ...(course.summary === "" && { summary }),
          ...(course.description === "" && { description }),
          ...(course.outcomes.length === 0 && { outcomes }),
        });
        for (const module of modules) {
          const next = await teaching.addModule(course.id, module.title);
          made = next.modules.at(-1)?.id ?? null;
          left = left.slice(1);
          if (made) for (const title of module.lessons) await teaching.addLesson(made, title);
        }
      } finally {
        // Đứt giữa chừng thì chương nào đã ghép không còn trong khung, bấm lại không bị trùng.
        setOutline(left.length > 0 ? { summary, description, outcomes, modules: left } : null);
        onChange(await teaching.course(course.id));
      }
    });
  }

  return (
    <>
      <AiDraft
        kind="course"
        title={course.title}
        about="AI lên khung khoá: phần giới thiệu, các chương và tên từng bài. Xem trước rồi mới ghép."
        placeholder="Khoá C++ cho lớp 8 chưa học lập trình, học 12 buổi, cuối khoá viết được trò chơi đoán số."
        options={{ modules: count }}
        onDraft={(draft) => {
          setOutline(draft);
          return { text: "Khung khoá ở ngay dưới đây, chưa ghép vào khoá." };
        }}
      >
        <Chips
          name="ai-modules"
          legend="Số chương"
          options={["3", "4", "6", "8"].map((value) => ({ value, label: value }))}
          value={count}
          onChange={setCount}
        />
      </AiDraft>
      {outline && (
        <section aria-labelledby="khung-ai" className="tq-khung mt-4 grid gap-4 p-5">
          <h2 id="khung-ai" className="text-xl">
            Khung AI đề xuất
          </h2>
          <p>{outline.summary}</p>
          <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {outline.modules.map((m, i) => (
              <li key={`${i}-${m.title}`} className="rounded-md border border-ke p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="pt-2 text-lg wrap-anywhere">{m.title}</h3>
                  <IconButton
                    icon="trash"
                    label={`Bỏ chương ${m.title}`}
                    disabled={busy}
                    onClick={() =>
                      setOutline({ ...outline, modules: removeAt(outline.modules, i) })
                    }
                  />
                </div>
                <ul className="mt-1 list-disc pl-5">
                  {m.lessons.map((title) => (
                    <li key={title} className="wrap-anywhere">
                      {title}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              disabled={busy || unsaved || outline.modules.length === 0}
              onClick={() => void apply(outline)}
            >
              {busy
                ? "Đang ghép"
                : `Ghép ${outline.modules.length} chương, ${lessons} bài vào khoá`}
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => setOutline(null)}>
              Bỏ khung này
            </Button>
            {unsaved && <p>Lưu nhãn vở trước rồi mới ghép được.</p>}
          </div>
          <p className="text-sm text-muc-nhat">
            Chương nối vào cuối mục lục. Các bài còn trống, mở từng bài để soạn.
          </p>
        </section>
      )}
      <TaskFailure failure={failure} />
    </>
  );
}
