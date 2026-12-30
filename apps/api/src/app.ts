import type { Database } from "@thayquyt/db";
import type { FileStorage } from "@thayquyt/db/storage";
import { ServiceBroker } from "moleculer";
import type { AssistantClient } from "./assistant/openrouter.ts";
import type { GoogleClient } from "./auth/google.ts";
import type { Config } from "./config.ts";
import type { JudgeGateway } from "./judge/gateway.ts";
import type { RateLimiter } from "./rate-limit.ts";
import { achievementService } from "./services/achievement.service.ts";
import { adminService } from "./services/admin.service.ts";
import { libraryService } from "./services/library.service.ts";
import { assessmentService } from "./services/assessment.service.ts";
import { assignmentService } from "./services/assignment.service.ts";
import { assistantService } from "./services/assistant.service.ts";
import { authService } from "./services/auth.service.ts";
import { catalogService } from "./services/catalog.service.ts";
import { classroomService } from "./services/classroom.service.ts";
import { communityService } from "./services/community.service.ts";
import { contestService } from "./services/contest.service.ts";
import { filesService } from "./services/files.service.ts";
import { gatewayService } from "./services/gateway.service.ts";
import { healthService } from "./services/health.service.ts";
import { judgeService } from "./services/judge.service.ts";
import { learningService } from "./services/learning.service.ts";
import { meService } from "./services/me.service.ts";
import { createTraffic } from "./monitoring/traffic.ts";
import { monitoringService } from "./services/monitoring.service.ts";
import { notificationService } from "./services/notification.service.ts";
import { paperService } from "./services/paper.service.ts";
import { problemsService } from "./services/problems.service.ts";
import { scratchService } from "./services/scratch.service.ts";
import { teachingService } from "./services/teaching.service.ts";

export interface Dependencies {
  config: Config;
  db: Database;
  redis: { ping(): Promise<string> };
  limiter: RateLimiter;
  judge: JudgeGateway;
  /** null khi chưa cấu hình kho tệp: mọi thứ khác vẫn chạy. */
  storage: FileStorage | null;
  /** Nơi bot hỏi đáp gọi tới. */
  assistant: AssistantClient;
  /** null khi chưa cấu hình đăng nhập Google. */
  google: GoogleClient | null;
  /** Ghi lỗi đã lọc dữ liệu cá nhân. */
  onError(message: string, error: unknown): void;
}

/** Modular monolith: mọi service chạy trong một broker, không có transporter (ADR-006). */
export function createApp(deps: Dependencies): ServiceBroker {
  const traffic = createTraffic();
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
  for (const service of [
    healthService,
    catalogService,
    authService,
    meService,
    teachingService,
    learningService,
    problemsService,
    judgeService,
    scratchService,
    classroomService,
    assignmentService,
    assessmentService,
    libraryService,
    contestService,
    paperService,
    communityService,
    notificationService,
    achievementService,
    adminService,
    filesService,
    assistantService,
  ]) {
    broker.createService(service(deps));
  }
  broker.createService(monitoringService(deps, traffic));
  broker.createService(gatewayService(deps, traffic));
  return broker;
}
