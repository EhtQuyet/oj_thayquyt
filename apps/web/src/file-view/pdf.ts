import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import jbig2 from "pdfjs-dist/wasm/jbig2.wasm?url";
import jpeg2000 from "pdfjs-dist/wasm/openjpeg.wasm?url";
import color from "pdfjs-dist/wasm/qcms_bg.wasm?url";
import PdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?worker";
import { EventBus, LinkTarget, PDFLinkService, PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";
import "pdfjs-dist/web/pdf_viewer.css";
import type { Mount } from "./index.tsx";

/** Bộ giải mã ảnh trong tệp scan. Chỉ tải khi tệp có loại ảnh đó. */
const WASM: Record<string, string> = {
  "jbig2.wasm": jbig2,
  "openjpeg.wasm": jpeg2000,
  "qcms_bg.wasm": color,
};
class Binaries {
  async fetch({ filename }: { kind: string; filename: string }) {
    const url = WASM[filename];
    if (!url) throw new Error(`Không kèm ${filename}`);
    return new Uint8Array(await (await fetch(url)).arrayBuffer());
  }
}

export const mountPdf: Mount = async (host, bytes, onChange) => {
  GlobalWorkerOptions.workerPort ??= new PdfWorker();
  const task = getDocument({
    data: bytes,
    BinaryDataFactory: Binaries,
    useWorkerFetch: false,
    enableXfa: false,
  });
  const pdf = await task.promise;
  const eventBus = new EventBus();
  const linkService = new PDFLinkService({ eventBus, externalLinkTarget: LinkTarget.BLANK });
  const viewer = new PDFViewer({
    container: host,
    viewer: host.firstElementChild as HTMLDivElement,
    eventBus,
    linkService,
    // Chỉ xem: không điền biểu mẫu, không ghi chú lên tệp.
    annotationMode: 1,
    annotationEditorMode: -1,
    removePageBorders: true,
  });
  linkService.setViewer(viewer);
  const report = () =>
    onChange({
      page: viewer.currentPageNumber,
      pages: pdf.numPages,
      zoom: Math.round(viewer.currentScale * 100),
    });
  // "auto" là vừa bề ngang, nhưng không phóng quá 125% trên màn rộng.
  let fitted = true;
  const fit = () => {
    if (fitted && host.clientWidth > 0) viewer.currentScaleValue = "auto";
  };
  eventBus.on("pagesinit", () => {
    fit();
    report();
  });
  eventBus.on("pagechanging", report);
  eventBus.on("scalechanging", report);
  viewer.setDocument(pdf);
  linkService.setDocument(pdf);
  const resize = new ResizeObserver(fit);
  resize.observe(host);
  return {
    zoom(step) {
      fitted = false;
      if (step > 0) viewer.increaseScale();
      else viewer.decreaseScale();
    },
    destroy() {
      resize.disconnect();
      viewer.cleanup();
      void task.destroy();
    },
  };
};
