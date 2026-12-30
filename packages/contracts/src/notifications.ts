import { z } from "zod";

export const NOTIFICATION_PAGE = 50;
export const notificationSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  body: z.string(),
  /** Đường dẫn trong trang web, luôn bắt đầu bằng một dấu gạch chéo. */
  link: z.string().regex(/^\/(?!\/)/),
  read: z.boolean(),
  createdAt: z.string(),
});
export type Notification = z.infer<typeof notificationSchema>;
export const notificationsResponseSchema = z.object({
  data: z.array(notificationSchema),
  meta: z.object({ unread: z.number().int() }),
});
export type NotificationsResponse = z.infer<typeof notificationsResponseSchema>;
