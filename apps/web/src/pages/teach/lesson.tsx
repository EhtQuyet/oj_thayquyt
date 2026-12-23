import {
  type Block,
  blockSchema,
  type BlockType,
  type TeacherLesson,
  updateLessonBodySchema,
} from "@thayquyt/contracts";
import { Button, SelectField, TextAreaField, TextField } from "@thayquyt/ui";
import { useCallback, useState } from "react";
import { Link, useParams } from "react-router";
import { ApiRequestError, fieldErrors } from "../../lib/api.ts";
import { LANGUAGES, LESSON_TYPES, options } from "../../lib/course-labels.ts";
import { teaching } from "../../lib/teaching.ts";
import { useLeaveGuard } from "../../lib/use-leave-guard.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LessonBlocks } from "../../lesson-blocks.tsx";
import { LoadView } from "../../load-view.tsx";
import { TaskFailure, useTask } from "../../task.tsx";

const BLOCKS: Record<BlockType, string> = {
  paragraph: "Đoạn văn",
  heading: "Tiêu đề nhỏ",
  code: "Đoạn code",
  video: "Video YouTube",
  link: "Tài liệu",
};
const EMPTY: Record<BlockType, () => Block> = {
  paragraph: () => ({ type: "paragraph", text: "" }),
  heading: () => ({ type: "heading", text: "" }),
  code: () => ({ type: "code", language: "cpp", code: "" }),
  video: () => ({ type: "video", title: "", videoId: "" }),
  link: () => ({ type: "link", title: "", url: "https://" }),
};
const PREFIX = "content.blocks";

export function TeachLessonPage() {
  const { id = "" } = useParams();
  const load = useCallback(() => teaching.lesson(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView state={state} retry={retry} what="bài học">
      {(lesson) => <LessonEditor key={lesson.id} lesson={lesson} />}
    </LoadView>
  );
}

interface Draft {
  title: string;
  type: string;
  durationMinutes: string;
  blocks: { key: number; block: Block }[];
}

let nextKey = 0;
const keyed = (block: Block) => ({ key: nextKey++, block });

function LessonEditor({ lesson }: { lesson: TeacherLesson }) {
  const [draft, setDraft] = useState<Draft>(() => ({
    title: lesson.title,
    type: lesson.type,
    durationMinutes: String(lesson.durationMinutes),
    blocks: lesson.content.blocks.map(keyed),
  }));
  // Bản nháp là dữ liệu bất biến nên khác tham chiếu nghĩa là có sửa.
  const [saved, setSaved] = useState(draft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { busy, failure, run } = useTask();
  const dirty = draft !== saved;
  useLeaveGuard(dirty);

  const change = (next: Partial<Draft>) => setDraft((d) => ({ ...d, ...next }));
  const { blocks } = draft;

  function changeBlocks(next: Draft["blocks"]) {
    // Lỗi được đánh số theo vị trí khối, đổi vị trí thì không còn đúng.
    setErrors({});
    change({ blocks: next });
  }
  function move(index: number, step: -1 | 1) {
    const next = [...blocks];
    const [item] = next.splice(index, 1);
    if (item) next.splice(index + step, 0, item);
    changeBlocks(next);
  }

  function save() {
    const { title, type, durationMinutes } = draft;
    const parsed = updateLessonBodySchema.safeParse({
      title,
      type,
      durationMinutes,
      content: { blocks: blocks.map((b) => b.block) },
    });
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message,
      }));
      setErrors(fieldErrors(issues));
      const first = issues[0]?.path;
      if (first) document.getElementById(first)?.focus();
      return;
    }
    setErrors({});
    void run(async () => {
      try {
        await teaching.updateLesson(lesson.id, parsed.data);
        setSaved(draft);
      } catch (error) {
        if (error instanceof ApiRequestError) setErrors(error.fields);
        throw error;
      }
    });
  }

  const preview = blocks.flatMap(({ block }) => {
    const parsed = blockSchema.safeParse(block);
    return parsed.success ? [parsed.data] : [];
  });
  const skipped = blocks.length - preview.length;

  return (
    <>
      <title>{`${draft.title} - Soạn bài`}</title>
      <p>
        <Link to={`/soan/khoa/${lesson.course.id}`}>{lesson.course.title}</Link>
      </p>
      <h1 className="mt-1 text-3xl wrap-anywhere">{draft.title || "Bài chưa có tên"}</h1>
      {!lesson.editable && (
        <p className="mt-2">Khoá đang chờ duyệt hoặc đã cất nên bài này chỉ xem được.</p>
      )}
      <div className={lesson.editable ? "mt-6 grid gap-x-12 gap-y-10 lg:grid-cols-2" : "mt-6"}>
        {lesson.editable && (
          <form
            noValidate
            className="min-w-0"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <div className="grid gap-4 sm:grid-cols-[1fr_1fr]">
              <div className="sm:col-span-2">
                <TextField
                  name="title"
                  label="Tên bài"
                  maxLength={120}
                  value={draft.title}
                  onChange={(e) => change({ title: e.target.value })}
                  error={errors.title}
                />
              </div>
              <SelectField
                name="type"
                label="Loại bài"
                value={draft.type}
                onChange={(e) => change({ type: e.target.value })}
              >
                {options(LESSON_TYPES).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </SelectField>
              <TextField
                name="durationMinutes"
                label="Số phút học"
                type="number"
                min={1}
                max={300}
                value={draft.durationMinutes}
                onChange={(e) => change({ durationMinutes: e.target.value })}
                error={errors.durationMinutes}
              />
            </div>

            <h2 className="mt-8 text-xl">Nội dung</h2>
            {errors[PREFIX] && <p className="text-but-do">{errors[PREFIX]}</p>}
            <ol>
              {blocks.map(({ key, block }, i) => (
                <li key={key} className="border-b border-ke py-4">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-base">
                      {i + 1}. {BLOCKS[block.type]}
                    </h3>
                    <div className="flex gap-4">
                      <SmallButton disabled={i === 0} onClick={() => move(i, -1)}>
                        Lên
                      </SmallButton>
                      <SmallButton disabled={i === blocks.length - 1} onClick={() => move(i, 1)}>
                        Xuống
                      </SmallButton>
                      <SmallButton
                        onClick={() => changeBlocks(blocks.filter((b) => b.key !== key))}
                      >
                        Bỏ
                      </SmallButton>
                    </div>
                  </div>
                  <BlockFields
                    block={block}
                    path={`${PREFIX}.${i}`}
                    errors={errors}
                    onChange={(next) =>
                      change({
                        blocks: blocks.map((b) => (b.key === key ? { key, block: next } : b)),
                      })
                    }
                  />
                </li>
              ))}
            </ol>
            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Thêm khối">
              {(Object.keys(BLOCKS) as BlockType[]).map((type) => (
                <Button
                  key={type}
                  variant="secondary"
                  onClick={() => changeBlocks([...blocks, keyed(EMPTY[type]())])}
                >
                  Thêm {BLOCKS[type].charAt(0).toLowerCase() + BLOCKS[type].slice(1)}
                </Button>
              ))}
            </div>

            <div className="sticky bottom-0 mt-6 border-t border-ke bg-giay py-3">
              <div className="flex items-center gap-4">
                <Button type="submit" disabled={busy || !dirty}>
                  {busy ? "Đang lưu" : "Lưu bài"}
                </Button>
                <p role="status">
                  {Object.keys(errors).length > 0
                    ? "Còn ô cần sửa"
                    : dirty
                      ? "Có thay đổi chưa lưu"
                      : "Đã lưu"}
                </p>
              </div>
              <TaskFailure failure={failure} />
            </div>
          </form>
        )}
        <section aria-labelledby="xem-truoc" className="min-w-0" data-khoi="thcs">
          <h2 id="xem-truoc" className="mb-4 text-xl">
            Học sinh sẽ thấy
          </h2>
          {blocks.length === 0 && <p>Bài chưa có nội dung.</p>}
          <LessonBlocks blocks={preview} />
          {skipped > 0 && (
            <p className="mt-4 text-muc-nhat">{skipped} khối chưa điền xong nên chưa hiện ở đây.</p>
          )}
        </section>
      </div>
    </>
  );
}

