import type { Database } from "@thayquyt/db";
import { ServiceBroker } from "moleculer";
import type { Config } from "./config.ts";
import { catalogService } from "./services/catalog.service.ts";
import { gatewayService } from "./services/gateway.service.ts";
import { healthService } from "./services/health.service.ts";

export interface Dependencies {
  config: Config;
  db: Database;
  redis: { ping(): Promise<string> };
}

/** Modular monolith: mọi service chạy trong một broker, không có transporter (ADR-006). */
export function createApp(deps: Dependencies): ServiceBroker {
  const broker = new ServiceBroker({
    nodeID: "api",
    logger:
      deps.config.NODE_ENV === "test"
        ? false
        : { type: "Pino", options: { pino: { options: { level: deps.config.LOG_LEVEL } } } },
    logLevel: deps.config.LOG_LEVEL,
    requestTimeout: 10_000,
    // main.ts tự xử lý tín hiệu để đóng cả database và Redis.
    skipProcessEventRegistration: true,
  });
  for (const service of [healthService, catalogService, gatewayService]) {
    broker.createService(service(deps));
  }
  return broker;
}
