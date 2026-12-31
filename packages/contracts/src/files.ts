import { z } from "zod";
import { id } from "./fields.ts";

const MB = 1024 * 1024;
export const UPLOADS_PER_10_MINUTES = 30;
/** Link tải ký sẵn hết hạn sau chừng này giây, đủ cho một buổi học mở trang từ đầu tới cuối. */
export const FILE_LINK_SECONDS = 6 * 3600;

/** Kiểu nội dung theo đuôi tệp. Ngoài danh sách này thì không nhận. */
export const FILE_TYPES = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  sb3: "application/x.scratch.sb3",
} as const;
export type FileExtension = keyof typeof FILE_TYPES;

export const filePurposeSchema = z.enum([
  "lesson_image",
  "lesson_file",
  "scratch",
  "answer",
  /** Ảnh chụp hoặc tệp PDF của bài tự luận. */
  "essay",
  "avatar",
  "course_cover",
]);
export type FilePurpose = z.infer<typeof filePurposeSchema>;
/** Mỗi chỗ nhận những đuôi nào và nặng tối đa bao nhiêu. */
export const FILE_RULES: Record<FilePurpose, { extensions: FileExtension[]; maxBytes: number }> = {
  lesson_image: { extensions: ["png", "jpg", "jpeg", "webp", "gif"], maxBytes: 5 * MB },
  lesson_file: { extensions: ["pdf", "docx", "pptx", "xlsx", "sb3"], maxBytes: 10 * MB },
  scratch: { extensions: ["sb3"], maxBytes: 10 * MB },
  // Web cắt và thu nhỏ trước khi gửi, nên hai loại này luôn nhẹ.
  avatar: { extensions: ["png", "jpg", "jpeg", "webp"], maxBytes: MB },
  course_cover: { extensions: ["png", "jpg", "jpeg", "webp"], maxBytes: 3 * MB },
  essay: { extensions: ["png", "jpg", "jpeg", "webp", "pdf"], maxBytes: 10 * MB },
  answer: {
    extensions: ["pdf", "docx", "pptx", "xlsx", "sb3", "png", "jpg", "jpeg", "webp"],
    maxBytes: 10 * MB,
  },
};

export function fileExtension(name: string): FileExtension | null {
  const extension = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? "";
  return extension in FILE_TYPES ? (extension as FileExtension) : null;
}

/** Lý do không nhận được tệp, hoặc null. Web dùng để báo trước khi gửi, API luôn kiểm tra lại. */
export function fileProblem(purpose: FilePurpose, name: string, size: number): string | null {
  const { extensions, maxBytes } = FILE_RULES[purpose];
  const extension = fileExtension(name);
  if (!extension || !extensions.includes(extension)) {
    return `Chỉ nhận tệp ${extensions.filter((e) => e !== "jpeg").join(", ")}`;
  }
  if (size === 0) return "Tệp này rỗng";
  return size > maxBytes ? `Tệp nặng tối đa ${maxBytes / MB} MB` : null;
}

export const uploadQuerySchema = z.object({
  purpose: filePurposeSchema,
  name: z
    .string()
    .trim()
    .min(1)
    .max(200, "Tên tệp dài tối đa 200 ký tự")
    // Tên đi vào header tải xuống và vào trang chấm nên không nhận ký tự điều khiển.
    .regex(/^[^\p{Cc}\p{Cf}/\\]+$/u, "Tên tệp có ký tự lạ"),
});

/** Link ký sẵn của một ảnh trang trí, null khi chưa có ảnh. Hết hạn như mọi link tệp khác. */
export const imageLinkSchema = z.string().nullable();

export const fileRefSchema = z.object({
  id,
  name: z.string(),
  size: z.number().int(),
  /** Link ký sẵn, chỉ dùng được trong thời gian ngắn. Không lưu lại. */
  url: z.string(),
});
export type FileRef = z.infer<typeof fileRefSchema>;
export const fileResponseSchema = z.object({ data: fileRefSchema });
