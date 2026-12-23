import { sql } from "drizzle-orm";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import { AppError } from "../errors.ts";

export function healthService(deps: Dependencies): ServiceSchema {
  const { db, redis, onError } = deps;
  const defineAction = actionFactory(deps);
  return {
    name: "health",
    actions: {
      live: defineAction({
        access: "public",
        handler: async () => ({ data: { status: "ok" } }),
      }),
      ready: defineAction({
        access: "public",
        async handler() {
          const [database, cache] = await Promise.allSettled([
            db.execute(sql`select 1`),
            redis.ping(),
          ]);
          for (const [name, check] of Object.entries({ database, cache })) {
            if (check.status === "rejected") {
              onError(`Phụ thuộc không sẵn sàng: ${name}`, check.reason);
            }
          }
          if (database.status === "rejected" || cache.status === "rejected") {
            throw new AppError(503, "SERVICE_UNAVAILABLE", "Hệ thống tạm thời chưa sẵn sàng");
          }
          return { data: { status: "ok" } };
        },
      }),
    },
  };
}
