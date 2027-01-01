import { z } from "zod";

/** Số việc đang chờ trong khu quản lý. Mục người dùng không phụ trách thì bằng 0. */
export const deskSchema = z.object({
  /** Dự án Scratch chờ chấm. */
  grading: z.number().int(),
  /** Nội dung chờ duyệt, chỉ tính cho người được duyệt. */
  courses: z.number().int(),
  problems: z.number().int(),
  scratch: z.number().int(),
  quizzes: z.number().int(),
  documents: z.number().int(),
  journeys: z.number().int().default(0),
  /** Bình luận bị báo cáo, chưa ai xem. */
  reports: z.number().int().default(0),
});
export type Desk = z.infer<typeof deskSchema>;
export const deskResponseSchema = z.object({ data: deskSchema });
