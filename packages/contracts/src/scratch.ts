import { z } from "zod";
import { courseActionSchema, courseStatusSchema, difficultySchema } from "./courses.ts";
import { fileRefSchema } from "./files.ts";
import { TOTAL_POINTS } from "./problems.ts";

export const MAX_STEPS = 12;
export const MAX_RESOURCES = 5;
export const MAX_CRITERIA = 8;
export const SCRATCH_SUBMISSIONS_PER_MINUTE = 6;

const id = z.uuid();
// PostgreSQL không lưu được ký tự NUL.
const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Dài tối đa ${max} ký tự`)
    .regex(/^[^\0]*$/, "Có ký tự lạ không lưu được");
const title = text(120).min(1, "Nhập tên bài");

/** Lấy mã dự án từ liên kết trên scratch.mit.edu. Không nhận trang khác. */
export function scratchProjectId(input: string): string | null {
  const address = /^(www\.)?scratch\.mit\.edu\//i.test(input) ? `https://${input}` : input;
  if (!URL.canParse(address)) return null;
  const { protocol, hostname, port, pathname } = new URL(address);
  if (!/^https?:$/.test(protocol) || port !== "") return null;
  if (hostname.replace(/^www\./, "") !== "scratch.mit.edu") return null;
  return /^\/projects\/([1-9]\d{0,14})(\/|$)/.exec(pathname)?.[1] ?? null;
}

const pastedLink = z.string().trim().max(500, "Dài tối đa 500 ký tự");
/** Luôn lưu về một dạng, nên không giữ lại tham số lạ mà người dán vô tình mang theo. */
function normalizeLink(value: string, ctx: z.RefinementCtx) {
  const project = scratchProjectId(value);
  if (project) return `https://scratch.mit.edu/projects/${project}`;
  ctx.addIssue({
    code: "custom",
    message: "Link phải có dạng scratch.mit.edu/projects/ rồi tới một dãy số",
  });
  return z.NEVER;
}
const projectUrl = pastedLink.min(1, "Dán link dự án vào đây").transform(normalizeLink);

export const criterionSchema = z.object({
  text: text(200).min(1, "Ghi tiêu chí"),
  points: z.coerce
    .number<string | number>("Nhập số điểm")
    .int("Nhập số nguyên")
    .min(1, "Từ 1 tới 100 điểm")
    .max(TOTAL_POINTS, "Từ 1 tới 100 điểm"),
});
export type Criterion = z.output<typeof criterionSchema>;

/** Phần thân của hoạt động. Mọi thứ ở đây học sinh đều xem được, kể cả cách cho điểm. */
export const scratchContentSchema = z.object({
  goal: text(1000),
  steps: z.array(text(1000).min(1, "Ghi việc cần làm")).max(MAX_STEPS, `Tối đa ${MAX_STEPS} bước`),
  /** Dự án mẫu để học sinh mở ra làm tiếp. */
  starterUrl: pastedLink
    .transform((value, ctx) => (value === "" ? null : normalizeLink(value, ctx)))
    .nullable(),
  resources: z
    .array(
      z.object({
        title: text(150).min(1, "Nhập tên tài liệu"),
        url: z
          .string()
          .trim()
          .max(500, "Dài tối đa 500 ký tự")
          .pipe(z.url({ protocol: /^https$/, error: "Liên kết phải bắt đầu bằng https://" })),
      }),
    )
    .max(MAX_RESOURCES, `Tối đa ${MAX_RESOURCES} tài liệu`),
  criteria: z.array(criterionSchema).max(MAX_CRITERIA, `Tối đa ${MAX_CRITERIA} tiêu chí`),
});

export const createActivityInputSchema = z.object({ title, difficulty: difficultySchema });
export type CreateActivityInput = z.input<typeof createActivityInputSchema>;
/** Lưu cả bài một lần. Chưa đủ vẫn lưu được; đủ hay chưa thì xem activityGaps. */
export const saveActivityBodySchema = scratchContentSchema.extend({
  title,
  difficulty: difficultySchema,
});
export type SaveActivityBody = z.input<typeof saveActivityBodySchema>;
export type ActivityContent = z.output<typeof saveActivityBodySchema>;
export const saveActivityInputSchema = saveActivityBodySchema.extend({ id });

export interface ActivityGap {
  part: "goal" | "steps" | "criteria" | "points";
  message: string;
}

/** Những chỗ còn thiếu trước khi gửi duyệt. API quyết định theo hàm này, giao diện dùng để báo sớm. */
export function activityGaps({ goal, steps, criteria }: ActivityContent): ActivityGap[] {
  const gaps: ActivityGap[] = [];
  if (goal === "") gaps.push({ part: "goal", message: "Ghi dự án này làm ra cái gì." });
  if (steps.length === 0) gaps.push({ part: "steps", message: "Thêm bước đầu tiên." });
  if (criteria.length === 0) {
    gaps.push({ part: "criteria", message: "Thêm ít nhất một tiêu chí chấm." });
  }
  const total = criteria.reduce((sum, c) => sum + c.points, 0);
  if (total !== TOTAL_POINTS) {
    gaps.push({
      part: "points",
      message: `Tổng điểm đang là ${total}, cần đúng ${TOTAL_POINTS}.`,
    });
  }
  return gaps;
}

// ---- Học sinh ----

const page = z.coerce.number().int().min(1).max(1000).default(1);
const pageMeta = z.object({ page: z.number(), pageSize: z.number(), total: z.number() });

