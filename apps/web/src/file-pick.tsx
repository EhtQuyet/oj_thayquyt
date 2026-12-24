import { FILE_RULES, type FilePurpose, type FileRef } from "@thayquyt/contracts";
import { useId } from "react";
import { fileSize, uploadFile } from "./lib/files.ts";
import { useTask } from "./task.tsx";

interface Props {
  purpose: FilePurpose;
  /** Chữ trên nút khi chưa có tệp. */
  label: string;
  value: { name: string; size: number } | null;
  /** Lỗi của biểu mẫu, ví dụ chưa chọn tệp. */
  error?: string;
  onPicked: (file: FileRef) => void;
}

/** Chọn tệp là tải lên ngay. Tệp cũ còn đó cho tới khi tệp mới lên xong. */
export function FilePick({ purpose, label, value, error, onPicked }: Props) {
  const id = useId();
  const { busy, failure, run } = useTask();
  const { extensions, maxBytes } = FILE_RULES[purpose];
  const message = failure?.message ?? error;
  return (
    <div>
      {value && (
        <p className="mb-2 wrap-anywhere">
          {value.name} <span className="text-muc-nhat">({fileSize(value.size)})</span>
        </p>
      )}
      <label className="tq-nut" data-kieu="secondary" aria-disabled={busy || undefined}>
        <input
          type="file"
          className="sr-only"
          accept={extensions.map((e) => `.${e}`).join(",")}
          disabled={busy}
          aria-invalid={message ? true : undefined}
          aria-describedby={message ? `${id}-loi ${id}-goi-y` : `${id}-goi-y`}
          onChange={(e) => {
            const file = e.target.files?.[0];
            // Chọn lại đúng tệp vừa rồi vẫn phải tải lên lại.
            e.target.value = "";
            if (file) void run(async () => onPicked(await uploadFile(purpose, file)));
          }}
        />
        {busy ? "Đang tải lên" : value ? "Đổi tệp khác" : label}
      </label>
      <p id={`${id}-goi-y`} className="mt-1 text-sm text-muc-nhat">
        {extensions.filter((e) => e !== "jpeg").join(", ")}. Nặng tối đa {maxBytes / 1024 / 1024}{" "}
        MB.
      </p>
      {message && (
        <p id={`${id}-loi`} role="alert" className="mt-1 text-sm text-but-do">
          {message}
        </p>
      )}
    </div>
  );
}

/** Tên tệp bấm vào là tải về. */
export function FileLink({ file, children }: { file: FileRef; children?: string }) {
  return (
    <a
      href={file.url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex min-h-11 items-center wrap-anywhere"
    >
      {children ?? file.name} ({fileSize(file.size)})
    </a>
  );
}
