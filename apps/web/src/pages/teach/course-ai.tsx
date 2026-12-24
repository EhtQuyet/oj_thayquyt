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
  /** Phần giới thiệu đang sửa dở. */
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
    <AiDraft
      kind="course"
      title={course.title}
      about="AI đề xuất khung khoá để thầy cô xem và bỏ bớt trước khi ghép."
      makes={["Tóm tắt", "Mô tả", "Các chương", "Tên từng bài"]}
      ideas={[
        "Khoá C++ cho lớp 8 chưa học lập trình, 12 buổi, cuối khoá viết được trò chơi đoán số.",
        "Ôn thi học sinh giỏi tỉnh: đệ quy, sắp xếp, quy hoạch động. Các em đã quen với mảng.",
      ]}
      placeholder="Khoá cho ai, học bao nhiêu buổi, cuối khoá làm được gì."
      options={{ modules: count }}
      onDraft={(draft) => {
        setOutline(draft);
        return { text: "Khung khoá ở ngay dưới đây, chưa ghép vào khoá." };
      }}
      result={
        (outline || failure) && (
          <section aria-label="Khung AI đề xuất" className="grid gap-3">
            {outline && (
              <>
                <ol className="grid gap-2">
                  {outline.modules.map((m, i) => (
                    <li key={`${i}-${m.title}`} className="rounded-md border border-ke py-1 pl-4">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="pt-2.5 text-base wrap-anywhere">{m.title}</h3>
                        <IconButton
                          icon="trash"
                          label={`Bỏ chương ${m.title}`}
                          disabled={busy}
                          onClick={() =>
                            setOutline({ ...outline, modules: removeAt(outline.modules, i) })
                          }
                        />
                      </div>
                      <ul className="list-disc pr-3 pb-2 pl-5 text-sm">
                        {m.lessons.map((title) => (
                          <li key={title} className="wrap-anywhere">
                            {title}
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ol>
                <div className="flex flex-wrap gap-3">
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
                </div>
                <p className="text-sm text-muc-nhat">
                  {unsaved
                    ? "Lưu phần giới thiệu trước rồi mới ghép được."
                    : "Chương nối vào cuối mục lục và lưu ngay. Các bài còn trống, mở từng bài để soạn."}
                </p>
              </>
            )}
            <TaskFailure failure={failure} />
          </section>
        )
      }
    >
      <Chips
        name="ai-modules"
        legend="Số chương"
        options={["3", "4", "6", "8"].map((value) => ({ value, label: value }))}
        value={count}
        onChange={setCount}
      />
    </AiDraft>
  );
}
