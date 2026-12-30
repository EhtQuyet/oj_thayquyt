import {
  difficultySchema,
  type GradingDetail,
  type ProjectSubmission,
  projectSubmissionSchema,
  type reviewInputSchema,
  SCRATCH_PASS,
  scratchContentSchema,
  type submitProjectBodySchema,
  TOTAL_POINTS,
  XP,
} from "@thayquyt/contracts";
import { awardXp, type Database, schema } from "@thayquyt/db";
import type { FileStorage } from "@thayquyt/db/storage";
import { and, asc, desc, eq, isNull, ne, or, type SQL, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { z } from "zod";
import type { AuthUser } from "../auth/sessions.ts";
import { openActivityItem } from "../classes/assignments.ts";
import { managed, notify } from "../classes/shared.ts";
import { isPublisher } from "../courses/workflow.ts";
import { AppError } from "../errors.ts";
import { ownFile, refOrNull } from "../files/store.ts";
import { notFound } from "./store.ts";

const {
  assignmentItems,
  assignments,
  auditLogs,
  classrooms,
  mediaAssets,
  scratchActivities,
  scratchActivityVersions,
  scratchSubmissions,
  users,
} = schema;
const reviewers = alias(users, "reviewers");

/**
 * Dự án nộp tự do do người ra đề chấm, người duyệt chấm được hết. Dự án nộp cho bài giao thì chỉ
 * giáo viên của lớp đó chấm.
 */
export function gradable(user: AuthUser): SQL | undefined {
  const own = managed(user);
  if (!own) return undefined;
  const inClass = sql`exists (select 1 from ${assignmentItems}
    join ${assignments} on ${assignments.id} = ${assignmentItems.assignmentId}
    join ${classrooms} on ${classrooms.id} = ${assignments.classroomId}
    where ${assignmentItems.id} = ${scratchSubmissions.assignmentItemId} and ${own})`;
  const free = isNull(scratchSubmissions.assignmentItemId);
  return or(
    isPublisher(user) ? free : and(free, eq(scratchActivities.createdBy, user.id)),
    inClass,
  );
}

const rows = (db: Database) =>
  db
    .select({
      submission: scratchSubmissions,
      activity: { id: scratchActivities.id, slug: scratchActivities.slug },
      title: scratchActivityVersions.title,
      content: scratchActivityVersions.contentJson,
      student: users.displayName,
      reviewer: reviewers.displayName,
      asset: mediaAssets,
    })
    .from(scratchSubmissions)
    .innerJoin(scratchActivities, eq(scratchActivities.id, scratchSubmissions.activityId))
    .innerJoin(
      scratchActivityVersions,
      eq(scratchActivityVersions.id, scratchSubmissions.activityVersionId),
    )
    .innerJoin(users, eq(users.id, scratchSubmissions.userId))
    .leftJoin(reviewers, eq(reviewers.id, scratchSubmissions.reviewerId))
    .leftJoin(mediaAssets, eq(mediaAssets.id, scratchSubmissions.assetId));

type Storage = FileStorage | null;
type Row = Awaited<ReturnType<typeof rows>>[number];

async function toStudentView(
  storage: Storage,
  { submission, activity, title, content, reviewer, asset }: Row,
): Promise<ProjectSubmission> {
  const { id, status, projectUrl, note, points, score, feedback, reviewedAt } = submission;
  return projectSubmissionSchema.parse({
    id,
    activity: { slug: activity.slug, title },
    status,
    projectUrl,
    file: await refOrNull(storage, asset),
    note,
    submittedAt: submission.submittedAt.toISOString(),
    criteria: scratchContentSchema.parse(content).criteria,
    review: reviewedAt && {
      points,
      score,
      feedback,
      reviewer,
      reviewedAt: reviewedAt.toISOString(),
    },
  });
}

export async function listProjects(
  db: Database,
  storage: Storage,
  where: SQL,
  limit: number,
  offset: number,
) {
  const found = await rows(db)
    .where(where)
    .orderBy(desc(scratchSubmissions.submittedAt), desc(scratchSubmissions.id))
    .limit(limit)
    .offset(offset);
  return Promise.all(found.map((row) => toStudentView(storage, row)));
}

/** Nộp dự án. Khi lần trước chưa được chấm thì lần này thay chỗ nó, nên bấm hai lần vẫn là một bài. */
export const submitProject = (
  db: Database,
  storage: Storage,
  activityId: string,
  userId: string,
  body: z.output<typeof submitProjectBodySchema>,
) => db.transaction((tx) => saveProject(tx, storage, activityId, userId, body));

async function saveProject(
  db: Database,
  storage: Storage,
  activityId: string,
  userId: string,
  project: z.output<typeof submitProjectBodySchema>,
): Promise<ProjectSubmission> {
  const { note, assignmentItemId } = project;
  if (assignmentItemId) await openActivityItem(db, assignmentItemId, userId, activityId);
  const [activity] = await db
    .select({ versionId: scratchActivities.publishedVersionId })
    .from(scratchActivities)
    .where(eq(scratchActivities.id, activityId));
  if (!activity?.versionId) throw notFound();
  const values = {
    activityVersionId: activity.versionId,
    note,
    projectUrl: "projectUrl" in project ? project.projectUrl : null,
    assetId: "fileId" in project ? (await ownFile(db, project.fileId, userId, "scratch")).id : null,
  };
  // Giờ do API ghi để khớp tới mili giây với giờ mà giáo viên gửi lại lúc chấm.
  const submittedAt = new Date();
  const [saved] = await db
    .insert(scratchSubmissions)
    .values({ ...values, submittedAt, activityId, userId, assignmentItemId })
    .onConflictDoUpdate({
      ...(assignmentItemId
        ? {
            target: [scratchSubmissions.assignmentItemId, scratchSubmissions.userId],
            targetWhere: sql`status = 'SUBMITTED' and assignment_item_id is not null`,
          }
        : {
            target: [scratchSubmissions.activityId, scratchSubmissions.userId],
            targetWhere: sql`status = 'SUBMITTED' and assignment_item_id is null`,
          }),
      set: { ...values, submittedAt },
    })
    .returning({ id: scratchSubmissions.id });
  if (!saved) throw new Error("Không ghi được dự án");
  const [row] = await rows(db).where(eq(scratchSubmissions.id, saved.id));
  return toStudentView(storage, row as Row);
}

export async function listGrading(
  db: Database,
  where: SQL | undefined,
  waiting: boolean,
  limit: number,
  offset: number,
) {
  const found = await rows(db)
    .where(where)
    // Chờ chấm: ai nộp trước đứng trước. Đã chấm: bài vừa chấm đứng trước.
    .orderBy(
      waiting ? asc(scratchSubmissions.submittedAt) : desc(scratchSubmissions.reviewedAt),
      asc(scratchSubmissions.id),
    )
    .limit(limit)
    .offset(offset);
  return found.map(({ submission, activity, title, student }) => ({
    id: submission.id,
    activity: { id: activity.id, title },
    student,
    status: submission.status,
    score: submission.score,
    submittedAt: submission.submittedAt.toISOString(),
  }));
}

export async function loadGrading(
  db: Database,
  storage: Storage,
  id: string,
  user: AuthUser,
): Promise<GradingDetail> {
  const [row] = await rows(db).where(and(eq(scratchSubmissions.id, id), gradable(user)));
  if (!row) throw notFound();
  const { submittedAt } = row.submission;
  const [next] = await db
    .select({ id: scratchSubmissions.id })
    .from(scratchSubmissions)
    .innerJoin(scratchActivities, eq(scratchActivities.id, scratchSubmissions.activityId))
    .where(
      and(
        gradable(user),
        eq(scratchSubmissions.status, "SUBMITTED"),
        ne(scratchSubmissions.id, id),
      ),
    )
    .orderBy(
      desc(
        sql`(${scratchSubmissions.submittedAt}, ${scratchSubmissions.id}) > (${submittedAt.toISOString()}::timestamptz, ${id}::uuid)`,
      ),
      asc(scratchSubmissions.submittedAt),
      asc(scratchSubmissions.id),
    )
    .limit(1);
  return {
    ...(await toStudentView(storage, row)),
    activity: { id: row.activity.id, title: row.title },
    student: row.student,
    goal: scratchContentSchema.parse(row.content).goal,
    nextId: next?.id ?? null,
  };
}

/** Chấm, hoặc sửa điểm đã chấm. Mỗi lần đều ghi vào nhật ký. */
export function reviewProject(
  db: Database,
  user: AuthUser,
  { id, submittedAt, points, feedback }: z.output<typeof reviewInputSchema>,
) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        submission: scratchSubmissions,
        title: scratchActivityVersions.title,
        difficulty: scratchActivityVersions.difficulty,
        content: scratchActivityVersions.contentJson,
        assignmentId: assignmentItems.assignmentId,
      })
      .from(scratchSubmissions)
      .innerJoin(scratchActivities, eq(scratchActivities.id, scratchSubmissions.activityId))
      .innerJoin(
        scratchActivityVersions,
        eq(scratchActivityVersions.id, scratchSubmissions.activityVersionId),
      )
      .leftJoin(assignmentItems, eq(assignmentItems.id, scratchSubmissions.assignmentItemId))
      .where(and(eq(scratchSubmissions.id, id), gradable(user)))
      .for("update", { of: scratchSubmissions });
    if (!row) throw notFound();
    const { submission } = row;
    if (submission.submittedAt.getTime() !== Date.parse(submittedAt)) {
      throw new AppError(
        409,
        "SUBMISSION_CHANGED",
        "Học sinh vừa nộp lại bản mới. Tải lại trang để chấm bản đó.",
      );
    }
    const { criteria } = scratchContentSchema.parse(row.content);
    const details: { path: string; message: string }[] = criteria.flatMap((c, i) => {
      const given = points[i];
      const ok = given !== undefined && given <= c.points;
      return ok ? [] : [{ path: `points.${i}`, message: `Từ 0 tới ${c.points} điểm` }];
    });
    if (points.length > criteria.length) {
      details.push({ path: "points", message: "Số điểm không khớp số tiêu chí" });
    }
    if (details.length > 0) {
      throw new AppError(422, "VALIDATION_ERROR", "Dữ liệu không hợp lệ", details);
    }
    const score = points.reduce((sum, p) => sum + p, 0);
    await tx
      .update(scratchSubmissions)
      .set({
        status: "REVIEWED",
        points,
        score,
        feedback,
        reviewerId: user.id,
        reviewedAt: new Date(),
      })
      .where(eq(scratchSubmissions.id, id));
    await tx.insert(auditLogs).values({
      actorUserId: user.id,
      action: "scratch_submission.review",
      resourceType: "scratch_submission",
      resourceId: id,
      beforeJson: { status: submission.status, score: submission.score },
      afterJson: { status: "REVIEWED", score },
    });
    // Chấm lại thấp hơn thì không thu XP về: lỗi nằm ở lần chấm trước, không phải ở học sinh.
    if (score >= SCRATCH_PASS) {
      const difficulty = difficultySchema.parse(row.difficulty);
      await awardXp(tx, {
        userId: submission.userId,
        source: "scratch",
        sourceId: submission.activityId,
        points: XP.scratch[difficulty],
        reason: row.title,
        difficulty,
      });
    }
    await notify(tx, [submission.userId], {
      type: "grade",
      title: `Dự án đã có điểm: ${row.title}`,
      body: `Em được ${score} trên ${TOTAL_POINTS} điểm.`,
      link: row.assignmentId ? `/bai-giao/${row.assignmentId}` : "/tin-hoc/du-an",
    });
  });
}
