import { z } from "zod";
import { id, text } from "./fields.ts";

export const EXPORTS_PER_HOUR = 5;

/** Bản sao dữ liệu của một người. Là tệp để người đó đọc, nên chỉ kiểm tra phần đầu. */
export const personalDataResponseSchema = z.object({
  data: z.looseObject({ createdAt: z.string(), account: z.looseObject({ email: z.string() }) }),
});
export type PersonalData = z.infer<typeof personalDataResponseSchema>["data"];

export const eraseUserBodySchema = z.object({
  /** Gõ lại đúng email của tài khoản, để không xoá nhầm người. */
  email: z.string().trim().min(1, "Gõ lại email của tài khoản này").max(254),
  reason: text(200).min(5, "Ghi rõ lý do để người sau đọc nhật ký còn hiểu"),
});
export type EraseUserBody = z.input<typeof eraseUserBodySchema>;
export const eraseUserInputSchema = eraseUserBodySchema.extend({ id });
