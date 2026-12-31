import {
  type Assignment,
  type AssignmentAction,
  type AssignmentContent,
  type AssignmentSummary,
  type GradeBody,
  isLibraryType,
  type ItemType,
  type LibraryEntry,
  type LibraryType,
  type StudentWork,
  studentWorkSchema,
  type Subject,
  type TeacherAssignment,
  teacherAssignmentSchema,
  urlAnswerSchema,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import type { FileStorage } from "@thayquyt/db/storage";
import { and, asc, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import type { AuthUser } from "../auth/sessions.ts";
import { containing } from "../courses/text.ts";
import { type Asset, ownFile, refOrNull } from "../files/store.ts";
import { closeExpired, isRevealed, readQuestions, startSheet } from "./attempts.ts";
import {
  activeMembers,
  assertOpenClass,
  audit,
  conflict,
  copyTitle,
  invalid,
  iso,
  managed,
  memberOf,
  notFound,
  notify,
  notifyClass,
  toDate,
  when,
} from "./shared.ts";
import { missingOf } from "../journey/studio.ts";
import { playable } from "../journey/runs.ts";
import { type Entries, loadEntries, sumWork, toWork } from "./work.ts";

const {
  assignmentAnswers,
  assignmentGrades,
  assignmentItems,
  assignments,
  attempts,
  classroomMembers,
  classrooms,
  journeyChapters,
  journeyLevels,
  mediaAssets,
  problems,
  problemVersions,
  quizzes,
  scratchActivities,
  scratchActivityVersions,
  scratchSubmissions,
  submissions,
  users,
} = schema;
type AssignmentRow = typeof assignments.$inferSelect;
type ItemRow = typeof assignmentItems.$inferSelect;

const TITLE_LENGTH = 80;
const firstLine = (prompt: string) => {
  const line = prompt.split("\n", 1)[0] ?? "";
  return line.length > TITLE_LENGTH ? `${line.slice(0, TITLE_LENGTH)}...` : line;
};

const chapterName = ({ title, grade }: { title: string; grade: number }) =>
  `Hành trình ${title} lớp ${grade}`;

/** Các mục kèm tên và đường dẫn của bài gốc, theo đúng thứ tự giáo viên xếp. */
export async function itemsOf(db: Database, assignmentIds: string[]) {
  if (assignmentIds.length === 0) return [];
  const rows = await db
    .select({
      item: assignmentItems,
      problem: { slug: problems.slug, title: problems.title },
      problemLive: { title: problemVersions.title },
      activity: { slug: scratchActivities.slug, title: scratchActivities.title },
      activityLive: { title: scratchActivityVersions.title },
      quiz: { title: quizzes.title, reveal: quizzes.reveal },
      chapter: {
        id: journeyChapters.id,
        title: journeyChapters.title,
        grade: journeyChapters.grade,
        subject: sql<Subject>`${journeyChapters.subject}`,
      },
    })
    .from(assignmentItems)
    .leftJoin(problems, eq(problems.id, assignmentItems.problemId))
    .leftJoin(problemVersions, eq(problemVersions.id, problems.publishedVersionId))
    .leftJoin(scratchActivities, eq(scratchActivities.id, assignmentItems.activityId))
    .leftJoin(
      scratchActivityVersions,
      eq(scratchActivityVersions.id, scratchActivities.publishedVersionId),
    )
    .leftJoin(quizzes, eq(quizzes.id, assignmentItems.quizId))
    .leftJoin(journeyChapters, eq(journeyChapters.id, assignmentItems.journeyId))
    .where(inArray(assignmentItems.assignmentId, assignmentIds))
    .orderBy(asc(assignmentItems.sortOrder), asc(assignmentItems.id));
  return rows.map(({ item, problem, problemLive, activity, activityLive, quiz, chapter }) => {
    const source = problem ?? activity;
    const live = problemLive ?? activityLive;
    return {
      ...item,
      type: item.itemType as ItemType,
      refId: refOf(item),
      title:
        live?.title ??
        source?.title ??
        quiz?.title ??
        (chapter ? chapterName(chapter) : firstLine(item.prompt)),
      journey: chapter && { id: chapter.id, subject: chapter.subject },
      /** Bài đã cất thì không còn trang để mở. */
      slug: source && live ? source.slug : null,
      reveal: quiz?.reveal ?? null,
    };
  });
}
type Item = Awaited<ReturnType<typeof itemsOf>>[number];

const hasOpened = ({ opensAt }: AssignmentRow, now: Date) => opensAt === null || opensAt <= now;
const accepts = (row: AssignmentRow, now: Date) =>
  hasOpened(row, now) && (row.dueAt === null || now <= row.dueAt || row.latePolicy === "accept");

const totalOf = (items: { points: number }[]) => items.reduce((sum, i) => sum + i.points, 0);

// ---- Học sinh ----

const studentWork = (row: AssignmentRow, item: Item, entries: Entries, userId: string) =>
  toWork(
    {
      points: item.points,
      dueAt: row.dueAt,
      scoringPolicy: row.scoringPolicy,
      hideAuto: item.reveal !== null && !isRevealed(item.reveal, row.dueAt),
    },
    entries.entries(item.id, userId),
    entries.grade(item.id, userId),
  );

const visibleRows = (db: Database) =>
  db
    .select({
      row: assignments,
      classroom: {
        id: classrooms.id,
        name: classrooms.name,
        subject: sql<Subject>`${classrooms.subject}`,
      },
    })
    .from(assignments)
    .innerJoin(classrooms, eq(classrooms.id, assignments.classroomId))
    .innerJoin(classroomMembers, eq(classroomMembers.classroomId, classrooms.id));

function toSummary(
  { row, classroom }: Awaited<ReturnType<typeof visibleRows>>[number],
  items: Item[],
  entries: Entries,
  userId: string,
): AssignmentSummary {
  const works = items.map((item) => studentWork(row, item, entries, userId));
  const { done, score } = sumWork(works);
  return {
    id: row.id,
    title: row.title,
    classroom,
    opensAt: iso(row.opensAt),
    dueAt: iso(row.dueAt),
    open: accepts(row, new Date()),
    itemCount: items.length,
    doneCount: done,
    score: works.every((w) => w.score !== null) ? score : null,
    points: totalOf(items),
  };
}

export async function listForStudent(
  db: Database,
  userId: string,
  classroomId?: string,
): Promise<AssignmentSummary[]> {
  const found = await visibleRows(db)
    .where(
      and(
        memberOf(userId),
        eq(assignments.status, "published"),
        classroomId ? eq(classrooms.id, classroomId) : undefined,
      ),
    )
    .orderBy(sql`${assignments.dueAt} asc nulls last`, desc(assignments.publishedAt))
    .limit(200);
  const items = await itemsOf(
    db,
    found.map((f) => f.row.id),
  );
  const ids = items.map((i) => i.id);
  await closeAttempts(db, ids, userId);
  const entries = await loadEntries(db, ids, userId);
  return found.map((f) =>
    toSummary(
      f,
      items.filter((i) => i.assignmentId === f.row.id),
      entries,
      userId,
    ),
  );
}

export async function closeAttempts(db: Database, itemIds: string[], userId?: string) {
  if (itemIds.length === 0) return;
  await closeExpired(
    db,
    and(
      inArray(attempts.assignmentItemId, itemIds),
      userId ? eq(attempts.userId, userId) : undefined,
    ),
  );
}

export async function loadForStudent(
  db: Database,
  storage: FileStorage | null,
  id: string,
  userId: string,
): Promise<Assignment> {
  const [found] = await visibleRows(db).where(
    and(memberOf(userId), eq(assignments.status, "published"), eq(assignments.id, id)),
  );
  if (!found) throw notFound();
  const { row } = found;
  const items = await itemsOf(db, [id]);
  const ids = items.map((i) => i.id);
  await closeAttempts(db, ids, userId);
  const entries = await loadEntries(db, ids, userId);
  const answerRows =
    ids.length === 0
      ? []
      : await db
          .select({ answer: assignmentAnswers, asset: mediaAssets })
          .from(assignmentAnswers)
          .leftJoin(mediaAssets, eq(mediaAssets.id, assignmentAnswers.assetId))
          .where(
            and(
              inArray(assignmentAnswers.assignmentItemId, ids),
              eq(assignmentAnswers.userId, userId),
            ),
          )
          .orderBy(desc(assignmentAnswers.submittedAt));
  return {
    ...toSummary(found, items, entries, userId),
    instructions: row.instructions,
    latePolicy: row.latePolicy as Assignment["latePolicy"],
    maxAttempts: row.maxAttempts,
    scoringPolicy: row.scoringPolicy as Assignment["scoringPolicy"],
    // Chưa tới giờ mở thì chỉ biết là sắp có bài.
    items: !hasOpened(row, new Date())
      ? []
      : await Promise.all(
          items.map(async (item) => {
            const { answer, asset = null } =
              answerRows.find((a) => a.answer.assignmentItemId === item.id) ?? {};
            const grade = entries.grade(item.id, userId);
            const last = entries.entries(item.id, userId).at(-1);
            return {
              id: item.id,
              type: item.type,
              title: item.title,
              prompt: item.prompt,
              points: item.points,
              slug: item.slug,
              journey: item.journey,
              work: studentWork(row, item, entries, userId),
              attemptId: item.type === "quiz" ? (last?.id ?? null) : null,
              answer: answer
                ? {
                    id: answer.id,
                    content: answer.content,
                    file: await refOrNull(storage, asset),
                    submittedAt: answer.submittedAt.toISOString(),
                  }
                : null,
              feedback: grade?.feedback || null,
              grader: grade?.grader ?? null,
            };
          }),
        ),
  };
}

/**
 * Kiểm tra học sinh còn được nộp cho mục này không, theo giờ máy chủ. Khoá dòng thành viên để hai
 * lần nộp cùng lúc không vượt số lần cho phép, và giữ bài giao đứng yên tới hết transaction.
 */
export async function openItem(tx: Database, itemId: string, userId: string) {
  const [found] = await tx
    .select({ item: assignmentItems, assignment: assignments })
    .from(assignmentItems)
    .innerJoin(assignments, eq(assignments.id, assignmentItems.assignmentId))
    .innerJoin(classrooms, eq(classrooms.id, assignments.classroomId))
    .innerJoin(classroomMembers, eq(classroomMembers.classroomId, classrooms.id))
    .where(
      and(eq(assignmentItems.id, itemId), eq(assignments.status, "published"), memberOf(userId)),
    )
    .for("update", { of: classroomMembers });
  const now = new Date();
  if (!found || !hasOpened(found.assignment, now)) throw notFound();
  // Đọc lại bài giao sau khi có khoá, để không nhận bài theo hạn mà giáo viên vừa đổi.
  const [assignment] = await tx
    .select()
    .from(assignments)
    .where(and(eq(assignments.id, found.assignment.id), eq(assignments.status, "published")))
    .for("share");
  if (!assignment) throw notFound();
  if (!accepts(assignment, now)) {
    throw conflict("ASSIGNMENT_CLOSED", "Đã qua hạn nộp nên bài này không nhận thêm");
  }
  return { item: found.item, assignment };
}

function assertAttemptsLeft({ maxAttempts }: AssignmentRow, used: number) {
  if (maxAttempts !== null && used >= maxAttempts) {
    throw conflict("NO_ATTEMPTS_LEFT", `Bài này chỉ được nộp ${maxAttempts} lần, em đã dùng hết`);
  }
}

/** Gọi trước khi ghi bài code của một mục. Bài hỏng vì máy chấm không tính vào số lần. */
export async function openProblemItem(
  tx: Database,
  itemId: string,
  userId: string,
  problemId: string,
) {
  const { item, assignment } = await openItem(tx, itemId, userId);
  if (item.problemId !== problemId) throw notFound();
  const used = await tx.$count(
    submissions,
    and(
      eq(submissions.assignmentItemId, itemId),
      eq(submissions.userId, userId),
      sql`${submissions.verdict} is distinct from 'SYSTEM_ERROR'`,
    ),
  );
  assertAttemptsLeft(assignment, used);
}

/** Gọi trước khi ghi dự án Scratch. Dự án thay chỗ bản đang chờ chấm thì không tốn thêm lượt. */
export async function openActivityItem(
  tx: Database,
  itemId: string,
  userId: string,
  activityId: string,
) {
  const { item, assignment } = await openItem(tx, itemId, userId);
  if (item.activityId !== activityId) throw notFound();
  const reviewed = await tx.$count(
    scratchSubmissions,
    and(
      eq(scratchSubmissions.assignmentItemId, itemId),
      eq(scratchSubmissions.userId, userId),
      eq(scratchSubmissions.status, "REVIEWED"),
    ),
  );
  assertAttemptsLeft(assignment, reviewed);
}

export function submitAnswer(
  db: Database,
  itemId: string,
  userId: string,
  answer: { content: string } | { fileId: string },
) {
  return db.transaction(async (tx) => {
    const { item, assignment } = await openItem(tx, itemId, userId);
    const { itemType } = item;
    if (itemType !== "text" && itemType !== "url" && itemType !== "file") throw notFound();
    if ((itemType === "file") !== "fileId" in answer) {
      throw invalid("content", itemType === "file" ? "Chọn tệp để nộp" : "Chưa có gì để nộp");
    }
    const file = "fileId" in answer ? await ownFile(tx, answer.fileId, userId, "answer") : null;
    const content = "content" in answer ? answer.content : (file?.originalName ?? "");
    if (item.itemType === "url" && !urlAnswerSchema.safeParse({ content }).success) {
      throw invalid("content", "Liên kết phải bắt đầu bằng https://");
    }
    const mine = and(
      eq(assignmentAnswers.assignmentItemId, itemId),
      eq(assignmentAnswers.userId, userId),
    );
    assertAttemptsLeft(assignment, await tx.$count(assignmentAnswers, mine));
    await tx.insert(assignmentAnswers).values({
      assignmentItemId: itemId,
      userId,
      content,
      assetId: file?.id,
      submittedAt: new Date(),
    });
    return assignment.id;
  });
}

/** Bắt đầu làm trắc nghiệm, hoặc mở lại lượt đang dở. */
export async function startQuiz(db: Database, itemId: string, userId: string): Promise<string> {
  await closeAttempts(db, [itemId], userId);
  return db.transaction(async (tx) => {
    const mine = and(eq(attempts.assignmentItemId, itemId), eq(attempts.userId, userId));
    const { item, assignment } = await openItem(tx, itemId, userId);
    if (!item.quizId) throw notFound();
    const [doing] = await tx
      .select({ id: attempts.id })
      .from(attempts)
      .where(and(mine, eq(attempts.status, "IN_PROGRESS")));
    if (doing) return doing.id;
    assertAttemptsLeft(assignment, await tx.$count(attempts, mine));
    const [quiz] = await tx.select().from(quizzes).where(eq(quizzes.id, item.quizId));
    if (!quiz) throw notFound();
    if (readQuestions(quiz.questionsJson).length === 0) {
      throw conflict("QUIZ_EMPTY", "Bộ câu hỏi này chưa có câu nào. Báo thầy cô giúp nhé.");
    }
    const startedAt = new Date();
    const limits = [
      ...(quiz.durationMinutes === null
        ? []
        : [startedAt.getTime() + quiz.durationMinutes * 60_000]),
      ...(assignment.latePolicy === "block" && assignment.dueAt
        ? [assignment.dueAt.getTime()]
        : []),
    ];
    const [created] = await tx
      .insert(attempts)
      .values({
        userId,
        assignmentItemId: itemId,
        ...startSheet(quiz),
        startedAt,
        deadlineAt: limits.length > 0 ? new Date(Math.min(...limits)) : null,
      })
      .returning({ id: attempts.id });
    if (!created) throw new Error("Không tạo được lượt làm bài");
    return created.id;
  });
}

// ---- Giáo viên ----

/** Khoá bài giao tới hết transaction, sau khi biết người gọi phụ trách lớp. */
async function lockAssignment(tx: Database, id: string, user: AuthUser) {
  const [found] = await tx
    .select({ row: assignments, classroom: classrooms })
    .from(assignments)
    .innerJoin(classrooms, eq(classrooms.id, assignments.classroomId))
    .where(and(eq(assignments.id, id), managed(user)))
    .for("update", { of: assignments });
  if (!found) throw notFound();
  return found;
}

export async function loadTeacherAssignment(
  db: Database,
  id: string,
  user: AuthUser,
): Promise<TeacherAssignment> {
  const [found] = await db
    .select({ row: assignments, classroom: { id: classrooms.id, name: classrooms.name } })
    .from(assignments)
    .innerJoin(classrooms, eq(classrooms.id, assignments.classroomId))
    .where(and(eq(assignments.id, id), managed(user)));
  if (!found) throw notFound();
  const { row, classroom } = found;
  const [items, members] = await Promise.all([itemsOf(db, [id]), activeMembers(db, classroom.id)]);
  const ids = items.map((i) => i.id);
  await closeAttempts(db, ids);
  const entries = await loadEntries(db, ids);
  return teacherAssignmentSchema.parse({
    ...row,
    opensAt: iso(row.opensAt),
    dueAt: iso(row.dueAt),
    classroom,
    itemCount: items.length,
    points: totalOf(items),
    items: items.map((i) => ({ ...i, used: entries.used(i.id) })),
    members,
    cells: items.flatMap((item) =>
      members.map((m) => ({
        itemId: item.id,
        userId: m.id,
        ...toWork(
          { points: item.points, dueAt: row.dueAt, scoringPolicy: row.scoringPolicy },
          entries.entries(item.id, m.id),
          entries.grade(item.id, m.id),
        ),
      })),
    ),
  });
}

/** Bảng theo dõi của lớp: tổng hợp từng bài giao cho từng học sinh. */
export async function classCells(
  db: Database,
  rows: AssignmentRow[],
  items: Item[],
  members: { id: string }[],
) {
  const ids = items.map((i) => i.id);
  await closeAttempts(db, ids);
  const entries = await loadEntries(db, ids);
  return rows.flatMap((row) => {
    const own = items.filter((i) => i.assignmentId === row.id);
    return members.map((m) => ({
      assignmentId: row.id,
      userId: m.id,
      ...sumWork(
        own.map((item) =>
          toWork(
            { points: item.points, dueAt: row.dueAt, scoringPolicy: row.scoringPolicy },
            entries.entries(item.id, m.id),
            entries.grade(item.id, m.id),
          ),
        ),
      ),
    }));
  });
}

export async function createAssignment(
  db: Database,
  classroomId: string,
  user: AuthUser,
  title: string,
) {
  const [classroom] = await db
    .select({ status: classrooms.status })
    .from(classrooms)
    .where(and(eq(classrooms.id, classroomId), managed(user)));
  if (!classroom) throw notFound();
  const [created] = await db
    .insert(assignments)
    .values({ classroomId, title, createdBy: user.id })
    .returning({ id: assignments.id });
  if (!created) throw new Error("Không tạo được bài giao");
  return created.id;
}

const REF_COLUMN = {
  problem: "problemId",
  scratch: "activityId",
  quiz: "quizId",
  journey: "journeyId",
} as const;

/** Bài lấy từ kho phải đang mở; bộ trắc nghiệm phải là của chính người giao. */
async function assertAssignable(tx: Database, type: LibraryType, refId: string, user: AuthUser) {
  const found = await libraryRows(tx, type, user, refId);
  return found.length > 0;
}

/** Chặng của mình hoặc chặng đang mở cho cả trang, và đã đủ câu để chơi. */
async function chapterRows(
  db: Database,
  user: AuthUser,
  id: string | undefined,
  q: string,
  limit: number,
): Promise<LibraryEntry[]> {
  const chapters = await db
    .select()
    .from(journeyChapters)
    .where(
      and(
        or(eq(journeyChapters.createdBy, user.id), eq(journeyChapters.share, "open")),
        id ? eq(journeyChapters.id, id) : undefined,
        q ? sql`strpos(lower(${journeyChapters.title}), lower(${q})) > 0` : undefined,
      ),
    )
    .orderBy(desc(journeyChapters.updatedAt))
    .limit(limit);
  if (chapters.length === 0) return [];
  const levels = await db
    .select({ level: journeyLevels, questionsJson: quizzes.questionsJson })
    .from(journeyLevels)
    .leftJoin(quizzes, eq(quizzes.id, journeyLevels.quizId))
    .where(
      inArray(
        journeyLevels.chapterId,
        chapters.map((c) => c.id),
      ),
    )
    .orderBy(asc(journeyLevels.position));
  const ready = (chapterId: string) =>
    missingOf(
      levels
        .filter(({ level }) => level.chapterId === chapterId)
        .map(({ level, questionsJson }) => ({
          ...level,
          quiz: questionsJson === null ? null : { count: playable(questionsJson).length },
        })),
    ).length === 0;
  return chapters.filter((c) => ready(c.id)).map((c) => ({ id: c.id, title: chapterName(c) }));
}

function libraryRows(
  db: Database,
  type: LibraryType,
  user: AuthUser,
  id?: string,
  q = "",
): Promise<LibraryEntry[]> {
  const LIMIT = 20;
  if (type === "journey") return chapterRows(db, user, id, q, LIMIT);
  if (type === "problem") {
    return db
      .select({ id: problems.id, title: problemVersions.title })
      .from(problems)
      .innerJoin(problemVersions, eq(problemVersions.id, problems.publishedVersionId))
      .where(
        id ? eq(problems.id, id) : q ? like(problemVersions.searchText, containing(q)) : undefined,
      )
      .orderBy(asc(problemVersions.title))
      .limit(LIMIT);
  }
  if (type === "scratch") {
    return db
      .select({ id: scratchActivities.id, title: scratchActivityVersions.title })
      .from(scratchActivities)
      .innerJoin(
        scratchActivityVersions,
        eq(scratchActivityVersions.id, scratchActivities.publishedVersionId),
      )
      .where(
        id
          ? eq(scratchActivities.id, id)
          : q
            ? like(scratchActivityVersions.searchText, containing(q))
            : undefined,
      )
      .orderBy(asc(scratchActivityVersions.title))
      .limit(LIMIT);
  }
  return db
    .select({ id: quizzes.id, title: quizzes.title })
    .from(quizzes)
    .where(
      and(
        eq(quizzes.createdBy, user.id),
        sql`jsonb_array_length(${quizzes.questionsJson}) > 0`,
        id ? eq(quizzes.id, id) : undefined,
        q ? sql`strpos(lower(${quizzes.title}), lower(${q})) > 0` : undefined,
      ),
    )
    .orderBy(desc(quizzes.updatedAt))
    .limit(LIMIT);
}
export const library = (db: Database, type: LibraryType, user: AuthUser, q: string) =>
  libraryRows(db, type, user, undefined, q);

/** Lưu cả bài giao. Mục đã có học sinh làm thì không bỏ và không đổi sang bài khác được. */
export function saveAssignment(
  db: Database,
  id: string,
  user: AuthUser,
  { items, ...content }: AssignmentContent,
) {
  return db.transaction(async (tx) => {
    const { row } = await lockAssignment(tx, id, user);
    if (row.status === "archived") throw conflict("ASSIGNMENT_LOCKED", "Bài đã cất, chưa sửa được");
    if (row.status === "published" && items.length === 0) {
      throw invalid("items", "Bài đang giao cần ít nhất một mục");
    }
    const existing = await tx
      .select()
      .from(assignmentItems)
      .where(eq(assignmentItems.assignmentId, id));
    const removed = existing.filter((e) => !items.some((i) => i.id === e.id));
    if (removed.length > 0) {
      const removedIds = removed.map((r) => r.id);
      const entries = await loadEntries(tx, removedIds);
      if (removedIds.some(entries.used)) {
        throw conflict("ITEM_IN_USE", "Có học sinh đã làm mục này nên không bỏ được nữa");
      }
      await tx.delete(assignmentItems).where(inArray(assignmentItems.id, removedIds));
    }
    for (const [sortOrder, item] of items.entries()) {
      const { prompt, points, type, refId } = item;
      if (item.id !== undefined) {
        const old = existing.find((e) => e.id === item.id);
        if (!old || old.itemType !== type || refOf(old) !== refId) {
          throw invalid(`items.${sortOrder}`, "Mục này đã đổi, tải lại trang để xem");
        }
        await tx
          .update(assignmentItems)
          .set({ prompt, points, sortOrder })
          .where(eq(assignmentItems.id, item.id));
        continue;
      }
      const source: Partial<Record<(typeof REF_COLUMN)[LibraryType], string>> = {};
      if (isLibraryType(type)) {
        if (!refId || !(await assertAssignable(tx, type, refId, user))) {
          throw invalid(`items.${sortOrder}.refId`, "Bài này không còn mở để giao");
        }
        source[REF_COLUMN[type]] = refId;
      }
      await tx
        .insert(assignmentItems)
        .values({ assignmentId: id, itemType: type, ...source, prompt, points, sortOrder });
    }
    await tx
      .update(assignments)
      .set({ ...content, opensAt: toDate(content.opensAt), dueAt: toDate(content.dueAt) })
      .where(eq(assignments.id, id));
  });
}
const refOf = (item: ItemRow) => item.problemId ?? item.activityId ?? item.quizId ?? item.journeyId;

/** Chép các mục và luật nộp thành bản nháp. Giờ mở, hạn nộp và bài làm không đi theo. */
export function copyAssignment(db: Database, id: string, classroomId: string, user: AuthUser) {
  return db.transaction(async (tx) => {
    const { row } = await lockAssignment(tx, id, user);
    await assertOpenClass(tx, classroomId, user);
    const { title, instructions, latePolicy, maxAttempts, scoringPolicy } = row;
    const [made] = await tx
      .insert(assignments)
      .values({
        classroomId,
        title: classroomId === row.classroomId ? copyTitle(title) : title,
        instructions,
        latePolicy,
        maxAttempts,
        scoringPolicy,
        createdBy: user.id,
      })
      .returning({ id: assignments.id });
    if (!made) throw new Error("Không chép được bài giao");
    const items = await tx
      .select()
      .from(assignmentItems)
      .where(eq(assignmentItems.assignmentId, id));
    for (const item of items) {
      const [type, refId] = [item.itemType as ItemType, refOf(item)];
      // Bài đã cất hoặc bộ trắc nghiệm của người khác thì không giao lại được.
      if (isLibraryType(type) && !(refId && (await assertAssignable(tx, type, refId, user)))) {
        continue;
      }
      await tx.insert(assignmentItems).values({ ...item, id: undefined, assignmentId: made.id });
    }
    return made.id;
  });
}

export function moveAssignment(db: Database, id: string, user: AuthUser, action: AssignmentAction) {
  return db.transaction(async (tx) => {
    const { row, classroom } = await lockAssignment(tx, id, user);
    const status = action === "publish" ? "published" : "archived";
    if (row.status === status) return;
    let publishedAt = row.publishedAt;
    if (action === "publish") {
      if (classroom.status !== "active") throw conflict("CLASS_ARCHIVED", "Lớp này đã cất");
      const itemCount = await tx.$count(assignmentItems, eq(assignmentItems.assignmentId, id));
      if (itemCount === 0) throw conflict("NOT_READY", "Thêm ít nhất một mục trước khi giao");
      if (!publishedAt) {
        const now = new Date();
        if (row.dueAt && row.dueAt <= now) {
          throw conflict("NOT_READY", "Hạn nộp đã qua. Đổi hạn rồi giao.");
        }
        publishedAt = now;
        const opens = row.opensAt && row.opensAt > now ? `Mở lúc ${when(row.opensAt)}.` : "";
        const due = row.dueAt ? `Hạn nộp ${when(row.dueAt)}.` : "Không có hạn nộp.";
        await notifyClass(tx, row.classroomId, {
          type: "assignment",
          title: `Bài mới: ${row.title}`,
          body: [`Lớp ${classroom.name}.`, opens, due].filter(Boolean).join(" "),
          link: `/bai-giao/${id}`,
        });
      }
    }
    await tx.update(assignments).set({ status, publishedAt }).where(eq(assignments.id, id));
    await audit(tx, user, `assignment.${action}`, id, {
      before: { status: row.status },
      after: { status },
    });
  });
}

async function loadManagedItem(db: Database, itemId: string, userId: string, user: AuthUser) {
  const [found] = await db
    .select({ assignment: assignments, student: users.displayName })
    .from(assignmentItems)
    .innerJoin(assignments, eq(assignments.id, assignmentItems.assignmentId))
    .innerJoin(classrooms, eq(classrooms.id, assignments.classroomId))
    .innerJoin(
      classroomMembers,
      and(
        eq(classroomMembers.classroomId, classrooms.id),
        eq(classroomMembers.userId, userId),
        eq(classroomMembers.status, "active"),
      ),
    )
    .innerJoin(users, eq(users.id, classroomMembers.userId))
    .where(and(eq(assignmentItems.id, itemId), managed(user)));
  if (!found) throw notFound();
  const items = await itemsOf(db, [found.assignment.id]);
  const item = items.find((i) => i.id === itemId);
  if (!item) throw notFound();
  return { ...found, item };
}

/** Mọi lần một học sinh nộp cho một mục, kèm nội dung để chấm. */
export async function loadStudentWork(
  db: Database,
  storage: FileStorage | null,
  itemId: string,
  userId: string,
  user: AuthUser,
): Promise<StudentWork> {
  const { assignment, student, item } = await loadManagedItem(db, itemId, userId, user);
  await closeAttempts(db, [itemId], userId);
  const loaded = await loadEntries(db, [itemId], userId);
  const list = loaded.entries(itemId, userId);
  const grade = loaded.grade(itemId, userId);
  const [code, projects, answers] = await Promise.all([
    db
      .select({
        id: submissions.id,
        content: submissions.sourceCode,
        verdict: submissions.verdict,
        languageCode: submissions.languageCode,
      })
      .from(submissions)
      .where(and(eq(submissions.assignmentItemId, itemId), eq(submissions.userId, userId))),
    db
      .select({
        id: scratchSubmissions.id,
        content: scratchSubmissions.projectUrl,
        asset: mediaAssets,
      })
      .from(scratchSubmissions)
      .leftJoin(mediaAssets, eq(mediaAssets.id, scratchSubmissions.assetId))
      .where(
        and(eq(scratchSubmissions.assignmentItemId, itemId), eq(scratchSubmissions.userId, userId)),
      ),
    db
      .select({
        id: assignmentAnswers.id,
        content: assignmentAnswers.content,
        asset: mediaAssets,
      })
      .from(assignmentAnswers)
      .leftJoin(mediaAssets, eq(mediaAssets.id, assignmentAnswers.assetId))
      .where(
        and(eq(assignmentAnswers.assignmentItemId, itemId), eq(assignmentAnswers.userId, userId)),
      ),
  ]);
  interface Detail {
    content: string | null;
    verdict?: unknown;
    languageCode?: unknown;
    asset?: Asset | null;
  }
  const details = new Map<string, Detail>([...code, ...projects, ...answers].map((d) => [d.id, d]));
  const { points, type, title, prompt } = item;
  const { dueAt, scoringPolicy } = assignment;
  return studentWorkSchema.parse({
    itemId,
    type,
    title,
    prompt,
    points,
    student: { id: userId, displayName: student },
    work: toWork({ points, dueAt, scoringPolicy }, list, grade),
    manualScore: grade?.score ?? null,
    feedback: grade?.feedback ?? "",
    entries: await Promise.all(
      list
        .filter((e) => e.pending !== "doing")
        .toReversed()
        .map(async ({ id, submittedAt, score, total }) => ({
          id,
          submittedAt: submittedAt.toISOString(),
          late: dueAt !== null && submittedAt > dueAt,
          score,
          total,
          verdict: details.get(id)?.verdict ?? null,
          languageCode: details.get(id)?.languageCode ?? null,
          content: details.get(id)?.content ?? null,
          file: await refOrNull(storage, details.get(id)?.asset ?? null),
        })),
    ),
  });
}

/** Cho điểm tay hoặc ghi lời phê. Mỗi lần đổi đều vào nhật ký và báo cho học sinh. */
export async function gradeWork(
  db: Database,
  itemId: string,
  userId: string,
  user: AuthUser,
  { score, feedback }: { score: number | null } & Pick<GradeBody, "feedback">,
) {
  const { assignment, item } = await loadManagedItem(db, itemId, userId, user);
  if (score !== null && score > item.points) {
    throw invalid("score", `Từ 0 tới ${item.points} điểm`);
  }
  if (score === null && !isLibraryType(item.type)) throw invalid("score", "Nhập số điểm");
  await db.transaction(async (tx) => {
    const key = and(
      eq(assignmentGrades.assignmentItemId, itemId),
      eq(assignmentGrades.userId, userId),
    );
    const [before] = await tx.select().from(assignmentGrades).where(key).for("update");
    const values = { score, feedback, gradedBy: user.id, gradedAt: new Date() };
    await tx
      .insert(assignmentGrades)
      .values({ assignmentItemId: itemId, userId, ...values })
      .onConflictDoUpdate({
        target: [assignmentGrades.assignmentItemId, assignmentGrades.userId],
        set: values,
      });
    await audit(tx, user, "assignment_grade.save", itemId, {
      before: before && { userId, score: before.score },
      after: { userId, score },
    });
    if (before?.score === score && before.feedback === feedback) return;
    await notify(tx, [userId], {
      type: "grade",
      title: `Có điểm hoặc lời phê: ${item.title}`,
      body: `Trong bài giao ${assignment.title}.`,
      link: `/bai-giao/${assignment.id}`,
    });
  });
}
