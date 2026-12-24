const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").replace(/[đĐ]/g, "d").toLowerCase();

/** Tìm theo tên, gõ không dấu cũng ra: "tong hai so" khớp "Tổng hai số". */
export function matches(text: string, wanted: string) {
  const inside = plain(text);
  return plain(wanted)
    .split(/\s+/)
    .every((word) => inside.includes(word));
}
