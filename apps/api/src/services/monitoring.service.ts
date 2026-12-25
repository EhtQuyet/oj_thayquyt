import { createHash, timingSafeEqual } from "node:crypto";
import { clientErrorInputSchema } from "@thayquyt/contracts";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import { AppError } from "../errors.ts";
import { renderMetrics } from "../monitoring/metrics.ts";
import type { Traffic } from "../monitoring/traffic.ts";
import { enforceLimit } from "../rate-limit.ts";

/** Cả phòng máy chung một IP, nên để rộng hơn số một trình duyệt được gửi. */
const CLIENT_ERRORS_PER_MINUTE = 60;

const digest = (value: string) => createHash("sha256").update(value).digest();

/** Tin nhắn lỗi đôi khi trích dữ liệu đang xử lý: bỏ email và phần trong ngoặc kép. */
const scrub = (text: string) =>
  text.replace(/[^\s@"'<>]+@[^\s@"'<>]+/g, "[email]").replace(/"[^"]*"/g, '"…"');

export function monitoringService(deps: Dependencies, traffic: Traffic): ServiceSchema {
  const { config, limiter, onError } = deps;
  const defineAction = actionFactory(deps);
  return {
    name: "monitoring",
    actions: {
      /** Dành cho hệ thống theo dõi, không phải cho người: dùng token riêng thay cho phiên đăng nhập. */
      metrics: defineAction({
        access: "public",
        async handler({ client, meta }) {
          const expected = config.METRICS_TOKEN;
          const given = client.accessToken;
          if (!expected || !given || !timingSafeEqual(digest(given), digest(expected))) {
            throw new AppError(401, "UNAUTHENTICATED", "Cần token theo dõi");
          }
          meta.$responseType = "text/plain; version=0.0.4; charset=utf-8";
          return renderMetrics({ ...deps, traffic });
        },
      }),

      clientError: defineAction({
        access: "public",
        input: clientErrorInputSchema,
        async handler({ input, client }) {
          await enforceLimit(limiter, `client-error:${client.ip}`, CLIENT_ERRORS_PER_MINUTE, 60);
          traffic.clientError();
          const error = new Error(scrub(input.message));
          error.name = scrub(input.name);
          error.stack = scrub(input.stack);
          onError(`Giao diện hỏng ở ${input.path}`, error);
          return { data: { status: "received" } };
        },
      }),
    },
  };
}
