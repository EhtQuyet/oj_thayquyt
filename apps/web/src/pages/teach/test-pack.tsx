import type { SaveProblemBody } from "@thayquyt/contracts";
import { Button } from "@thayquyt/ui";
import { useState } from "react";
import { readTestPack, samplePack, type TestPack, writeTestPack } from "../../lib/test-zip.ts";
import { ZipError } from "../../lib/zip.ts";

const MAX_BYTES = 10 * 1024 * 1024;

function download(blob: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  // Trình duyệt cần một chút để bắt đầu tải.
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

/** Nhập cả bộ test từ tệp zip. Đọc xong cho xem trước, bấm dùng mới thay bộ đang có. */
export function TestPackBox({
  slug,
  groups,
  samples,
  onUse,
}: {
  slug: string;
  groups: SaveProblemBody["groups"];
  samples: SaveProblemBody["statement"]["samples"];
  onUse: (pack: TestPack) => void;
}) {
  const [pack, setPack] = useState<{ name: string; value: TestPack } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function read(file: File) {
    setPack(null);
    setError(null);
    setDone(false);
    try {
      if (file.size > MAX_BYTES) throw new ZipError("Tệp zip nặng tối đa 10 MB");
      setPack({ name: file.name, value: await readTestPack(await file.arrayBuffer()) });
    } catch (e) {
      setError(e instanceof ZipError ? e.message : "Không đọc được tệp này. Thử nén lại giúp.");
    }
  }

  const has = groups.some((g) => g.tests.length > 0);
  return (
    <div className="tq-khung grid gap-3 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="tq-nut" data-kieu="secondary">
          <input
            type="file"
            accept=".zip"
            className="sr-only"
            aria-describedby="chuan-zip"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void read(file);
            }}
          />
          Nhập từ tệp zip
        </label>
        <button
          type="button"
          className="min-h-11 underline"
          onClick={() => download(samplePack(), "mau-bo-test.zip")}
        >
          Tải tệp mẫu
        </button>
        {has && (
          <button
            type="button"
            className="min-h-11 underline"
            onClick={() => download(writeTestPack(groups, samples), `${slug}-test.zip`)}
          >
            Tải bộ test này về
          </button>
        )}
      </div>
      <details id="chuan-zip">
        <summary className="min-h-11 cursor-pointer content-center">Tệp zip xếp thế nào?</summary>
        <div className="grid gap-2 pb-1 text-[0.9375rem]">
          <pre className="font-ma overflow-x-auto rounded-md border border-ke px-3 py-2 leading-relaxed">
            {`Phần 1 (40)/1.in    1.out
            2.in    2.out
Phần 2 (60)/1.in    1.out
vi-du/      1.in    1.out`}
          </pre>
          <p>
            Mỗi thư mục là một nhóm, số trong ngoặc là điểm. Thư mục <b>vi-du</b> điền vào phần Ví
            dụ, không bắt buộc. Không ghi điểm thì 100 điểm được chia đều. Nhóm và test xếp theo
            tên.
          </p>
          <p>Nhận cả đuôi .inp, .ans và bộ test kiểu Themis (mỗi test một thư mục).</p>
        </div>
      </details>
      {error && (
        <p role="alert" className="text-but-do wrap-anywhere">
          {error}
        </p>
      )}
      {pack && (
        <div role="status" className="grid gap-2 border-t border-ke pt-3">
          <p className="wrap-anywhere">
            <strong>{pack.name}</strong> có{" "}
            {pack.value.groups.reduce((sum, g) => sum + g.tests.length, 0)} test
            {pack.value.samples.length > 0 && ` và ${pack.value.samples.length} ví dụ`}:
          </p>
          <ul className="list-disc pl-5">
            {pack.value.groups.map((g, i) => (
              <li key={i} className="wrap-anywhere">
                {g.name}: {g.tests.length} test, {g.points} điểm
              </li>
            ))}
          </ul>
          {pack.value.notes.map((note) => (
            <p key={note} className="text-muc-nhat wrap-anywhere">
              {note}
            </p>
          ))}
          <div className="flex flex-wrap gap-3">
            <Button
              variant="secondary"
              onClick={() => {
                onUse(pack.value);
                setPack(null);
                setDone(true);
              }}
            >
              {has ? "Thay bộ test đang có" : "Dùng bộ test này"}
            </Button>
            <Button variant="secondary" onClick={() => setPack(null)}>
              Thôi
            </Button>
          </div>
        </div>
      )}
      {done && <p role="status">Đã điền bộ test ở bên dưới. Xem lại rồi bấm lưu bài.</p>}
    </div>
  );
}
