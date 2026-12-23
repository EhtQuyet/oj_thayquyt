import type { IncomingMessage, ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import type { Service, ServiceSchema, ServiceSettingSchema } from "moleculer";
import ApiGateway from "moleculer-web";
import type { Dependencies } from "../app.ts";
import { toApiError, toLogError } from "../errors.ts";

type GatewayRequest = IncomingMessage & { $ctx?: { requestID?: string | null } };

export function gatewayService({ config }: Dependencies): ServiceSchema {
  return {
    name: "gateway",
    mixins: [ApiGateway as unknown as ServiceSchema],
    settings: {
      ip: config.API_HOST,
      port: config.API_PORT,
      cors: {
        origin: config.WEB_ORIGIN,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
        credentials: true,
      },
      // Lỗi được ghi ở onError kèm requestId.
      log4XXResponses: false,
      routes: [
        {
          path: "/api/v1",
          // Chỉ những alias khai báo ở đây mới gọi được từ ngoài.
          mappingPolicy: "restrict",
          aliases: {
            "GET health/live": "health.live",
            "GET health/ready": "health.ready",
            "GET catalog/education-levels": "catalog.educationLevels",
          },
          bodyParsers: { json: { strict: true, limit: "256kb" } },
          onBeforeCall(_ctx: unknown, _route: unknown, _req: unknown, res: ServerResponse) {
            res.setHeader("X-Content-Type-Options", "nosniff");
            res.setHeader("Cache-Control", "no-store");
          },
        },
      ],
      onError(this: Service, req: GatewayRequest, res: ServerResponse, error: unknown) {
        const { status, body } = toApiError(error, req.$ctx?.requestID ?? randomUUID());
        if (status === 500) {
          const { requestId } = body.error;
          this.logger.error({ requestId, error: toLogError(error) }, "Lỗi không lường trước");
        }
        res.writeHead(status, {
          "Content-Type": "application/json; charset=utf-8",
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "no-store",
        });
        res.end(JSON.stringify(body));
      },
    } as ServiceSettingSchema,
  };
}