function SmallButton(props: { disabled?: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      className="inline-flex min-h-(--cham) cursor-pointer items-center text-troi underline disabled:cursor-not-allowed disabled:text-muc-nhat disabled:no-underline"
      {...props}
    />
  );
}

function BlockFields({
  block,
  path,
  errors,
  onChange,
}: {
  block: Block;
  path: string;
  errors: Record<string, string>;
  onChange: (block: Block) => void;
}) {
  const field = (name: string) => ({ name: `${path}.${name}`, error: errors[`${path}.${name}`] });
  switch (block.type) {
    case "heading":
      return (
        <TextField
          {...field("text")}
          label="Chữ"
          maxLength={150}
          value={block.text}
          onChange={(e) => onChange({ ...block, text: e.target.value })}
        />
      );
    case "paragraph":
      return (
        <TextAreaField
          {...field("text")}
          label="Chữ"
          rows={5}
          maxLength={5000}
          value={block.text}
          onChange={(e) => onChange({ ...block, text: e.target.value })}
        />
      );
    case "code":
      return (
        <div className="grid gap-3">
          <SelectField
            {...field("language")}
            label="Ngôn ngữ"
            value={block.language}
            onChange={(e) =>
              onChange({ ...block, language: e.target.value === "python" ? "python" : "cpp" })
            }
          >
            <option value="cpp">{LANGUAGES.cpp}</option>
            <option value="python">{LANGUAGES.python}</option>
          </SelectField>
          <TextAreaField
            {...field("code")}
            label="Code"
            rows={8}
            maxLength={10_000}
            spellCheck={false}
            wrap="off"
            className="font-ma"
            value={block.code}
            onChange={(e) => onChange({ ...block, code: e.target.value })}
          />
        </div>
      );
    case "video":
      return (
        <div className="grid gap-3">
          <TextField
            {...field("title")}
            label="Tên video"
            maxLength={150}
            value={block.title}
            onChange={(e) => onChange({ ...block, title: e.target.value })}
          />
          <TextField
            {...field("videoId")}
            label="Liên kết YouTube"
            hint="Dán địa chỉ của video, ví dụ https://youtu.be/..."
            value={block.videoId}
            onChange={(e) => onChange({ ...block, videoId: e.target.value })}
          />
        </div>
      );
    case "link":
      return (
        <div className="grid gap-3">
          <TextField
            {...field("title")}
            label="Tên tài liệu"
            maxLength={150}
            value={block.title}
            onChange={(e) => onChange({ ...block, title: e.target.value })}
          />
          <TextField
            {...field("url")}
            label="Liên kết"
            type="url"
            hint="Bắt đầu bằng https://"
            value={block.url}
            onChange={(e) => onChange({ ...block, url: e.target.value })}
          />
        </div>
      );
  }
}
