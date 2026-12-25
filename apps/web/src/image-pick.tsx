import { FILE_RULES, type FilePurpose, type FileRef } from "@thayquyt/contracts";
import { Button, Icon } from "@thayquyt/ui";
import { uploadFile } from "./lib/files.ts";
import { TaskFailure, useTask } from "./task.tsx";

/** Nút tải một ảnh trang trí lên. Ảnh được cắt đúng khuôn và làm nhẹ ngay trên máy người dùng. */
export function ImagePick({
  purpose,
  label,
  onPicked,
  onRemove,
}: {
  purpose: FilePurpose;
  label: string;
  onPicked: (file: FileRef) => Promise<void> | void;
  /** Có thì hiện nút bỏ ảnh. */
  onRemove?: () => Promise<void> | void;
}) {
  const { busy, failure, run } = useTask();
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <label className="tq-nut gap-2" data-kieu="secondary" aria-disabled={busy || undefined}>
          <input
            type="file"
            className="sr-only"
            accept={FILE_RULES[purpose].extensions.map((e) => `.${e}`).join(",")}
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void run(async () => onPicked(await uploadFile(purpose, file)));
            }}
          />
          <Icon name="image" />
          {busy ? "Đang lưu" : label}
        </label>
        {onRemove && (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => void run(async () => onRemove())}
          >
            Bỏ ảnh
          </Button>
        )}
      </div>
      <TaskFailure failure={failure} />
    </div>
  );
}
