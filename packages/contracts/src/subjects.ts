import { z } from "zod";

/**
 * Mã môn, khớp với bảng `subjects`. Danh sách môn do quản trị đặt nên ở đây chỉ kiểm tra dạng chữ;
 * môn không có thật bị khoá ngoại của database chặn lại.
 */
export const subjectSchema = z.string("Chọn môn").regex(/^[a-z][a-z0-9-]{1,59}$/, "Chọn môn");
export type Subject = z.infer<typeof subjectSchema>;
/** Môn duy nhất có máy chấm code, Scratch, đề thi và contest. Luôn mở, đường dẫn không đổi. */
export const CODING_SUBJECT: Subject = "informatics";
export const DEFAULT_SUBJECT: Subject = CODING_SUBJECT;

/** Lớp mấy. null: dùng chung cho cả cấp, hoặc không theo lớp nào. */
export const gradeSchema = z.coerce
  .number<string | number>("Chọn lớp")
  .int("Chọn lớp")
  .min(1, "Từ lớp 1 tới lớp 12")
  .max(12, "Từ lớp 1 tới lớp 12")
  .nullable();

const GRADES: Record<string, readonly number[]> = {
  "tieu-hoc": [1, 2, 3, 4, 5],
  thcs: [6, 7, 8, 9],
  thpt: [10, 11, 12],
};
/** Các lớp thuộc một cấp học, theo mã cấp. */
export const gradesOf = (level: string): readonly number[] => GRADES[level] ?? [];
export const gradeFits = (level: string, grade: number | null) =>
  grade === null || gradesOf(level).includes(grade);

/** Môn và lớp của một bộ câu hỏi hay một lớp học. */
export const subjectFields = { subject: subjectSchema, grade: gradeSchema };
/** Chỉ dùng khi tạo mới. Đặt mặc định vào chỗ sửa thì lưu một ô sẽ đổi luôn môn. */
export const newSubjectFields = {
  subject: subjectSchema.default(DEFAULT_SUBJECT),
  grade: gradeSchema.default(null),
};
/** Môn và lớp trong phản hồi. */
export const subjectShown = { subject: subjectSchema, grade: z.number().int().nullable() };
