import { z } from "zod";

const clipped = (max: number) =>
  z
    .string()
    .trim()
    .transform((v) => v.slice(0, max));

/** Lỗi JavaScript trình duyệt gửi về. Không kèm người dùng, bài làm hay phần sau dấu ? và # của địa chỉ. */
export const clientErrorInputSchema = z.object({
  name: clipped(80),
  message: clipped(300),
  stack: clipped(2000),
  path: clipped(200).pipe(z.string().regex(/^\/[^?#\s]*$/)),
});
export type ClientErrorInput = z.infer<typeof clientErrorInputSchema>;
