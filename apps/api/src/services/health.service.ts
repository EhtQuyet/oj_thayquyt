import { sql } from "drizzle-orm";
import { Errors, type ServiceSchema } from "moleculer";
import type { Dependencies } from "../app.ts";
import { toLogError } from "../errors.ts";

export function healthService({ db, redis }: Dependencies): ServiceSchema {
  return {
    name: "health",
    actions: {
      live: () => ({ data: { status: "ok" } }),
      async ready(ctx) {
        const [database, cache] = await Promise.allSettled([
          db.execute(sql`select 1`),
          redis.ping(),
        ]);
        for (const [name, check] of Object.entries({ database, cache })) {
          if (check.status === "rejected") {
            ctx.broker.logger.error(
              { error: toLogError(check.reason), dependency: name },
              "Phụ thuộc không sẵn sàng",
            );
          }
        }
        if (database.status === "rejected" || cache.status === "rejected") {
          throw new Errors.MoleculerError("Chưa sẵn sàng", 503);
        }
        return { data: { status: "ok" } };
      },
    },
  };
}
