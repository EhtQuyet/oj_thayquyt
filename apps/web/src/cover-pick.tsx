import { ImagePick } from "./image-pick.tsx";
import { COVERS, type CoverName, coverUrl } from "./lib/course-covers.ts";
import { uploadFile } from "./lib/files.ts";
import { TaskFailure, useTask } from "./task.tsx";

export interface CoverChoice {
  /** Ảnh để xem trước. */
  url: string;
  /** Mã tệp để gắn vào khoá. Bìa có sẵn chỉ được tải lên kho khi thật sự cần mã. */
  fileId: () => Promise<string>;
}

const readyMade = (name: CoverName): CoverChoice => ({
  url: coverUrl(name),
  async fileId() {
    const picture = await (await fetch(coverUrl(name))).blob();
    const file = new File([picture], `${name}.webp`, { type: "image/webp" });
    return (await uploadFile("course_cover", file)).id;
  },
});

/** Chọn bìa khoá học: một trong tám bìa có sẵn, hoặc ảnh của người soạn. */
export function CoverPick({
  current,
  onPick,
}: {
  /** Ảnh đang dùng; null là bìa mặc định. */
  current: string | null;
  onPick: (choice: CoverChoice | null) => Promise<void> | void;
}) {
  const { busy, failure, run } = useTask();
  return (
    <div className="grid gap-3">
      <ul className="grid grid-cols-4 gap-2">
        {(Object.keys(COVERS) as CoverName[]).map((name) => (
          <li key={name}>
            <button
              type="button"
              aria-label={`Bìa ${COVERS[name]}`}
              title={COVERS[name]}
              aria-pressed={current === coverUrl(name)}
              disabled={busy}
              className="tq-chon-bia"
              onClick={() => void run(async () => onPick(readyMade(name)))}
            >
              <img src={coverUrl(name)} alt="" width="1200" height="675" loading="lazy" />
            </button>
          </li>
        ))}
      </ul>
      <TaskFailure failure={failure} />
      <ImagePick
        purpose="course_cover"
        label="Tải ảnh khác"
        onPicked={(file) => onPick({ url: file.url, fileId: () => Promise.resolve(file.id) })}
        onRemove={current ? () => onPick(null) : undefined}
      />
    </div>
  );
}
