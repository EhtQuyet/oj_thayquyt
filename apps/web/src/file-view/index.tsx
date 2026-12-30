import type { FileRef } from "@thayquyt/contracts";
import { fileExtension } from "@thayquyt/contracts";
import { Button, IconButton } from "@thayquyt/ui";
import { useEffect, useRef, useState } from "react";
import { Loading } from "../loading.tsx";

interface Position {
  /** Tệp Word không chia trang sẵn nên không có. */
  page?: number;
  pages?: number;
  /** Phần trăm. */
  zoom: number;
}
interface Viewer {
  zoom: (step: 1 | -1) => void;
  destroy: () => void;
}
/** `host` là khung cuộn, bên trong có sẵn một thẻ để vẽ các trang. */
export type Mount = (
  host: HTMLDivElement,
  bytes: Uint8Array<ArrayBuffer>,
  onChange: (at: Position) => void,
) => Promise<Viewer>;

/** Trình xem tải riêng, chỉ khi mở đúng loại tệp đó. */
const VIEWERS: Partial<Record<string, () => Promise<Mount>>> = {
  pdf: () => import("./pdf.ts").then((m) => m.mountPdf),
  docx: () => import("./word.ts").then((m) => m.mountWord),
};
const KINDS: Partial<Record<string, string>> = {
  pptx: "Tệp PowerPoint",
  xlsx: "Tệp Excel",
  sb3: "Dự án Scratch",
};

/** Xem tệp ngay trên trang. Tệp đi thẳng từ kho về trình duyệt, không qua dịch vụ nào khác. */
export function FileView({ file, title }: { file: FileRef; title: string }) {
  const extension = fileExtension(file.name) ?? "";
  return VIEWERS[extension] ? (
    <Frame key={file.id} file={file} title={title} open={VIEWERS[extension]} />
  ) : (
    <p className="tq-khung mt-5 p-6">
      {KINDS[extension] ?? "Loại tệp này"} chưa xem được trên web. Tải về để mở bằng phần mềm trên
      máy.
    </p>
  );
}

function Frame({
  file,
  title,
  open,
}: {
  file: FileRef;
  title: string;
  open: () => Promise<Mount>;
}) {
  const host = useRef<HTMLDivElement>(null);
  const viewer = useRef<Viewer | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [at, setAt] = useState<Position | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function start() {
      const [mount, bytes] = await Promise.all([
        open(),
        fetch(file.url, { method: "GET", signal }).then((response) => {
          if (!response.ok) throw new Error(`Kho tệp trả ${response.status}`);
          return response.arrayBuffer();
        }),
      ]);
      if (signal.aborted || !host.current) return;
      const made = await mount(host.current, new Uint8Array(bytes), (next) => {
        if (!signal.aborted) setAt(next);
      });
      if (signal.aborted) {
        made.destroy();
        return;
      }
      viewer.current = made;
      setStatus("ready");
    }
    start().catch(() => {
      if (!signal.aborted) setStatus("error");
    });
    return () => {
      controller.abort();
      viewer.current?.destroy();
      viewer.current = null;
    };
    // Link ký sẵn đổi sau mỗi lần tải danh sách, còn tệp thì vẫn vậy: chỉ mở lại khi bấm thử lại.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  return (
    <section aria-label={`Xem ${title}`} className="tq-xem-tep">
      {at && status === "ready" && (
        <div className="tq-xem-tep-dau">
          <p className="mr-auto">{at.page && `Trang ${at.page} trên ${at.pages}`}</p>
          <IconButton icon="minus" label="Thu nhỏ" onClick={() => viewer.current?.zoom(-1)} />
          <span className="min-w-12 text-center">{at.zoom}%</span>
          <IconButton icon="plus" label="Phóng to" onClick={() => viewer.current?.zoom(1)} />
        </div>
      )}
      <div className="tq-xem-tep-khung">
        {/* tabIndex: để cuộn được bằng phím. */}
        <div ref={host} key={attempt} tabIndex={0} role="group" aria-label="Nội dung tệp">
          <div className="pdfViewer" />
        </div>
        {status === "loading" && (
          <div className="tq-xem-tep-bao">
            <Loading>Đang mở tệp</Loading>
          </div>
        )}
        {status === "error" && (
          <div role="alert" className="tq-xem-tep-bao">
            <p>Chưa mở được tệp ở đây. Thử lại, hoặc tải về để xem.</p>
            <Button
              variant="secondary"
              onClick={() => {
                setStatus("loading");
                setAt(null);
                setAttempt((n) => n + 1);
              }}
            >
              Thử lại
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
