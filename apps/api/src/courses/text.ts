import { randomBytes } from "node:crypto";

/** Bỏ dấu tiếng Việt và viết thường, để tìm không dấu và tạo đường dẫn. */
export const plain = (value: string) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").replace(/[đĐ]/g, "d").toLowerCase();

const slugify = (value: string, fallback: string) =>
  plain(value)
    .replaceAll("c++", "cpp")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 80)
    .replace(/^-+|-+$/g, "") || fallback;

/** Thêm dòng mới với đường dẫn lấy từ tên; trùng thì gắn thêm đuôi ngẫu nhiên. */
export async function insertWithSlug(
  title: string,
  fallback: string,
  insert: (slug: string) => Promise<{ id: string }[]>,
): Promise<string> {
  const slug = slugify(title, fallback);
  const [first] = await insert(slug);
  const [created] = first ? [first] : await insert(`${slug}-${randomBytes(4).toString("hex")}`);
  if (!created) throw new Error("Không tạo được đường dẫn");
  return created.id;
}

/** Mẫu LIKE khớp đúng chữ người dùng gõ, kể cả % và _. */
export const containing = (value: string) => `%${plain(value).replace(/[\\%_]/g, "\\$&")}%`;
