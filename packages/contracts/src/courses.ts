import { z } from "zod";
import { newSubjectFields, subjectFields, subjectSchema, subjectShown } from "./subjects.ts";
import { fileRefSchema, imageLinkSchema } from "./files.ts";

export const languageSchema = z.enum(["scratch", "cpp", "python"]);
export type Language = z.infer<typeof languageSchema>;
export const difficultySchema = z.enum(["basic", "intermediate", "advanced"]);
export type Difficulty = z.infer<typeof difficultySchema>;
export const courseStatusSchema = z.enum(["draft", "review", "published", "archived"]);
export type CourseStatus = z.infer<typeof courseStatusSchema>;
export const lessonTypeSchema = z.enum(["theory", "practice"]);
export type LessonType = z.infer<typeof lessonTypeSchema>;

/** Lấy mã video từ liên kết YouTube hoặc chính mã đó. Không nhận trang khác. */
export function youtubeId(input: string): string | null {
  const ID = /^[\w-]{11}$/;
  if (ID.test(input)) return input;
  if (!URL.canParse(input)) return null;
  const { hostname, pathname, searchParams } = new URL(input);
  const host = hostname.replace(/^(www|m)\./, "");
  const [first = "", second = ""] = pathname.slice(1).split("/");
  let id: string | null = null;
  if (host === "youtu.be") id = first;
  if (host === "youtube.com") {
    id = ["embed", "shorts", "live"].includes(first) ? second : searchParams.get("v");
  }
  return id && ID.test(id) ? id : null;
}

/** Đọc mốc giờ của YouTube: 125, 125s, 1m5s, 1h2m3s. Không đọc được thì coi như từ đầu. */
function secondsOf(raw: string): number {
  if (/^\d{1,6}$/.test(raw)) return Number(raw);
  const [, h = 0, m = 0, s = 0] = /^(?:(\d{1,2})h)?(?:(\d{1,4})m)?(?:(\d{1,6})s)?$/.exec(raw) ?? [];
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
}

/** Mã video và giây bắt đầu, lấy từ liên kết người soạn dán vào. */
export function youtubeRef(input: string): { id: string; start: number } | null {
  const id = youtubeId(input);
  if (!id) return null;
  const query = URL.canParse(input) ? new URL(input).searchParams : null;
  return { id, start: secondsOf(query?.get("t") ?? query?.get("start") ?? "") };
}

/** Liên kết YouTube, lưu về một dạng ngắn duy nhất và giữ mốc giờ. */
export const youtubeLinkSchema = z
  .string()
  .trim()
  .max(500, "Dài tối đa 500 ký tự")
  .transform((value, ctx) => {
    const video = youtubeRef(value);
    if (video) return `https://youtu.be/${video.id}${video.start > 0 ? `?t=${video.start}` : ""}`;
    ctx.addIssue({ code: "custom", message: "Dán liên kết của một video YouTube" });
    return z.NEVER;
  });

const text = (max: number, empty: string) =>
  z.string().trim().min(1, empty).max(max, `Dài tối đa ${max} ký tự`);

/** Nội dung bài học là danh sách khối đã kiểm tra, không bao giờ là HTML. */
export const blockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("heading"), text: text(150, "Nhập tiêu đề") }),
  z.object({ type: z.literal("paragraph"), text: text(5000, "Nhập đoạn văn") }),
  z.object({
    type: z.literal("code"),
    // HTML và SQL chỉ để đọc, không chấm bằng máy.
    language: z.enum(["cpp", "python", "html", "sql"]),
    // Không trim: khoảng trắng đầu dòng là một phần của code.
    code: z
      .string()
      .max(10_000, "Dài tối đa 10000 ký tự")
      .refine((v) => v.trim() !== "", "Nhập đoạn code"),
  }),
  z.object({
    type: z.literal("video"),
    title: text(150, "Nhập tên video"),
    videoId: z
      .string()
      .trim()
      .transform((value, ctx) => {
        const id = youtubeId(value);
        if (id) return id;
        ctx.addIssue({ code: "custom", message: "Dán liên kết của một video YouTube" });
        return z.NEVER;
      }),
  }),
  z.object({
    type: z.literal("link"),
    title: text(150, "Nhập tên tài liệu"),
    url: z
      .string()
      .trim()
      .max(500, "Dài tối đa 500 ký tự")
      .pipe(z.url({ protocol: /^https$/, error: "Liên kết phải bắt đầu bằng https://" })),
  }),
  z.object({
    type: z.literal("image"),
    fileId: z.uuid("Chọn ảnh"),
    // Bắt buộc, để em nghe trình đọc màn hình vẫn theo được bài.
    alt: text(300, "Tả ảnh này cho em không nhìn thấy"),
  }),
  z.object({
    type: z.literal("file"),
    fileId: z.uuid("Chọn tệp"),
    title: text(150, "Nhập tên tài liệu"),
  }),
]);
export type Block = z.output<typeof blockSchema>;
export type BlockType = Block["type"];

