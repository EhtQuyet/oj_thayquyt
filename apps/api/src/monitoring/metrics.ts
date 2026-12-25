import { type Database, schema } from "@thayquyt/db";
import { and, count, eq, gte, isNull, lt, min, ne, sql } from "drizzle-orm";
import { MAX_MAIL_ATTEMPTS } from "../auth/account-mail.ts";
import type { JudgeGateway } from "../judge/gateway.ts";
import type { Traffic } from "./traffic.ts";

const { outboxEvents, submissions } = schema;
const HOUR_MS = 3_600_000;

type Sample = [labels: Record<string, string>, value: number];
type Metric = [name: string, type: "counter" | "gauge", help: string, samples: Sample[]];

const line = (name: string, labels: Record<string, string>, value: number) => {
  const inside = Object.entries(labels).map(([k, v]) => `${k}="${v}"`);
  return `${name}${inside.length > 0 ? `{${inside.join(",")}}` : ""} ${value}`;
};

async function readDatabase(db: Database, now: Date) {
  const waiting = and(
    isNull(outboxEvents.publishedAt),
    lt(outboxEvents.attempts, MAX_MAIL_ATTEMPTS),
  );
  const stuck = and(
    isNull(outboxEvents.publishedAt),
    gte(outboxEvents.attempts, MAX_MAIL_ATTEMPTS),
  );
  const [[unjudged], broken, [mail], mailFailed] = await Promise.all([
    db
      .select({ total: count(), oldest: min(submissions.queuedAt) })
      .from(submissions)
      .where(ne(submissions.status, "FINAL")),
    db.$count(
      submissions,
      and(
        eq(submissions.verdict, "SYSTEM_ERROR"),
        gte(submissions.judgedAt, new Date(now.getTime() - HOUR_MS)),
      ),
    ),
    db
      .select({ total: count(), oldest: min(outboxEvents.createdAt) })
      .from(outboxEvents)
      .where(waiting),
    db.$count(outboxEvents, stuck),
  ]);
  const age = (at: Date | null | undefined) =>
    at ? Math.max(0, (now.getTime() - at.getTime()) / 1000) : 0;
  return {
    unjudged: unjudged?.total ?? 0,
    unjudgedAge: age(unjudged?.oldest),
    broken,
    mail: mail?.total ?? 0,
    mailAge: age(mail?.oldest),
    mailFailed,
  };
}

/**
 * Số đo theo định dạng văn bản của Prometheus, thứ hầu hết hệ thống theo dõi đọc được.
 * Chỉ có số đếm. Phần nào không hỏi được thì vắng mặt, và `thayquyt_dependency_up` của nó bằng 0.
 */
export async function renderMetrics(deps: {
  db: Database;
  redis: { ping(): Promise<string> };
  judge: JudgeGateway;
  traffic: Traffic;
}): Promise<string> {
  const { db, redis, judge, traffic } = deps;
  const orNull = <T>(value: Promise<T>) => value.catch(() => null);
  const [alive, stored, pong, online, queues] = await Promise.all([
    orNull(db.execute(sql`select 1`)),
    orNull(readDatabase(db, new Date())),
    orNull(redis.ping()),
    orNull(judge.online()),
    orNull(judge.counts()),
  ]);
  const { statuses, buckets, count: total, sum, clientErrors } = traffic.read();

  const metrics: Metric[] = [
    [
      "thayquyt_dependency_up",
      "gauge",
      "Dich vu phu thuoc co tra loi khong",
      [
        [{ name: "database" }, alive ? 1 : 0],
        [{ name: "redis" }, pong ? 1 : 0],
      ],
    ],
    [
      "thayquyt_http_requests_total",
      "counter",
      "So yeu cau theo nhom ma trang thai",
      statuses.map(([status, value]) => [{ status }, value]),
    ],
    [
      "thayquyt_client_errors_total",
      "counter",
      "Loi giao dien do trinh duyet bao ve",
      [[{}, clientErrors]],
    ],
    [
      "thayquyt_process_resident_memory_bytes",
      "gauge",
      "Bo nho cua tien trinh API",
      [[{}, process.memoryUsage.rss()]],
    ],
  ];
  if (online !== null) {
    metrics.push(["thayquyt_judge_up", "gauge", "May cham co dang chay", [[{}, online ? 1 : 0]]]);
  }
  if (queues) {
    metrics.push([
      "thayquyt_queue_jobs",
      "gauge",
      "So viec trong hang doi",
      Object.entries(queues).flatMap(([queue, states]) =>
        Object.entries(states).map(([state, value]): Sample => [{ queue, state }, value]),
      ),
    ]);
  }
  if (stored) {
    const gauges: [string, string, number][] = [
      ["thayquyt_submissions_waiting", "Bai nop chua cham xong", stored.unjudged],
      [
        "thayquyt_submissions_oldest_seconds",
        "Bai cho lau nhat, tinh bang giay",
        stored.unjudgedAge,
      ],
      [
        "thayquyt_submissions_broken_last_hour",
        "Bai may cham bao hong trong mot gio",
        stored.broken,
      ],
      ["thayquyt_mail_waiting", "Thu dang cho gui", stored.mail],
      ["thayquyt_mail_oldest_seconds", "Thu cho lau nhat, tinh bang giay", stored.mailAge],
      ["thayquyt_mail_failed", "Thu da thu het so lan ma khong gui duoc", stored.mailFailed],
    ];
    for (const [name, help, value] of gauges) metrics.push([name, "gauge", help, [[{}, value]]]);
  }

  const lines = metrics.flatMap(([name, type, help, samples]) => [
    `# HELP ${name} ${help}`,
    `# TYPE ${name} ${type}`,
    ...samples.map(([labels, value]) => line(name, labels, value)),
  ]);
  const duration = "thayquyt_http_request_duration_seconds";
  lines.push(
    `# HELP ${duration} Thoi gian tra loi`,
    `# TYPE ${duration} histogram`,
    ...buckets.map(([limit, value]) => line(`${duration}_bucket`, { le: String(limit) }, value)),
    line(`${duration}_bucket`, { le: "+Inf" }, total),
    line(`${duration}_sum`, {}, sum),
    line(`${duration}_count`, {}, total),
  );
  return `${lines.join("\n")}\n`;
}
