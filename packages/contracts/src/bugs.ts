import { z } from "zod";

/** Màu quả quýt đại diện của học sinh. Không có cam: quả màu cam là logo và bot của ThayQuyt. Tên `bug` có từ hồi hình đại diện là con bọ, giữ lại vì nằm trong API và cột dữ liệu. */
export const bugColorSchema = z.enum(["do", "vang", "la", "troi", "tim", "hong"]);
export type BugColor = z.infer<typeof bugColorSchema>;