export const lessonContentSchema = z.object({
  blocks: z.array(blockSchema).max(100, "Một bài có tối đa 100 khối"),
});
/** Tên và link tải của ảnh, tệp trong bài, theo mã tệp. Link ngắn hạn nên không lưu cùng nội dung. */
export const lessonFilesSchema = z.record(z.string(), fileRefSchema);
export type LessonFiles = z.infer<typeof lessonFilesSchema>;
export type LessonContent = z.output<typeof lessonContentSchema>;

// ---- Danh mục công khai ----

export const levelRef = z.object({ code: z.string(), name: z.string() });

export const courseListQuerySchema = z.object({
  subject: subjectSchema.optional(),
  grade: z.coerce.number().int().min(1).max(12).optional(),
  level: z.string().max(30).optional(),
  language: languageSchema.optional(),
  difficulty: difficultySchema.optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});
export type CourseListQuery = z.input<typeof courseListQuerySchema>;

export const courseSummarySchema = z.object({
  slug: z.string(),
  title: z.string(),
  summary: z.string(),
  ...subjectShown,
  educationLevel: levelRef,
  language: languageSchema.nullable(),
  difficulty: difficultySchema,
  lessonCount: z.number().int(),
  durationMinutes: z.number().int(),
  /** Ảnh bìa người soạn tải lên. Không có thì web vẽ bìa mặc định. */
  cover: imageLinkSchema,
});
export type CourseSummary = z.infer<typeof courseSummarySchema>;

export const courseListResponseSchema = z.object({
  data: z.array(courseSummarySchema),
  meta: z.object({ page: z.number(), pageSize: z.number(), total: z.number() }),
});

export const publicLesson = z.object({
  id: z.uuid(),
  title: z.string(),
  type: lessonTypeSchema,
  durationMinutes: z.number().int(),
});

export const courseDetailSchema = courseSummarySchema.extend({
  id: z.uuid(),
  description: z.string(),
  outcomes: z.array(z.string()),
  teacher: z.string(),
  modules: z.array(z.object({ id: z.uuid(), title: z.string(), lessons: z.array(publicLesson) })),
});
export type CourseDetail = z.infer<typeof courseDetailSchema>;
export const courseDetailResponseSchema = z.object({ data: courseDetailSchema });

/** Nội dung nằm trong một bản đã xuất bản. */
export const courseSnapshotSchema = z.object({
  description: z.string(),
  outcomes: z.array(z.string()),
  modules: z.array(
    z.object({
      id: z.uuid(),
      title: z.string(),
      lessons: z.array(publicLesson.extend({ content: lessonContentSchema })),
    }),
  ),
});
export type CourseSnapshot = z.output<typeof courseSnapshotSchema>;

// ---- Soạn khoá học ----

const id = z.uuid();
const title = text(120, "Nhập tên");

const courseBase = z.object({
  title,
  ...subjectFields,
  educationLevel: z.string().min(1, "Chọn cấp học").max(30),
  /** Chỉ khoá Tin học mới có ngôn ngữ. */
  language: languageSchema.nullable(),
  difficulty: difficultySchema,
});
export const createCourseInputSchema = courseBase.extend({
  ...newSubjectFields,
  /** Tệp vừa tải lên với mục đích `course_cover`; bỏ trống là dùng bìa mặc định. */
  coverId: z.uuid().nullable().default(null),
});
export type CreateCourseInput = z.input<typeof createCourseInputSchema>;

