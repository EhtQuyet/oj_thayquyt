import { z } from "zod";
import { fileRefSchema, imageLinkSchema } from "./files.ts";
import { id, text } from "./fields.ts";
import { newSubjectFields, subjectFields, subjectSchema, subjectShown } from "./subjects.ts";

/**
 * Trạng thái của một bộ trắc nghiệm hay tài liệu với học sinh cả trang.
 * private: chỉ người soạn thấy. review: chờ người duyệt nội dung. open: ai cũng thấy.
 */
export const shareStatusSchema = z.enum(["private", "review", "open"]);
export type ShareStatus = z.infer<typeof shareStatusSchema>;
/** open của giáo viên là gửi duyệt; của người duyệt là mở luôn. */
export const shareActionSchema = z.enum(["open", "close"]);
export type ShareAction = z.infer<typeof shareActionSchema>;
export const shareInputSchema = z.object({ id, action: shareActionSchema });

export const shareResponseSchema = z.object({ data: z.object({ share: shareStatusSchema }) });

export const SUBJECT_COLORS = [
  "blue",
  "indigo",
  "cyan",
  "pink",
  "green",
  "amber",
  "red",
  "violet",
  "slate",
] as const;
export const SUBJECT_ICONS = [
  "code",
  "sigma",
  "atom",
  "flask",
  "leaf",
  "globe",
  "drum",
  "pen",
  "chat",
  "people",
  "tools",
  "book",
  "image",
] as const;
/** Chữ đứng đầu các đường dẫn đang dùng, môn không được trùng. */
export const RESERVED_SLUGS = [
  "bai-giao",
  "bai-nop",
  "bang-tin",
  "contest",
  "dang-ky",
  "dang-nhap",
  "dat-lai-mat-khau",
  "de-thi",
  "doi-mat-khau",
  "du-an",
  "giao-dien",
  "hanh-trinh",
  "ho-so",
  "hoc",
  "khoa-hoc",
  "lam-bai",
  "lop",
  "luyen-tap",
  "mon",
  "quan-tri",
  "quen-mat-khau",
  "scratch",
  "soan",
  "thanh-tich",
  "thi",
  "thi-thu",
  "thong-bao",
  "xac-nhan-email",
  "api",
  "assets",
];

const subjectLook = {
  name: text(40).min(1, "Nhập tên môn"),
  /** Đường dẫn khu riêng của môn. */
  slug: z
    .string()
    .trim()
    .min(2, "Đường dẫn cần ít nhất 2 ký tự")
    .max(40, "Đường dẫn dài tối đa 40 ký tự")
    .regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/, "Chỉ dùng chữ thường không dấu, số và dấu gạch ngang")
    .refine((slug) => !RESERVED_SLUGS.includes(slug), "Đường dẫn này trang đang dùng"),
  summary: text(120),
  color: z.enum(SUBJECT_COLORS),
  icon: z.enum(SUBJECT_ICONS),
  /** Một dòng quen thuộc của môn, in trên bìa mặc định: a² + b² = c². */
  mark: text(24),
  /** Bỏ trống: giữ ảnh cũ. null: về bìa mặc định. */
  coverId: z.uuid().nullable().optional(),
};
export type SubjectColor = (typeof SUBJECT_COLORS)[number];
export type SubjectIcon = (typeof SUBJECT_ICONS)[number];

/** Một môn và những gì đang mở cho học sinh trong môn đó. */
export const subjectInfoSchema = z.object({
  subject: subjectSchema,
  name: z.string(),
  slug: z.string(),
  summary: z.string(),
  color: z.enum(SUBJECT_COLORS),
  icon: z.enum(SUBJECT_ICONS),
  mark: z.string(),
  cover: imageLinkSchema,
  /** Môn đã ẩn: không còn trên trang chọn môn, nội dung cũ vẫn đọc được tên môn. */
  open: z.boolean(),
  courses: z.number().int(),
  /** Bài tập code, chỉ môn Tin học có. */
  problems: z.number().int(),
  practice: z.number().int(),
  documents: z.number().int(),
});
export type SubjectInfo = z.infer<typeof subjectInfoSchema>;
export const subjectsResponseSchema = z.object({ data: z.array(subjectInfoSchema) });

export const createSubjectInputSchema = z.object(subjectLook);
export const saveSubjectBodySchema = z.object({
  ...subjectLook,
  open: z.boolean(),
});
const subject = subjectSchema;
export const saveSubjectInputSchema = saveSubjectBodySchema.extend({ subject });
export const subjectInputSchema = z.object({ subject });
export const orderSubjectsInputSchema = z.object({ subjects: z.array(subject).min(1).max(100) });
export type SubjectBody = z.input<typeof createSubjectInputSchema>;
export type SaveSubjectBody = z.input<typeof saveSubjectBodySchema>;

export const ofSubjectQuerySchema = z.object({ subject: subjectSchema });

/** Một bộ trắc nghiệm đang mở cho học sinh tự luyện. */
export const practiceQuizSchema = z.object({
  id,
  title: z.string(),
  ...subjectShown,
  questionCount: z.number().int(),
  points: z.number(),
  durationMinutes: z.number().int().nullable(),
  /** Phần của người đang xem; null khi là khách hoặc chưa làm lần nào. */
  mine: z
    .object({
      /** Lượt đang làm dở. */
      openId: id.nullable(),
      /** Lượt đã nộp gần nhất, để xem lại. */
      lastId: id.nullable(),
      /** Phần trăm điểm cao nhất, từ 0 tới 100. */
      best: z.number().nullable(),
      count: z.number().int(),
    })
    .nullable(),
});
export type PracticeQuiz = z.infer<typeof practiceQuizSchema>;
export const practiceListResponseSchema = z.object({ data: z.array(practiceQuizSchema) });

const title = text(120).min(1, "Nhập tên tài liệu");
const description = text(500);
const fileId = z.uuid("Chọn một tệp");
export const createDocumentInputSchema = z.object({
  title,
  description: description.default(""),
  ...newSubjectFields,
  fileId,
});
export type CreateDocumentBody = z.input<typeof createDocumentInputSchema>;
export const saveDocumentBodySchema = z.object({ title, description, ...subjectFields, fileId });
export type SaveDocumentBody = z.input<typeof saveDocumentBodySchema>;
export const saveDocumentInputSchema = saveDocumentBodySchema.extend({ id });

export const documentSchema = z.object({
  id,
  title: z.string(),
  description: z.string(),
  ...subjectShown,
  file: fileRefSchema,
  updatedAt: z.string(),
});
export type LibraryDocument = z.infer<typeof documentSchema>;
export const documentListResponseSchema = z.object({ data: z.array(documentSchema) });

export const teacherDocumentSchema = documentSchema.extend({
  share: shareStatusSchema,
  /** Của người đang xem, hay của giáo viên khác gửi duyệt. */
  own: z.boolean(),
  author: z.string(),
});
export type TeacherDocument = z.infer<typeof teacherDocumentSchema>;
export const teacherDocumentsResponseSchema = z.object({ data: z.array(teacherDocumentSchema) });
