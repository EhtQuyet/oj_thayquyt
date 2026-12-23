import {
  idInputSchema,
  type Notification,
  NOTIFICATION_PAGE,
  notificationSchema,
} from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { and, desc, eq, isNull, type SQL } from "drizzle-orm";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";

const { notifications } = schema;

/** Thông báo trong trang. Mỗi người chỉ đọc được của mình. */
export function notificationService(deps: Dependencies): ServiceSchema {
  const { db } = deps;
  const defineAction = actionFactory(deps);

  async function list(userId: string): Promise<{ data: Notification[]; meta: { unread: number } }> {
    const mine = eq(notifications.userId, userId);
    const [rows, unread] = await Promise.all([
      db
        .select()
        .from(notifications)
        .where(mine)
        .orderBy(desc(notifications.createdAt), desc(notifications.id))
        .limit(NOTIFICATION_PAGE),
      db.$count(notifications, and(mine, isNull(notifications.readAt))),
    ]);
    const data = rows.map((r) =>
      notificationSchema.parse({
        ...r,
        read: r.readAt !== null,
        createdAt: r.createdAt.toISOString(),
      }),
    );
    return { data, meta: { unread } };
  }

  async function markRead(userId: string, which?: SQL) {
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt), which));
    return list(userId);
  }

  return {
    name: "notification",
    actions: {
      list: defineAction({ access: "user", handler: ({ user }) => list(user.id) }),
      readAll: defineAction({ access: "user", handler: ({ user }) => markRead(user.id) }),
      read: defineAction({
        access: "user",
        input: idInputSchema,
        handler: ({ input, user }) => markRead(user.id, eq(notifications.id, input.id)),
      }),
    },
  };
}
