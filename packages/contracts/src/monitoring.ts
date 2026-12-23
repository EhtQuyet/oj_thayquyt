import { z } from "zod";
import { submissionSummarySchema } from "./submissions.ts";

const count = z.number().int();
/** `delayed` là việc vừa hỏng và đang đợi tới lượt thử lại. */
const queueCountsSchema = z.object({ waiting: count, active: count, delayed: count });
export type QueueCounts = z.infer<typeof queueCountsSchema>;

/** Bài nộp nhìn từ phía vận hành: không có mã nguồn, không có tên người nộp. */
export const monitoredSubmissionSchema = submissionSummarySchema
  .pick({ id: true, problem: true, languageCode: true, status: true, submittedAt: true })
  /** Lần vào hàng chờ gần nhất. Chấm lại một bài cũ thì tính chờ từ đây, không từ lúc nộp. */
  .extend({ queuedAt: z.string() });
export type MonitoredSubmission = z.infer<typeof monitoredSubmissionSchema>;

/** Chỉ có số đếm và trạng thái. Không bao giờ đưa địa chỉ hay token của máy chấm vào đây. */
export const judgeMonitorSchema = z.object({
  checkedAt: z.string(),
  online: z.boolean(),
  /** null khi không hỏi được Redis. */
  queues: z.object({ submissions: queueCountsSchema, runs: queueCountsSchema }).nullable(),
  submissions: z.object({
    queued: count,
    running: count,
    oldestAt: z.string().nullable(),
  }),
  lastHour: z.object({
    judged: count,
    /** Từ lúc nộp tới lúc có kết quả, lấy trung vị. */
    typicalSeconds: z.number().nullable(),
  }),
  /** Bài chưa chấm xong, chờ lâu nhất đứng trước. */
  pending: z.array(monitoredSubmissionSchema),
  /** Bài máy chấm báo hỏng, mới nhất đứng trước. */
  broken: z.array(monitoredSubmissionSchema),
  brokenTotal: count,
});
export type JudgeMonitor = z.infer<typeof judgeMonitorSchema>;
export const judgeMonitorResponseSchema = z.object({ data: judgeMonitorSchema });