const courseFields = courseBase.extend({
  summary: z.string().trim().max(200, "Dài tối đa 200 ký tự"),
  description: z.string().trim().max(5000, "Dài tối đa 5000 ký tự"),
  outcomes: z
    .array(z.string().trim().min(1).max(200, "Mỗi dòng dài tối đa 200 ký tự"))
    .max(10, "Tối đa 10 dòng"),
  /** Tệp vừa tải lên với mục đích `course_cover`; null là dùng bìa mặc định. */
  coverId: z.uuid().nullable(),
});
/** Phần client gửi trong body; id lấy từ đường dẫn. */
export const updateCourseBodySchema = courseFields.partial();
export type UpdateCourseBody = z.input<typeof updateCourseBodySchema>;
export const updateCourseInputSchema = updateCourseBodySchema.extend({ id });

export const idInputSchema = z.object({ id });
export const titledInputSchema = z.object({ id, title });

export const outlineBodySchema = z.object({
  modules: z.array(z.object({ id, lessonIds: z.array(id).max(50) })).max(30),
});
export type OutlineBody = z.infer<typeof outlineBodySchema>;
export const outlineInputSchema = outlineBodySchema.extend({ id });

export const updateLessonBodySchema = z.object({
  title,
  type: lessonTypeSchema,
  durationMinutes: z.coerce
    .number<string | number>("Nhập số phút")
    .int("Nhập số nguyên")
    .min(1, "Từ 1 tới 300 phút")
    .max(300, "Từ 1 tới 300 phút"),
  content: lessonContentSchema,
});
export type UpdateLessonBody = z.input<typeof updateLessonBodySchema>;
export const updateLessonInputSchema = updateLessonBodySchema.extend({ id });

export const courseActionSchema = z.enum([
  "submit",
  "withdraw",
  "reject",
  "publish",
  "archive",
  "restore",
]);
export type CourseAction = z.infer<typeof courseActionSchema>;
export const transitionInputSchema = z
  .object({ id, action: courseActionSchema, note: z.string().trim().max(1000).optional() })
  .refine((v) => v.action !== "reject" || v.note, {
    path: ["note"],
    message: "Ghi rõ cần sửa gì",
  });

const teacherCourseBase = z.object({
  id,
  slug: z.string(),
  title: z.string(),
  status: courseStatusSchema,
  ...subjectShown,
  educationLevel: levelRef,
  language: languageSchema.nullable(),
  author: z.string(),
  /** Số của bản học sinh đang thấy; null khi chưa hiển thị. */
  liveVersion: z.number().int().nullable(),
  /** Số người đã vào học. */
  learnerCount: z.number().int(),
  updatedAt: z.string(),
  cover: imageLinkSchema,
});
export type TeacherCourseSummary = z.infer<typeof teacherCourseBase>;
export const teacherCoursesResponseSchema = z.object({ data: z.array(teacherCourseBase) });

export const teacherCourseSchema = teacherCourseBase.extend({
  summary: z.string(),
  description: z.string(),
  outcomes: z.array(z.string()),
  difficulty: difficultySchema,
  reviewNote: z.string().nullable(),
  /** Các việc người đang xem được làm ở trạng thái hiện tại. */
  actions: z.array(courseActionSchema),
  editable: z.boolean(),
  modules: z.array(
    z.object({
      id,
      title: z.string(),
      lessons: z.array(publicLesson.extend({ blockCount: z.number().int() })),
    }),
  ),
});
export type TeacherCourse = z.infer<typeof teacherCourseSchema>;
export const teacherCourseResponseSchema = z.object({ data: teacherCourseSchema });

export const teacherLessonSchema = publicLesson.extend({
  content: lessonContentSchema,
  files: lessonFilesSchema,
  course: z.object({ id, title: z.string(), subject: subjectSchema }),
  editable: z.boolean(),
});
export type TeacherLesson = z.output<typeof teacherLessonSchema>;
export const teacherLessonResponseSchema = z.object({ data: teacherLessonSchema });
