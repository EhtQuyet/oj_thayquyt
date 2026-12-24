import type { Block, LessonFiles } from "@thayquyt/contracts";
import { CodeLines } from "@thayquyt/ui";
import { FileLink } from "./file-pick.tsx";

/** Nội dung bài học đúng như học sinh sẽ đọc. Mọi chữ đều là văn bản thường, không có HTML. */
export function LessonBlocks({
  blocks,
  files,
  active,
}: {
  blocks: Block[];
  files: LessonFiles;
  /** Khối đang được sửa, chỉ dùng ở màn xem thử của giáo viên. */
  active?: number;
}) {
  return (
    <div className="grid max-w-[68ch] gap-5">
      {blocks.map((block, i) => (
        <div key={i} className="min-w-0" data-dang-sua={i === active || undefined}>
          <BlockView block={block} files={files} />
        </div>
      ))}
    </div>
  );
}

function BlockView({ block, files }: { block: Block; files: LessonFiles }) {
  switch (block.type) {
    case "heading":
      return <h2 className="mt-3 text-2xl wrap-anywhere">{block.text}</h2>;
    case "paragraph":
      return <p className="tq-doc whitespace-pre-line wrap-anywhere">{block.text}</p>;
    case "code":
      return (
        <div className="tq-dem tq-khung min-w-0">
          <CodeLines code={block.code.replace(/\n+$/, "")} />
        </div>
      );
    case "video":
      return (
        <figure>
          <iframe
            className="aspect-video w-full rounded-lg border border-ke"
            src={`https://www.youtube-nocookie.com/embed/${block.videoId}`}
            title={block.title}
            loading="lazy"
            allow="fullscreen; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
          />
          <figcaption className="mt-1 text-sm">
            {block.title}.{" "}
            <a
              href={`https://www.youtube.com/watch?v=${block.videoId}`}
              target="_blank"
              rel="noreferrer"
            >
              Không xem được? Mở trên YouTube
            </a>
          </figcaption>
        </figure>
      );
    case "link":
      return (
        <p>
          Tài liệu:{" "}
          <a href={block.url} target="_blank" rel="noreferrer" className="wrap-anywhere">
            {block.title}
          </a>{" "}
          <span className="text-sm text-muc-nhat">({new URL(block.url).hostname})</span>
        </p>
      );
    case "image": {
      const file = files[block.fileId];
      return file?.url ? (
        <img
          src={file.url}
          alt={block.alt}
          loading="lazy"
          className="max-h-[80vh] max-w-full rounded-lg border border-ke"
        />
      ) : (
        <p className="text-muc-nhat">Ảnh chưa hiện được. Trong ảnh: {block.alt}</p>
      );
    }
    case "file": {
      const file = files[block.fileId];
      return file?.url ? (
        <p>
          Tải về: <FileLink file={file}>{block.title}</FileLink>
        </p>
      ) : (
        <p className="text-muc-nhat">Tệp &quot;{block.title}&quot; chưa tải được lúc này.</p>
      );
    }
  }
}