export const activityListQuerySchema = z.object({
  difficulty: difficultySchema.optional(),
  q: z.string().trim().max(100).optional(),
  page,
});
export const activitySummarySchema = z.object({
  slug: z.string(),
  title: z.string(),
  difficulty: difficultySchema,
  goal: z.string(),
});
export type ActivitySummary = z.infer<typeof activitySummarySchema>;
export const activityListResponseSchema = z.object({
  data: z.array(activitySummarySchema),
  meta: pageMeta,
});
export const activityDetailSchema = activitySummarySchema.extend({
  id,
  ...scratchContentSchema.shape,
});
export type ActivityDetail = z.output<typeof activityDetailSchema>;
export const activityDetailResponseSchema = z.object({ data: activityDetailSchema });

const projectNote = {
  note: text(1000),
  /** Nộp cho một mục của bài giao. */
  assignmentItemId: id.optional(),
};
/** Nộp link trên scratch.mit.edu, hoặc tệp .sb3 đã tải lên. Đúng một trong hai. */
export const submitProjectBodySchema = z.union([
  z.object({ projectUrl, ...projectNote }),
  z.object({ fileId: id, ...projectNote }),
]);
export const submitLinkBodySchema = submitProjectBodySchema.options[0];
export type SubmitProjectBody = z.input<typeof submitProjectBodySchema>;
export const submitProjectInputSchema = z.union([
  submitProjectBodySchema.options[0].extend({ activityId: id }),
  submitProjectBodySchema.options[1].extend({ activityId: id }),
]);

/** SUBMITTED: chờ giáo viên. REVIEWED: đã có điểm. */
export const projectStatusSchema = z.enum(["SUBMITTED", "REVIEWED"]);
export type ProjectStatus = z.infer<typeof projectStatusSchema>;

export const reviewSchema = z.object({
  /** Điểm theo đúng thứ tự tiêu chí. */
  points: z.array(z.number().int()),
  score: z.number().int(),
  feedback: z.string(),
  reviewer: z.string(),
  reviewedAt: z.string(),
});
export type Review = z.infer<typeof reviewSchema>;

export const projectSubmissionSchema = z.object({
  id,
  activity: z.object({ slug: z.string(), title: z.string() }),
  status: projectStatusSchema,
  /** Có link hoặc có tệp, không có cả hai. */
  projectUrl: z.string().nullable(),
  file: fileRefSchema.nullable(),
  note: z.string(),
  submittedAt: z.string(),
  /** Tiêu chí của đúng phiên bản bài lúc nộp. */
  criteria: z.array(criterionSchema),
  review: reviewSchema.nullable(),
});
export type ProjectSubmission = z.output<typeof projectSubmissionSchema>;
export const projectSubmissionResponseSchema = z.object({ data: projectSubmissionSchema });
export const projectListQuerySchema = z.object({
  /** Đường dẫn của hoạt động, để xem riêng các lần nộp một bài. */
  activity: z.string().max(100).optional(),
  /** Mục của bài giao. Không có thì chỉ lấy lần nộp tự do khi đang lọc theo hoạt động. */
  item: id.optional(),
  page,
});
export const projectListResponseSchema = z.object({
  data: z.array(projectSubmissionSchema),
  meta: pageMeta,
});

// ---- Giáo viên ----

const teacherActivityBase = z.object({
  id,
  slug: z.string(),
  title: z.string(),
  difficulty: difficultySchema,
  status: courseStatusSchema,
  author: z.string(),
  liveVersion: z.number().int().nullable(),
  /** Số dự án đang chờ chấm. */
  waitingCount: z.number().int(),
  updatedAt: z.string(),
});
export type TeacherActivitySummary = z.infer<typeof teacherActivityBase>;
export const teacherActivitiesResponseSchema = z.object({ data: z.array(teacherActivityBase) });
export const teacherActivitySchema = teacherActivityBase.extend({
  ...saveActivityBodySchema.shape,
  reviewNote: z.string().nullable(),
  actions: z.array(courseActionSchema),
  editable: z.boolean(),
});
export type TeacherActivity = z.output<typeof teacherActivitySchema>;
export const teacherActivityResponseSchema = z.object({ data: teacherActivitySchema });

export const gradingListQuerySchema = z.object({
  status: projectStatusSchema.default("SUBMITTED"),
  activity: id.optional(),
  page,
});
export const gradingSummarySchema = z.object({
  id,
  activity: z.object({ id, title: z.string() }),
  student: z.string(),
  status: projectStatusSchema,
  score: z.number().int().nullable(),
  submittedAt: z.string(),
});
export type GradingSummary = z.infer<typeof gradingSummarySchema>;
export const gradingListResponseSchema = z.object({
  data: z.array(gradingSummarySchema),
  meta: pageMeta,
});
export const gradingDetailSchema = projectSubmissionSchema.extend({
  activity: z.object({ id, title: z.string() }),
  student: z.string(),
  goal: z.string(),
  /** Bài chờ chấm kế tiếp theo thứ tự nộp; hết bài phía sau thì quay lại bài cũ nhất. */
  nextId: id.nullable(),
});
export type GradingDetail = z.output<typeof gradingDetailSchema>;
export const gradingDetailResponseSchema = z.object({ data: gradingDetailSchema });

export const reviewBodySchema = z.object({
  /** Lần nộp mà giáo viên đang xem. Học sinh vừa nộp lại thì không chấm nhầm bản cũ. */
  submittedAt: z.iso.datetime(),
  points: z
    .array(
      z.coerce
        .number<string | number>("Nhập số điểm")
        .int("Nhập số nguyên")
        .min(0, "Từ 0 điểm trở lên"),
    )
    .min(1)
    .max(MAX_CRITERIA),
  feedback: text(2000),
});
export type ReviewBody = z.input<typeof reviewBodySchema>;
export const reviewInputSchema = reviewBodySchema.extend({ id });
