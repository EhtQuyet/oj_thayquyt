import { renderAsync } from "docx-preview";
import type { Mount } from "./index.tsx";

const SAFE_LINK = /^(https?:|mailto:|#)/i;

/** Vẽ tệp Word trong shadow root để kiểu chữ của tệp không lan ra trang và ngược lại. */
export const mountWord: Mount = async (host, bytes, onChange) => {
  const inner = host.firstElementChild as HTMLElement;
  const root = inner.shadowRoot ?? inner.attachShadow({ mode: "open" });
  const styles = document.createElement("div");
  const body = document.createElement("div");
  await renderAsync(new Blob([bytes]), body, styles, {
    ignoreFonts: true,
    // Phần nhúng nguyên trang HTML là nội dung lạ, không dựng.
    renderAltChunks: false,
    renderComments: false,
    renderChanges: false,
  });
  for (const link of body.querySelectorAll("a")) {
    const href = link.getAttribute("href") ?? "";
    if (!SAFE_LINK.test(href)) link.removeAttribute("href");
    else if (!href.startsWith("#")) {
      link.target = "_blank";
      link.rel = "noreferrer";
    }
  }
  const own = document.createElement("style");
  own.textContent =
    ".docx-wrapper{background:none!important;padding:0!important}" +
    ".docx-wrapper>section.docx{box-shadow:none!important;margin-bottom:12px!important}";
  root.replaceChildren(styles, own, body);
  // Trang giấy rộng cố định: màn hẹp thì thu nhỏ cả trang cho vừa bề ngang.
  let wanted: number | null = null;
  let shown = 1;
  const fit = () => {
    inner.style.zoom = "1";
    const paper = body.querySelector<HTMLElement>("section")?.offsetWidth ?? 0;
    shown = wanted ?? (paper > 0 ? Math.min(1, (host.clientWidth - 16) / paper) : 1);
    inner.style.zoom = String(shown);
    // Phóng to quá bề ngang thì giấy neo ở mép trái để cuộn ngang tới được mọi chỗ.
    inner.style.width = paper * shown > host.clientWidth ? `${paper}px` : "";
    onChange({ zoom: Math.round(shown * 100) });
  };
  fit();
  let width = host.clientWidth;
  const resize = new ResizeObserver(() => {
    if (host.clientWidth === width) return;
    width = host.clientWidth;
    fit();
  });
  resize.observe(host);
  return {
    zoom(step) {
      wanted = Math.min(3, Math.max(0.25, shown * (step > 0 ? 1.2 : 1 / 1.2)));
      fit();
    },
    destroy() {
      resize.disconnect();
      root.replaceChildren();
    },
  };
};
