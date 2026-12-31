import type { Block, FileRef, LessonFiles } from "@thayquyt/contracts";
import { CodeEditor, Icon, IconButton, TextAreaField, TextField } from "@thayquyt/ui";
import type { DragEvent } from "react";
import { FilePick } from "../../file-pick.tsx";
import { type Piece, PIECES } from "./pieces.ts";

interface Props {
  piece: Piece;
  index: number;
  count: number;
  active: boolean;
  dragging: boolean;
  errors: Record<string, string>;
  files: LessonFiles;
  onChange: (block: Block) => void;
  onFile: (file: FileRef) => void;
  onMove: (step: -1 | 1) => void;
  onCopy: () => void;
  onRemove: () => void;
  onDragStart: (event: DragEvent) => void;
  onDragEnd: () => void;
}

/** Một khối đã ghép vào bài. Kéo bằng tay nắm, hoặc dùng nút lên xuống. */
export function PieceView(props: Props) {
  const { piece, index, count, active, dragging } = props;
  const { block } = piece;
  const { name, icon } = PIECES[block.type];
  const nth = `khối ${index + 1}`;
  return (
    <div
      className="tq-khoi-bai"
      data-loai={block.type}
      data-dang-sua={active || undefined}
      data-dang-keo={dragging || undefined}
    >
      <div className="flex min-h-11 items-center gap-1 pr-1 pl-1.5 max-sm:pl-3 pointer-coarse:pl-3">
        <span
          draggable
          title="Kéo để đổi chỗ"
          className="cursor-grab py-2 text-muc-nhat active:cursor-grabbing max-sm:hidden pointer-coarse:hidden"
          onDragStart={props.onDragStart}
          onDragEnd={props.onDragEnd}
        >
          <Icon name="grip" />
        </span>
        <span className="tq-loai">
          <Icon name={icon} />
        </span>
        <h3 className="mr-auto min-w-0 truncate pl-1.5 text-base">
          <span className="sr-only">Khối {index + 1}: </span>
          {name}
        </h3>
        <IconButton
          icon="up"
          label={`Đưa ${nth} lên`}
          disabled={index === 0}
          onClick={() => props.onMove(-1)}
        />
        <IconButton
          icon="down"
          label={`Đưa ${nth} xuống`}
          disabled={index === count - 1}
          onClick={() => props.onMove(1)}
        />
        <IconButton
          icon="copy"
          label={`Nhân đôi ${nth}`}
          className="max-sm:hidden"
          onClick={props.onCopy}
        />
        <IconButton icon="trash" label={`Bỏ ${nth}`} onClick={props.onRemove} />
      </div>
      <div className={block.type === "code" ? "tq-dem" : "px-3 pb-3 sm:px-4 sm:pb-4"}>
        <Fields
          block={block}
          path={`content.blocks.${index}`}
          errors={props.errors}
          files={props.files}
          onChange={props.onChange}
          onFile={props.onFile}
        />
      </div>
    </div>
  );
}

function Fields({
  block,
  path,
  errors,
  files,
  onChange,
  onFile,
}: { block: Block; path: string } & Pick<Props, "errors" | "files" | "onChange" | "onFile">) {
  const field = (name: string) => ({ name: `${path}.${name}`, error: errors[`${path}.${name}`] });
  switch (block.type) {
    case "heading":
      return (
        <TextField
          {...field("text")}
          label="Tiêu đề"
          hideLabel
          placeholder="Phần tiếp theo nói về gì?"
          maxLength={150}
          value={block.text}
          onChange={(e) => onChange({ ...block, text: e.target.value })}
        />
      );
    case "paragraph":
      return (
        <TextAreaField
          {...field("text")}
          label="Nội dung đoạn văn"
          hideLabel
          className="tq-tu-gian"
          placeholder="Giải thích như đang ngồi cạnh học sinh"
          rows={3}
          maxLength={5000}
          value={block.text}
          onChange={(e) => onChange({ ...block, text: e.target.value })}
        />
      );
    case "code":
      return (
        <CodeFields block={block} error={field("code").error} path={path} onChange={onChange} />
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
            placeholder="https://youtu.be/..."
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
            placeholder="https://"
            value={block.url}
            onChange={(e) => onChange({ ...block, url: e.target.value })}
          />
        </div>
      );
    case "image":
      return (
        <div className="grid gap-3">
          <FilePick
            purpose="lesson_image"
            label="Chọn ảnh"
            value={files[block.fileId] ?? null}
            error={field("fileId").error}
            onPicked={onFile}
          />
          <TextField
            {...field("alt")}
            label="Trong ảnh có gì"
            hint="Trình đọc màn hình đọc câu này cho em không nhìn thấy ảnh."
            maxLength={300}
            value={block.alt}
            onChange={(e) => onChange({ ...block, alt: e.target.value })}
          />
        </div>
      );
    case "file":
      return (
        <div className="grid gap-3">
          <FilePick
            purpose="lesson_file"
            label="Chọn tệp"
            value={files[block.fileId] ?? null}
            error={field("fileId").error}
            onPicked={onFile}
          />
          <TextField
            {...field("title")}
            label="Tên hiện cho học sinh"
            maxLength={150}
            value={block.title}
            onChange={(e) => onChange({ ...block, title: e.target.value })}
          />
        </div>
      );
  }
}

const FILES = [
  { language: "cpp", file: "main.cpp" },
  { language: "python", file: "main.py" },
  { language: "html", file: "index.html" },
  { language: "sql", file: "truy-van.sql" },
] as const;

function CodeFields({
  block,
  path,
  error,
  onChange,
}: {
  block: Extract<Block, { type: "code" }>;
  path: string;
  error?: string;
  onChange: (block: Block) => void;
}) {
  const id = `${path}.code`;
  return (
    <>
      <fieldset className="flex min-w-0 border-b border-ke">
        <legend className="sr-only">Ngôn ngữ của đoạn code</legend>
        {FILES.map(({ language, file }) => (
          <label key={language} className="tq-tab">
            <input
              type="radio"
              className="sr-only"
              name={`${path}.language`}
              checked={block.language === language}
              onChange={() => onChange({ ...block, language })}
            />
            {file}
          </label>
        ))}
      </fieldset>
      <CodeEditor
        id={id}
        label="Code"
        maxLength={10_000}
        value={block.code}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-loi` : undefined}
        onChange={(e) => onChange({ ...block, code: e.target.value })}
      />
      {error && (
        <p id={`${id}-loi`} className="px-3 pb-2 text-sm text-but-do">
          {error}
        </p>
      )}
    </>
  );
}
