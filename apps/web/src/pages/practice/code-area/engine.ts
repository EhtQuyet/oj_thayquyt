import type { CodeLanguage } from "@thayquyt/contracts";

export interface EngineOptions {
  host: HTMLElement;
  value: string;
  language: CodeLanguage;
  /** Tên của ô code cho trình đọc màn hình. */
  label: string;
  onChange: (value: string) => void;
}
/** Dựng trình soạn vào `host` và trả về hàm dọn dẹp. Hai trình soạn dùng chung khuôn này (ADR-011). */
export type Engine = (options: EngineOptions) => () => void;

/** Màu lấy từ token của vùng chứa, để trình soạn không có bảng màu riêng. */
export function palette(host: HTMLElement) {
  const style = getComputedStyle(host);
  const color = (name: string) => style.getPropertyValue(`--${name}`).trim();
  return {
    background: color("giay"),
    line: color("nen"),
    guide: color("ke"),
    text: color("muc"),
    faint: color("muc-nhat"),
    keyword: color("ma-khoa"),
    number: color("ma-so"),
    string: color("ma-chuoi"),
    name: color("ma-ham"),
    comment: color("ma-ghi-chu"),
    font: color("font-code"),
  };
}
