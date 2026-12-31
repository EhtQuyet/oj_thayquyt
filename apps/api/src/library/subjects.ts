import {
  CODING_SUBJECT,
  type createSubjectInputSchema,
  type saveSubjectBodySchema,
  type Subject,
  type SubjectColor,
  type SubjectIcon,
  type SubjectInfo,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import type { FileStorage } from "@thayquyt/db/storage";
import { and, asc, count, eq, isNotNull, ne, or, sql } from "drizzle-orm";
import type { z } from "zod";
import type { AuthUser } from "../auth/sessions.ts";
import { audit, conflict, invalid, notFound } from "../classes/shared.ts";
import { imageLink, ownFile } from "../files/store.ts";

const {
  classrooms,
  courses,
  courseVersions,
  documents,
  gameRounds,
  journeyChapters,
  questionReviews,
  mediaAssets,
  problems,
  quizzes,
  subjects,
} = schema;

/** Mọi môn theo thứ tự quản trị xếp, kèm số nội dung đang mở của từng môn. */
export async function listSubjects(
  db: Database,
  storage: FileStorage | null,
): Promise<SubjectInfo[]> {
  const [rows, ofCourses, ofQuizzes, ofDocuments, codeProblems] = await Promise.all([
    db
      .select({ row: subjects, coverKey: mediaAssets.objectKey })
      .from(subjects)
      .leftJoin(mediaAssets, eq(mediaAssets.id, subjects.coverId))
      .orderBy(asc(subjects.sortOrder), asc(subjects.name)),
    db
      .select({ subject: courseVersions.subject, total: count() })
      .from(courses)
      .innerJoin(courseVersions, eq(courseVersions.id, courses.publishedVersionId))
      .groupBy(courseVersions.subject),
    db
      .select({ subject: quizzes.subject, total: count() })
      .from(quizzes)
      .where(eq(quizzes.share, "open"))
      .groupBy(quizzes.subject),
    db
      .select({ subject: documents.subject, total: count() })
      .from(documents)
      .where(eq(documents.share, "open"))
      .groupBy(documents.subject),
    db.$count(problems, isNotNull(problems.publishedVersionId)),
  ]);
  const of = (list: { subject: string; total: number }[], code: string) =>
    list.find((r) => r.subject === code)?.total ?? 0;
  return Promise.all(
    rows.map(async ({ row, coverKey }) => ({
      subject: row.code,
      name: row.name,
      slug: row.slug,
      summary: row.description,
      color: row.color as SubjectColor,
      icon: row.icon as SubjectIcon,
      mark: row.mark,
      cover: await imageLink(storage, coverKey),
      open: row.open,
      courses: of(ofCourses, row.code),
      problems: row.code === CODING_SUBJECT ? codeProblems : 0,
      practice: of(ofQuizzes, row.code),
      documents: of(ofDocuments, row.code),
    })),
  );
}

export const subjectName = async (db: Database, code: Subject) => {
  const [row] = await db
    .select({ name: subjects.name })
    .from(subjects)
    .where(eq(subjects.code, code));
  if (!row) throw invalid("subject", "Môn này không còn nữa, chọn môn khác");
  return row.name;
};

/** Trùng tên hay đường dẫn thì báo ngay ở ô đó. */
async function assertFree(
  tx: Database,
  { name, slug }: { name: string; slug: string },
  except: string | null,
) {
  const [taken] = await tx
    .select({ slug: subjects.slug })
    .from(subjects)
    .where(
      and(
        or(eq(sql`lower(${subjects.name})`, name.toLowerCase()), eq(subjects.slug, slug)),
        except === null ? undefined : ne(subjects.code, except),
      ),
    );
  if (!taken) return;
  throw taken.slug === slug
    ? invalid("slug", "Đường dẫn này đã có môn khác dùng")
    : invalid("name", "Đã có môn tên này");
}

/** Sửa danh sách môn thì lần lượt từng người, để hai người thêm cùng lúc không trùng nhau. */
const oneAtATime = (tx: Database) =>
  tx.execute(sql`select pg_advisory_xact_lock(hashtext('subjects'))`);

export const createSubject = (
  db: Database,
  { summary, ...values }: z.output<typeof createSubjectInputSchema>,
  user: AuthUser,
) =>
  db.transaction(async (tx) => {
    await oneAtATime(tx);
    await assertFree(tx, values, null);
    if (values.coverId) await ownFile(tx, values.coverId, user.id, "course_cover");
    // Mã lấy theo đường dẫn lúc tạo. Môn cũ có thể đã đổi đường dẫn mà vẫn giữ mã này.
    const used = await tx.$count(subjects, eq(subjects.code, values.slug));
    const code = used === 0 ? values.slug : `${values.slug}-${Date.now().toString(36)}`;
    const [made] = await tx
      .insert(subjects)
      .values({
        ...values,
        code,
        description: summary,
        sortOrder: sql`(select coalesce(max(sort_order), 0) + 1 from subjects)`,
      })
      .returning({ id: subjects.id });
    await audit(tx, user, "subject.create", made?.id ?? "", {
      after: { subject: code, name: values.name },
    });
  });

export const saveSubject = (
  db: Database,
  code: Subject,
  { summary, coverId, ...values }: z.output<typeof saveSubjectBodySchema>,
  user: AuthUser,
) =>
  db.transaction(async (tx) => {
    await oneAtATime(tx);
    const [row] = await tx.select().from(subjects).where(eq(subjects.code, code));
    if (!row) throw notFound();
    if (code === CODING_SUBJECT && (values.slug !== row.slug || !values.open)) {
      throw conflict("SUBJECT_FIXED", "Môn có máy chấm phải luôn mở và giữ nguyên đường dẫn");
    }
    await assertFree(tx, values, code);
    if (coverId && coverId !== row.coverId) await ownFile(tx, coverId, user.id, "course_cover");
    await tx
      .update(subjects)
      .set({ ...values, description: summary, ...(coverId !== undefined && { coverId }) })
      .where(eq(subjects.code, code));
    await audit(tx, user, "subject.update", row.id, {
      before: { name: row.name, slug: row.slug, open: row.open },
      after: { subject: code, name: values.name, slug: values.slug, open: values.open },
    });
  });

export const orderSubjects = (db: Database, codes: Subject[]) =>
  db.transaction(async (tx) => {
    await oneAtATime(tx);
    for (const [i, code] of codes.entries()) {
      await tx
        .update(subjects)
        .set({ sortOrder: i + 1 })
        .where(eq(subjects.code, code));
    }
  });

/** Chỉ xoá được môn chưa có gì. Có rồi thì ẩn đi, để lớp và bài cũ vẫn còn môn. */
export const removeSubject = (db: Database, code: Subject, user: AuthUser) =>
  db.transaction(async (tx) => {
    await oneAtATime(tx);
    const [row] = await tx.select().from(subjects).where(eq(subjects.code, code));
    if (!row) throw notFound();
    const counts = await Promise.all([
      tx.$count(courses, eq(courses.subject, code)),
      tx.$count(courseVersions, eq(courseVersions.subject, code)),
      tx.$count(classrooms, eq(classrooms.subject, code)),
      tx.$count(quizzes, eq(quizzes.subject, code)),
      tx.$count(documents, eq(documents.subject, code)),
      tx.$count(questionReviews, eq(questionReviews.subject, code)),
      tx.$count(gameRounds, eq(gameRounds.subject, code)),
      tx.$count(journeyChapters, eq(journeyChapters.subject, code)),
    ]);
    if (code === CODING_SUBJECT || counts.some((n) => n > 0)) {
      throw conflict("SUBJECT_IN_USE", "Môn này đã có lớp hoặc bài, chỉ ẩn được chứ không xoá");
    }
    await tx.delete(subjects).where(eq(subjects.code, code));
    await audit(tx, user, "subject.delete", row.id, { before: { subject: code, name: row.name } });
  });
