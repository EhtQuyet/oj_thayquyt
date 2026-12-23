/** Bỏ dấu tiếng Việt và viết thường, để tìm không dấu và tạo đường dẫn. */
export const plain = (value: string) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").replace(/[đĐ]/g, "d").toLowerCase();

export const slugify = (value: string) =>
  plain(value)
    .replaceAll("c++", "cpp")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 80)
    .replace(/^-+|-+$/g, "") || "khoa-hoc";

/** Mẫu LIKE khớp đúng chữ người dùng gõ, kể cả % và _. */
export const containing = (value: string) => `%${plain(value).replace(/[\\%_]/g, "\\$&")}%`;
