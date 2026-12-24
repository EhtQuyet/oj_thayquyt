/** Chữ đầu của họ và của tên, ví dụ "Bùi Gia Khôi" thành "BK". */
export const initials = (name: string) => {
  const words = name.trim().split(/\s+/);
  return [words[0], words.length > 1 ? words.at(-1) : ""].map((w) => w?.[0] ?? "").join("");
};
