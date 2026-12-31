import type { ScratchAsk } from "@thayquyt/contracts";
import { countBlocks, projectText, ScratchError } from "@thayquyt/scratch";
import { ActionIcon, CodeLines } from "@thayquyt/ui";
import { useId, useState } from "react";
import { readScratchFile } from "../../lib/scratch-file.ts";

interface Props {
  /** Phần khối lệnh đã lấy từ tệp, trống là chưa chọn tệp. */
  source: string;
  ask: ScratchAsk;
  onChange: (source: string) => void;
}

/** Chỗ chọn tệp .sb3, đứng thay ô viết code. Chọn xong thì hiện khối lệnh thành chữ để em soát lại. */
export function ScratchArea({ source, ask, onChange }: Props) {
  const id = useId();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError("");
    try {
      onChange(await readScratchFile(file));
      setName(file.name);
    } catch (reason) {
      setError(
        reason instanceof ScratchError
          ? reason.message
          : "Chưa mở được tệp này. Chọn lại giúp nhé.",
      );
    }
  }

  return (
    <div
      className="tq-o-scratch"
      data-tha={over || undefined}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        void pick(e.dataTransfer.files[0]);
      }}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
        {source && (
          <p className="min-w-0 flex-1 basis-48">
            <span className="block font-semibold wrap-anywhere">{name || "Dự án đã chọn"}</span>
            <span className="text-sm text-muc-nhat">{countBlocks(source)} khối lệnh</span>
          </p>
        )}
        <label className="tq-nut gap-2" data-kieu="secondary">
          <input
            type="file"
            accept=".sb3"
            className="sr-only"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-loi` : undefined}
            onChange={(e) => {
              const file = e.target.files?.[0];
              // Sửa dự án rồi lưu đè cùng tên thì vẫn phải đọc lại.
              e.target.value = "";
              void pick(file);
            }}
          />
          <ActionIcon name="file" />
          {source ? "Chọn tệp khác" : "Chọn tệp .sb3"}
        </label>
        {!source && (
          <p className="hidden text-sm text-muc-nhat lg:block">hoặc kéo tệp thả vào đây</p>
        )}
      </div>
      {error && (
        <p id={`${id}-loi`} role="alert" className="px-4 pb-4 text-but-do">
          {error}
        </p>
      )}
      {source ? (
        <div className="border-t border-ke">
          <CodeLines code={projectText(source)} />
        </div>
      ) : (
        <Rules ask={ask} />
      )}
    </div>
  );
}

function Rules({ ask }: { ask: ScratchAsk }) {
  return (
    <div className="grid gap-4 border-t border-ke p-4">
      <section>
        <h3 className="mb-1.5 text-base">Để máy chấm được bài</h3>
        <ul className="tq-y-chinh">
          <li>Bắt đầu bằng khối cờ xanh.</li>
          <li>
            Lấy dữ liệu bằng khối <b>hỏi … và đợi</b>.{" "}
            {ask === "line"
              ? "Mỗi lần hỏi nhận nguyên một dòng."
              : "Mỗi lần hỏi nhận một số hoặc một từ, kể cả khi đề cho nhiều số trên một dòng."}
          </li>
          <li>
            Trả kết quả bằng khối <b>nói</b>. Mỗi lần nói là một dòng, nên đừng nói thêm chữ nào
            ngoài kết quả.
          </li>
          <li>
            Nhiều kết quả thì thêm hết vào danh sách tên <b>ket qua</b>. Có danh sách này thì máy
            chỉ chấm danh sách.
          </li>
        </ul>
      </section>
      <section>
        <h3 className="mb-1.5 text-base">Lấy tệp .sb3</h3>
        <p>
          Trong Scratch, mở <b>Tập tin</b>, chọn <b>Lưu về máy tính</b>. Máy chỉ gửi khối lệnh, hình
          và âm thanh vẫn ở trên máy của em.
        </p>
      </section>
    </div>
  );
}
