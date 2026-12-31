import {
  type CreateJourneyBody,
  JOURNEY_QUESTIONS,
  type JourneyContent,
  type JourneyReport,
  type JourneySummary,
  MIN_LEVELS,
  type ShareAction,
  type Subject,
  type TeacherJourney,
  teacherJourneySchema,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import type { AuthUser } from "../auth/sessions.ts";
import { readQuestions } from "../classes/attempts.ts";
import { activeMembers, audit, conflict, invalid, managed, notFound } from "../classes/shared.ts";
import { isPublisher } from "../courses/workflow.ts";
import { nextShare, shareAfterEdit } from "../library/share.ts";
import { editableBy, playable, stateSchema } from "./runs.ts";

const {
  assignmentItems,
  assignments,
  classrooms,
  journeyChapters,
  journeyLevels,
  journeyRuns,
  quizzes,
  users,
} = schema;

const summaries = (db: Database, user: AuthUser) =>
  db
    .select({
      id: journeyChapters.id,
      subject: sql<Subject>`${journeyChapters.subject}`,
      grade: journeyChapters.grade,
      title: journeyChapters.title,
      share: sql<JourneySummary["share"]>`${journeyChapters.share}`,
      own: sql<boolean>`${journeyChapters.createdBy} = ${user.id}`,
      author: users.displayName,
      levelCount: sql<number>`(select count(*)::int from ${journeyLevels} l where l.chapter_id = ${journeyChapters.id})`,
      usedCount: sql<number>`(select count(*)::int from ${assignmentItems} i where i.journey_id = ${journeyChapters.id})`,
      summary: journeyChapters.summary,
      freeOrder: journeyChapters.freeOrder,
    })
    .from(journeyChapters)
    .innerJoin(users, eq(users.id, journeyChapters.createdBy));

export const listChapters = (db: Database, user: AuthUser): Promise<JourneySummary[]> =>
  summaries(db, user)
    .where(editableBy(user))
    .orderBy(
      desc(sql`${journeyChapters.share} = 'review' and ${journeyChapters.createdBy} <> ${user.id}`),
      desc(journeyChapters.updatedAt),
    );

export async function loadChapter(
  db: Database,
  id: string,
  user: AuthUser,
): Promise<TeacherJourney> {
  const [chapter] = await summaries(db, user).where(
    and(eq(journeyChapters.id, id), editableBy(user)),
  );
  if (!chapter) throw notFound();
  const rows = await db
    .select({ level: journeyLevels, quiz: quizzes })
    .from(journeyLevels)
    .leftJoin(quizzes, eq(quizzes.id, journeyLevels.quizId))
    .where(eq(journeyLevels.chapterId, id))
    .orderBy(asc(journeyLevels.position));
  const played = await playedBy(
    db,
    rows.map((r) => r.level.id),
    user.id,
  );
  const levels = rows.map(({ level, quiz }) => ({
    ...level,
    quiz: quiz && {
      id: quiz.id,
      title: quiz.title,
      count: playable(quiz.questionsJson).length,
      mine: quiz.createdBy === user.id,
    },
    used: played.has(level.id),
  }));
  return teacherJourneySchema.parse({ ...chapter, levels, missing: missingOf(levels) });
}

/** Ải đã có người khác ngoài người soạn chơi. Lượt chơi thử của chính mình thì không tính. */
async function playedBy(db: Database, levelIds: string[], authorId: string) {
  if (levelIds.length === 0) return new Set<string>();
  const rows = await db
    .selectDistinct({ id: journeyRuns.levelId })
    .from(journeyRuns)
    .where(and(inArray(journeyRuns.levelId, levelIds), ne(journeyRuns.userId, authorId)));
  return new Set(rows.map((r) => r.id));
}

/** Còn thiếu gì thì chưa giao và chưa mở được, để em không vào phải ải trống. */
export function missingOf(
  levels: { kind: string; title: string; quiz: { count: number } | null }[],
): string[] {
  const missing: string[] = [];
  if (levels.length < MIN_LEVELS) missing.push(`Cần ít nhất ${MIN_LEVELS} ải, kể cả Thần Hộ Môn`);
  if (levels.at(-1)?.kind !== "boss") missing.push("Cuối chặng cần một Thần Hộ Môn");
  for (const { title, quiz } of levels) {
    if (quiz && quiz.count < JOURNEY_QUESTIONS)
      missing.push(`${title}: mới có ${quiz.count} trên ${JOURNEY_QUESTIONS} câu`);
  }
  return missing;
}

export async function createChapter(
  db: Database,
  { title, subject, grade }: CreateJourneyBody,
  user: AuthUser,
): Promise<string> {
  const [made] = await db
    .insert(journeyChapters)
    .values({ title, subject, grade: Number(grade), createdBy: user.id })
    .returning({ id: journeyChapters.id });
  if (!made) throw new Error("Không tạo được chặng");
  return made.id;
}

async function lockChapter(tx: Database, id: string, user: AuthUser) {
  const [row] = await tx
    .select()
    .from(journeyChapters)
    .where(and(eq(journeyChapters.id, id), editableBy(user)))
    .for("update");
  if (!row) throw notFound();
  return row;
}

/** Bỏ ải khi chưa có học sinh nào chơi; lượt chơi thử của người soạn đi theo. */
async function dropLevels(tx: Database, ids: string[], user: AuthUser) {
  if (ids.length === 0) return;
  if ((await playedBy(tx, ids, user.id)).size > 0)
    throw conflict("LEVEL_IN_USE", "Đã có người chơi ải này nên không bỏ được nữa");
  await tx.delete(journeyRuns).where(inArray(journeyRuns.levelId, ids));
  await tx.delete(journeyLevels).where(inArray(journeyLevels.id, ids));
}

export const saveChapter = (
  db: Database,
  id: string,
  { levels, ...content }: JourneyContent,
  user: AuthUser,
) =>
  db.transaction(async (tx) => {
    const chapter = await lockChapter(tx, id, user);
    const old = await tx.select().from(journeyLevels).where(eq(journeyLevels.chapterId, id));
    const kept = levels.flatMap((l) => l.id ?? []);
    if (new Set(kept).size < kept.length || kept.some((k) => !old.some((o) => o.id === k)))
      throw invalid("levels", "Các ải đã đổi, tải lại trang để xem");
    await dropLevels(
      tx,
      old.filter((o) => !kept.includes(o.id)).map((o) => o.id),
      user,
    );
    // Dời các ải cũ ra chỗ trống trước, để đổi thứ tự không đụng nhau.
    await tx
      .update(journeyLevels)
      .set({ position: sql`-${journeyLevels.position}` })
      .where(eq(journeyLevels.chapterId, id));
    for (const [i, { id: levelId, quizId, ...level }] of levels.entries()) {
      const before = old.find((o) => o.id === levelId);
      if (quizId && quizId !== before?.quizId) await assertOwnQuiz(tx, quizId, i, user);
      const values = {
        ...level,
        position: i + 1,
        quizId:
          quizId ??
          (level.kind === "boss" ? null : await emptyQuiz(tx, chapter, content, level.title, user)),
      };
      if (levelId) await tx.update(journeyLevels).set(values).where(eq(journeyLevels.id, levelId));
      else await tx.insert(journeyLevels).values({ ...values, chapterId: id });
    }
    const { missing } = await loadChapter(tx, id, user);
    const used = await tx.$count(assignmentItems, eq(assignmentItems.journeyId, id));
    if (missing[0] && (chapter.share !== "private" || used > 0))
      throw conflict("NOT_READY", `Chặng đang dùng nên chưa lưu được. ${missing[0]}.`);
    await tx
      .update(journeyChapters)
      .set({ ...content, share: shareAfterEdit(chapter.share, user) })
      .where(eq(journeyChapters.id, id));
  });

async function assertOwnQuiz(tx: Database, quizId: string, at: number, user: AuthUser) {
  const [quiz] = await tx
    .select({ id: quizzes.id })
    .from(quizzes)
    .where(and(eq(quizzes.id, quizId), eq(quizzes.createdBy, user.id)));
  if (!quiz) throw invalid(`levels.${at}.quizId`, "Chọn một bộ câu hỏi của bạn");
}

async function emptyQuiz(
  tx: Database,
  { subject }: { subject: string },
  { title, grade }: { title: string; grade: number },
  level: string,
  user: AuthUser,
) {
  const [made] = await tx
    .insert(quizzes)
    .values({
      title: `${title} lớp ${grade}: ${level}`.slice(0, 120),
      subject,
      grade,
      createdBy: user.id,
    })
    .returning({ id: quizzes.id });
  if (!made) throw new Error("Không tạo được bộ câu hỏi");
  return made.id;
}

export const shareChapter = (db: Database, id: string, action: ShareAction, user: AuthUser) =>
  db.transaction(async (tx) => {
    const chapter = await lockChapter(tx, id, user);
    if (action === "open") {
      const { missing } = await loadChapter(tx, id, user);
      if (missing[0]) throw conflict("NOT_READY", `Chưa mở được. ${missing[0]}.`);
    }
    const share = nextShare(action, user);
    await tx.update(journeyChapters).set({ share }).where(eq(journeyChapters.id, id));
    await audit(tx, user, "journey.share", id, {
      before: { status: chapter.share },
      after: { status: share, title: chapter.title },
    });
    return share;
  });

export const removeChapter = (db: Database, id: string, user: AuthUser) =>
  db.transaction(async (tx) => {
    const chapter = await lockChapter(tx, id, user);
    if (chapter.createdBy !== user.id) throw notFound();
    if ((await tx.$count(assignmentItems, eq(assignmentItems.journeyId, id))) > 0)
      throw conflict("LEVEL_IN_USE", "Chặng đang nằm trong một bài giao nên không xoá được");
    const levels = await tx.select().from(journeyLevels).where(eq(journeyLevels.chapterId, id));
    await dropLevels(
      tx,
      levels.map((l) => l.id),
      user,
    );
    await tx.delete(journeyChapters).where(eq(journeyChapters.id, id));
  });

const HARD_SHOWN = 10;
/** Một chặng đã giao: từng em qua tới ải nào, và câu nào cả lớp hay sai ngay lần đầu. */
export async function journeyReport(
  db: Database,
  itemId: string,
  user: AuthUser,
): Promise<JourneyReport> {
  const [item] = await db
    .select({ chapter: journeyChapters, classroomId: classrooms.id })
    .from(assignmentItems)
    .innerJoin(journeyChapters, eq(journeyChapters.id, assignmentItems.journeyId))
    .innerJoin(assignments, eq(assignments.id, assignmentItems.assignmentId))
    .innerJoin(classrooms, eq(classrooms.id, assignments.classroomId))
    .where(and(eq(assignmentItems.id, itemId), managed(user)));
  if (!item) throw notFound();
  const [levels, members] = await Promise.all([
    db
      .select()
      .from(journeyLevels)
      .where(eq(journeyLevels.chapterId, item.chapter.id))
      .orderBy(asc(journeyLevels.position)),
    activeMembers(db, item.classroomId),
  ]);
  const runs =
    members.length === 0 || levels.length === 0
      ? []
      : await db
          .select()
          .from(journeyRuns)
          .where(
            and(
              inArray(
                journeyRuns.levelId,
                levels.map((l) => l.id),
              ),
              inArray(
                journeyRuns.userId,
                members.map((m) => m.id),
              ),
            ),
          )
          .orderBy(asc(journeyRuns.startedAt));
  const seen = runs.map((run) => ({ ...run, state: stateSchema.parse(run.stateJson) }));

  const questions = new Map<string, JourneyReport["hard"][number]>();
  const counted = new Set<string>();
  for (const { userId, levelId, questionsJson, state } of seen) {
    for (const { id, prompt, topic } of readQuestions(questionsJson)) {
      const mark = state.marks[id];
      const key = `${userId}:${id}`;
      // Câu chưa đụng tới thì chưa tính. Gặp lại ở lượt sau thì vẫn lấy lần đầu tiên.
      if (!mark || (mark.clean && !mark.done) || counted.has(key)) continue;
      counted.add(key);
      const level = levels.find((l) => l.id === levelId)?.title ?? "";
      const row = questions.get(id) ?? {
        id,
        prompt,
        topic: topic ?? null,
        level,
        met: 0,
        right: 0,
      };
      row.met++;
      if (mark.clean) row.right++;
      questions.set(id, row);
    }
  }
  const students = members.map(({ id, displayName }) => {
    const own = seen.filter((r) => r.userId === id);
    const log = own.flatMap((r) => r.state.log);
    return {
      id,
      displayName,
      stars: levels.map((l) => {
        const of = own.filter((r) => r.levelId === l.id);
        return of.length === 0 ? null : Math.max(...of.map((r) => r.stars ?? 0));
      }),
      wrong: log.filter((a) => !a.correct && a.answer.length > 0).length,
      opened: log.filter((a) => a.answer.length === 0).length,
    };
  });
  return {
    title: item.chapter.title,
    levels: levels.map(({ id, title, kind }, i) => ({
      id,
      title,
      kind: kind as "normal" | "boss",
      passed: students.filter((s) => (s.stars[i] ?? 0) > 0).length,
    })),
    students,
    hard: [...questions.values()]
      .filter((q) => q.right < q.met)
      .sort((a, b) => a.right / a.met - b.right / b.met || b.met - a.met)
      .slice(0, HARD_SHOWN),
  };
}

/** Người soạn sửa câu hỏi của chặng đang mở thì chặng phải duyệt lại, như chính bộ câu hỏi. */
export const reviewAgain = (tx: Database, quizId: string) =>
  tx
    .update(journeyChapters)
    .set({ share: "review" })
    .where(
      and(
        eq(journeyChapters.share, "open"),
        inArray(
          journeyChapters.id,
          tx
            .select({ id: journeyLevels.chapterId })
            .from(journeyLevels)
            .where(eq(journeyLevels.quizId, quizId)),
        ),
      ),
    );

/** Bộ câu hỏi thuộc một chặng đã gửi duyệt hoặc đang mở, để người duyệt đọc được câu hỏi. */
export const inReviewedJourney = (user: AuthUser) =>
  isPublisher(user)
    ? sql`exists (select 1 from ${journeyLevels} l join ${journeyChapters} c on c.id = l.chapter_id where l.quiz_id = ${quizzes}.id and c.share <> 'private')`
    : sql`false`;
