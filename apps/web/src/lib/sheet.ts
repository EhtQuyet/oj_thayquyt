type Cell = string | number | null;

/** Chữ bắt đầu bằng =, +, -, @ bị Excel coi là công thức. Tên học sinh do người dùng tự đặt nên phải chặn. */
const cell = (value: Cell) => {
  const flat = String(value ?? "").replace(/[\t\r\n]+/g, " ");
  const safe = typeof value === "string" && /^\s*[=+\-@]/.test(flat) ? `'${flat}` : flat;
  return safe.includes('"') ? `"${safe.replaceAll('"', '""')}"` : safe;
};
export const sheetText = (rows: Cell[][]) => rows.map((r) => r.map(cell).join("\t")).join("\r\n");

/**
 * Bảng cách nhau bằng tab, mã UTF-16: Excel mở lên đủ dấu và đúng cột
 * dù máy đặt tiếng Việt hay tiếng Anh. CSV dấu phẩy thì không được như vậy.
 */
export function downloadSheet(name: string, rows: Cell[][]) {
  const text = `\uFEFF${sheetText(rows)}`;
  const units = new Uint16Array(text.length);
  for (let i = 0; i < text.length; i++) units[i] = text.charCodeAt(i);
  saveFile(`${name}.csv`, new Blob([units], { type: "text/csv;charset=utf-16le" }));
}

export function saveFile(name: string, content: Blob) {
  const url = URL.createObjectURL(content);
  const link = document.createElement("a");
  link.href = url;
  link.download = name.replace(/[\\/:*?"<>|]+/g, " ").trim();
  link.click();
  // Vài trình duyệt chưa kịp đọc nếu thu hồi ngay.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
