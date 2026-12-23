import { z } from "zod";

/** Màu con bọ đại diện của học sinh. Không có cam: cam trong giao diện chỉ dành cho nút chính. */
export const bugColorSchema = z.enum(["do", "vang", "la", "troi", "tim", "hong"]);
export type BugColor = z.infer<typeof bugColorSchema>;
