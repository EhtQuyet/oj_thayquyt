import {
  type ActivityContent,
  activityDetailSchema,
  activityGaps,
  type CourseStatus,
  saveActivityBodySchema,
  scratchContentSchema,
  type TeacherActivity,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, desc, eq, sql } from "drizzle-orm";
import type { AuthUser } from "../auth/sessions.ts";
import { plain } from "../courses/text.ts";
import { allowedActions, isEditable, isPublisher } from "../courses/workflow.ts";
import { AppError } from "../errors.ts";

const { scratchActivities, scratchActivityVersions, scratchSubmissions, users } = schema;
type Activity = typeof scratchActivities.$inferSelect;

/** Giống nhau cho bài không tồn tại và bài của người khác, để không dò được. */
export const notFound = () => new AppError(404, "NOT_FOUND", "Không tìm thấy nội dung này");

function assertVisible(activity: Activity | undefined, user: AuthUser): Activity {
  if (!activity || (activity.createdBy !== user.id && !isPublisher(user))) throw notFound();
  return activity;
}

/** Khoá dòng tới hết transaction: sửa và xuất bản không bao giờ chạy chồng lên nhau. */
export async function lockActivity(tx: Database, id: string, user: AuthUser): Promise<Activity> {
  const [activity] = await tx
    .select()
    .from(scratchActivities)
    .where(eq(scratchActivities.id, id))
    .for("update");
  return assertVisible(activity, user);
}

const toColumns = ({ title, difficulty, ...contentJson }: ActivityContent) => ({
  title,
  difficulty,
  contentJson,
});
const toContent = ({ title, difficulty, contentJson }: Activity): ActivityContent =>
  saveActivityBodySchema.parse({ title, difficulty, ...(contentJson as object) });

export const newActivity = (base: Pick<ActivityContent, "title" | "difficulty">) =>
  toColumns({ ...base, goal: "", steps: [], starterUrl: null, resources: [], criteria: [] });

/** Lưu cả bài. Bài đã xuất bản trở về bản nháp; học sinh vẫn thấy bản cũ. */
export function saveActivity(db: Database, id: string, user: AuthUser, content: ActivityContent) {
  return db.transaction(async (tx) => {
    const activity = await lockActivity(tx, id, user);
    if (!isEditable(activity.status as CourseStatus)) {
      throw new AppError(409, "ACTIVITY_LOCKED", "Bài đang chờ duyệt hoặc đã cất, chưa sửa được");
    }
    await tx
      .update(scratchActivities)
      .set({ ...toColumns(content), status: "draft" })
      .where(eq(scratchActivities.id, id));
  });
}

export function assertReady(activity: Activity): ActivityContent {
  const content = toContent(activity);
  const gaps = activityGaps(content);
  if (gaps.length > 0) {
    const details = gaps.map((g) => ({ path: g.part, message: g.message }));
    throw new AppError(422, "ACTIVITY_NOT_READY", "Bài Scratch còn thiếu nội dung", details);
  }
  return content;
}

/** Chụp bản đang soạn thành một phiên bản bất biến. */
export async function createVersion(
  tx: Database,
  id: string,
  content: ActivityContent,
  publishedBy: string,
): Promise<{ id: string; version: number }> {
  const count = await tx.$count(
    scratchActivityVersions,
    eq(scratchActivityVersions.activityId, id),
  );
  const [version] = await tx
    .insert(scratchActivityVersions)
    .values({
      ...toColumns(content),
      activityId: id,
      version: count + 1,
      searchText: plain(content.title),
      publishedBy,
    })
    .returning({ id: scratchActivityVersions.id, version: scratchActivityVersions.version });
  if (!version) throw new Error("Không tạo được phiên bản bài Scratch");
  return version;
}

const teacherRows = (db: Database) =>
  db
    .select({
      activity: scratchActivities,
      author: users.displayName,
      liveVersion: scratchActivityVersions.version,
      waitingCount: db.$count(
        scratchSubmissions,
        and(
          eq(scratchSubmissions.activityId, scratchActivities.id),
          eq(scratchSubmissions.status, "SUBMITTED"),
        ),
      ),
    })
    .from(scratchActivities)
    .innerJoin(users, eq(users.id, scratchActivities.createdBy))
    .leftJoin(
      scratchActivityVersions,
      eq(scratchActivityVersions.id, scratchActivities.publishedVersionId),
    );

type TeacherRow = Awaited<ReturnType<typeof teacherRows>>[number];
const toSummary = ({ activity, author, liveVersion, waitingCount }: TeacherRow) => ({
  id: activity.id,
  slug: activity.slug,
  title: activity.title,
  status: activity.status as CourseStatus,
  author,
  liveVersion,
  waitingCount,
  updatedAt: activity.updatedAt.toISOString(),
});

export async function listTeacherActivities(db: Database, user: AuthUser) {
  const rows = await teacherRows(db)
    .where(isPublisher(user) ? undefined : eq(scratchActivities.createdBy, user.id))
    // Bài chờ duyệt lên đầu vì có người đang đợi.
    .orderBy(desc(sql`${scratchActivities.status} = 'review'`), desc(scratchActivities.updatedAt));
  return rows.map((row) => ({ ...toSummary(row), difficulty: row.activity.difficulty }));
}

export async function loadActivity(
  db: Database,
  id: string,
  user: AuthUser,
): Promise<TeacherActivity> {
  const [row] = await teacherRows(db).where(eq(scratchActivities.id, id));
  const activity = assertVisible(row?.activity, user);
  const summary = toSummary(row as TeacherRow);
  return {
    ...summary,
    ...toContent(activity),
    reviewNote: activity.reviewNote,
    actions: allowedActions(summary.status, {
      publisher: isPublisher(user),
      owner: activity.createdBy === user.id,
    }),
    editable: isEditable(summary.status),
  };
}

const live = eq(scratchActivityVersions.id, scratchActivities.publishedVersionId);

/** Học sinh chỉ đọc từ bản đã xuất bản, không bao giờ từ bản đang soạn. */
export const publicActivities = (db: Database) =>
  db
    .select({
      slug: scratchActivities.slug,
      title: scratchActivityVersions.title,
      difficulty: scratchActivityVersions.difficulty,
      goal: sql<string>`${scratchActivityVersions.contentJson} ->> 'goal'`,
    })
    .from(scratchActivities)
    .innerJoin(scratchActivityVersions, live);

export async function publicActivity(db: Database, slug: string) {
  const [row] = await db
    .select({
      id: scratchActivities.id,
      slug: scratchActivities.slug,
      title: scratchActivityVersions.title,
      difficulty: scratchActivityVersions.difficulty,
      content: scratchActivityVersions.contentJson,
    })
    .from(scratchActivities)
    .innerJoin(scratchActivityVersions, live)
    .where(eq(scratchActivities.slug, slug));
  if (!row) throw notFound();
  const { content, ...rest } = row;
  return activityDetailSchema.parse({ ...rest, ...scratchContentSchema.parse(content) });
}
