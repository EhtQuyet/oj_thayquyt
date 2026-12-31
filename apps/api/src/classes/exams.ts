import {
  type ExamAction,
  type ExamContent,
  examGaps,
  type ExamLobby,
  examLobbySchema,
  type ExamSummary,
  type TeacherExam,
  teacherExamSchema,
  totalPoints,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import type { FileStorage } from "@thayquyt/db/storage";
import { and, asc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import type { AuthUser } from "../auth/sessions.ts";
import { AppError } from "../errors.ts";
import { assertQuestionImages, questionImages } from "../files/store.ts";
import {
  attemptScore,
  closeExpired,
  codeScores,
  problemsOf,
  readQuestions,
  startSheet,
} from "./attempts.ts";
import {
  assertOpenClass,
  audit,
  byName,
  conflict,
  copyTitle,
  invalid,
  iso,
  managed,
  memberOf,
  notFound,
  notifyClass,
  toDate,
  when,
} from "./shared.ts";

const { attempts, classroomMembers, classrooms, examProblems, exams, problems, users } = schema;

// ---- Học sinh ----

export async function listExams(
  db: Database,
  userId: string,
  classroomId: string,
): Promise<ExamSummary[]> {
  const rows = await db
    .select({ exam: exams, attempt: { id: attempts.id, status: attempts.status } })
    .from(exams)
    .leftJoin(attempts, and(eq(attempts.examId, exams.id), eq(attempts.userId, userId)))
    .where(and(eq(exams.classroomId, classroomId), eq(exams.status, "published")))
    .orderBy(asc(exams.startsAt));
  return rows.map(({ exam, attempt }) => ({
    id: exam.id,
    title: exam.title,
    startsAt: iso(exam.startsAt),
    endsAt: iso(exam.endsAt),
    durationMinutes: exam.durationMinutes,
    attempt: attempt as ExamSummary["attempt"],
  }));
}

const openExams = (db: Database) =>
  db
    .select({ exam: exams, classroom: { id: classrooms.id, name: classrooms.name } })
    .from(exams)
    .innerJoin(classrooms, eq(classrooms.id, exams.classroomId))
    .innerJoin(classroomMembers, eq(classroomMembers.classroomId, classrooms.id));
const visibleTo = (userId: string, id: string) =>
  and(eq(exams.id, id), eq(exams.status, "published"), memberOf(userId));

export async function loadLobby(db: Database, id: string, userId: string): Promise<ExamLobby> {
  const [found] = await openExams(db).where(visibleTo(userId, id));
  if (!found) throw notFound();
  await closeExpired(db, and(eq(attempts.examId, id), eq(attempts.userId, userId)));
  const { exam, classroom } = found;
  const [attempt] = await db
    .select({ id: attempts.id, status: attempts.status })
    .from(attempts)
    .where(and(eq(attempts.examId, id), eq(attempts.userId, userId)));
  const questions = readQuestions(exam.questionsJson);
  const list = await problemsOf(db, id);
  return examLobbySchema.parse({
    ...exam,
    startsAt: iso(exam.startsAt),
    endsAt: iso(exam.endsAt),
    classroom,
    questionCount: questions.length,
    problemCount: list.length,
    points: totalPoints(questions) + totalPoints(list),
    attempt: attempt ?? null,
    serverNow: new Date().toISOString(),
  });
}

/** Vào thi. Vào lại thì trả đúng lượt cũ, nên tải lại trang không được thêm giờ. */
export function startExam(db: Database, id: string, userId: string): Promise<string> {
  return db.transaction(async (tx) => {
    const [found] = await openExams(tx).where(visibleTo(userId, id)).for("share", { of: exams });
    if (!found) throw notFound();
    const mine = and(eq(attempts.examId, id), eq(attempts.userId, userId));
    const find = () => tx.select({ id: attempts.id }).from(attempts).where(mine);
    const [old] = await find();
    if (old) return old.id;
    const { startsAt, endsAt, durationMinutes } = found.exam;
    const startedAt = new Date();
    if (!startsAt || !endsAt || startedAt < startsAt) {
      throw conflict("EXAM_NOT_OPEN", "Chưa tới giờ mở kỳ thi");
    }
    if (startedAt >= endsAt) throw conflict("EXAM_CLOSED", "Kỳ thi đã đóng");
    const ownLimit = startedAt.getTime() + durationMinutes * 60_000;
    const [created] = await tx
      .insert(attempts)
      .values({
        userId,
        examId: id,
        ...startSheet(found.exam),
        startedAt,
        deadlineAt: new Date(Math.min(ownLimit, endsAt.getTime())),
      })
      .onConflictDoNothing()
      .returning({ id: attempts.id });
    // Bấm vào thi ở hai cửa sổ cùng lúc: dùng lượt tới trước.
    const [attempt] = created ? [created] : await find();
    if (!attempt) throw new Error("Không tạo được lượt thi");
    return attempt.id;
  });
}

// ---- Giáo viên ----

async function lockExam(tx: Database, id: string, user: AuthUser) {
  const [found] = await tx
    .select({ exam: exams, classroom: classrooms })
    .from(exams)
    .innerJoin(classrooms, eq(classrooms.id, exams.classroomId))
    .where(and(eq(exams.id, id), managed(user)))
    .for("update", { of: exams });
  if (!found) throw notFound();
  return found;
}

export async function createExam(
  db: Database,
  classroomId: string,
  user: AuthUser,
  title: string,
): Promise<string> {
  const [classroom] = await db
    .select({ id: classrooms.id })
    .from(classrooms)
    .where(and(eq(classrooms.id, classroomId), managed(user)));
  if (!classroom) throw notFound();
  const [created] = await db
    .insert(exams)
    .values({ classroomId, title, createdBy: user.id })
    .returning({ id: exams.id });
  if (!created) throw new Error("Không tạo được kỳ thi");
  return created.id;
}

/** Chép đề và luật thi thành bản nháp. Giờ mở, giờ đóng và bài làm không đi theo. */
export function copyExam(db: Database, id: string, classroomId: string, user: AuthUser) {
  return db.transaction(async (tx) => {
    const { exam } = await lockExam(tx, id, user);
    const { title, instructions, durationMinutes, questionsJson, reveal, shuffle } = exam;
    await assertOpenClass(tx, classroomId, user);
    const [made] = await tx
      .insert(exams)
      .values({
        classroomId,
        title: classroomId === exam.classroomId ? copyTitle(title) : title,
        instructions,
        durationMinutes,
        questionsJson,
        reveal,
        shuffle,
        createdBy: user.id,
      })
      .returning({ id: exams.id });
    if (!made) throw new Error("Không chép được kỳ thi");
    // Bài code đã cất thì không đưa vào đề mới được.
    const list = await tx
      .select({
        problemId: examProblems.problemId,
        points: examProblems.points,
        sortOrder: examProblems.sortOrder,
      })
      .from(examProblems)
      .innerJoin(problems, eq(problems.id, examProblems.problemId))
      .where(and(eq(examProblems.examId, id), isNotNull(problems.publishedVersionId)));
    if (list.length > 0) {
      await tx.insert(examProblems).values(list.map((p) => ({ ...p, examId: made.id })));
    }
    return made.id;
  });
}

export async function loadTeacherExam(
  db: Database,
  storage: FileStorage | null,
  id: string,
  user: AuthUser,
): Promise<TeacherExam> {
  const [found] = await db
    .select({
      exam: exams,
      classroom: {
        id: classrooms.id,
        name: classrooms.name,
        subject: classrooms.subject,
        grade: classrooms.grade,
      },
    })
    .from(exams)
    .innerJoin(classrooms, eq(classrooms.id, exams.classroomId))
    .where(and(eq(exams.id, id), managed(user)));
  if (!found) throw notFound();
  await closeExpired(db, eq(attempts.examId, id));
  const { exam, classroom } = found;
  const [list, members] = await Promise.all([
    problemsOf(db, id),
    db
      .select({
        userId: users.id,
        student: users.displayName,
        attempt: {
          id: attempts.id,
          status: attempts.status,
          startedAt: attempts.startedAt,
          submittedAt: attempts.submittedAt,
          questionScore: attempts.questionScore,
          waiting: attempts.waiting,
        },
      })
      .from(classroomMembers)
      .innerJoin(users, eq(users.id, classroomMembers.userId))
      .leftJoin(attempts, and(eq(attempts.examId, id), eq(attempts.userId, users.id)))
      .where(
        and(eq(classroomMembers.classroomId, classroom.id), eq(classroomMembers.status, "active")),
      )
      .orderBy(asc(users.id)),
  ]);
  members.sort((a, b) => byName(a.student, b.student));
  const code = await codeScores(
    db,
    members.flatMap((m) => (m.attempt ? [m.attempt.id] : [])),
  );
  const questions = readQuestions(exam.questionsJson);
  return teacherExamSchema.parse({
    ...exam,
    startsAt: iso(exam.startsAt),
    endsAt: iso(exam.endsAt),
    classroom,
    questions,
    images: await questionImages(db, storage, questions),
    problems: list,
    points: totalPoints(questions) + totalPoints(list),
    serverNow: new Date().toISOString(),
    rows: members.map(({ attempt, ...member }) => ({
      ...member,
      attemptId: attempt?.id ?? null,
      status: attempt?.status ?? "NOT_STARTED",
      startedAt: iso(attempt?.startedAt ?? null),
      submittedAt: iso(attempt?.submittedAt ?? null),
      ...(attempt?.status === "SUBMITTED"
        ? { ...attemptScore(attempt, list, code), waiting: attempt.waiting }
        : { score: null, judging: false, waiting: 0 }),
    })),
  });
}

/** Đề đã mở thì không sửa được, để mọi học sinh thi cùng một đề. */
export function saveExam(
  db: Database,
  id: string,
  user: AuthUser,
  { questions, problems: list, startsAt, endsAt, ...rest }: ExamContent,
) {
  return db.transaction(async (tx) => {
    const { exam } = await lockExam(tx, id, user);
    if (exam.status !== "draft") {
      throw conflict("EXAM_LOCKED", "Kỳ thi đã mở cho lớp. Rút về rồi mới sửa được.");
    }
    if (list.length > 0) {
      const known = await tx
        .select({ id: problems.id })
        .from(problems)
        .where(
          and(
            isNotNull(problems.publishedVersionId),
            inArray(
              problems.id,
              list.map((p) => p.id),
            ),
          ),
        );
      const missing = list.findIndex((p) => !known.some((k) => k.id === p.id));
      if (missing >= 0) throw invalid(`problems.${missing}`, "Bài này không còn mở để đưa vào thi");
    }
    await assertQuestionImages(tx, questions, readQuestions(exam.questionsJson), user.id);
    await tx.delete(examProblems).where(eq(examProblems.examId, id));
    if (list.length > 0) {
      await tx.insert(examProblems).values(
        list.map((p, sortOrder) => ({
          examId: id,
          problemId: p.id,
          points: p.points,
          sortOrder,
        })),
      );
    }
    await tx
      .update(exams)
      .set({
        ...rest,
        questionsJson: questions,
        startsAt: toDate(startsAt),
        endsAt: toDate(endsAt),
      })
      .where(eq(exams.id, id));
  });
}

export function moveExam(db: Database, id: string, user: AuthUser, action: ExamAction) {
  return db.transaction(async (tx) => {
    const { exam, classroom } = await lockExam(tx, id, user);
    const status = action === "publish" ? "published" : "draft";
    if (exam.status === status) return;
    if (action === "publish") {
      if (classroom.status !== "active") throw conflict("CLASS_ARCHIVED", "Lớp này đã cất");
      const [counted] = await tx
        .select({ total: sql<number>`count(${problems.publishedVersionId})::int` })
        .from(examProblems)
        .innerJoin(problems, eq(problems.id, examProblems.problemId))
        .where(eq(examProblems.examId, id));
      const list = await problemsOf(tx, id);
      const gaps = examGaps(
        {
          startsAt: iso(exam.startsAt),
          endsAt: iso(exam.endsAt),
          questions: readQuestions(exam.questionsJson),
          problems: list,
        },
        Date.now(),
      );
      if ((counted?.total ?? 0) < list.length) {
        gaps.push("Có bài code đã bị cất. Bỏ bài đó ra khỏi đề.");
      }
      if (gaps.length > 0 || !exam.startsAt) {
        const details = gaps.map((message) => ({ path: "exam", message }));
        throw new AppError(409, "NOT_READY", "Kỳ thi chưa đủ để mở", details);
      }
      await notifyClass(tx, exam.classroomId, {
        type: "exam",
        title: `Kỳ thi: ${exam.title}`,
        body: `Lớp ${classroom.name}. Mở lúc ${when(exam.startsAt)}, làm trong ${exam.durationMinutes} phút.`,
        link: `/thi/${id}`,
      });
    } else if ((await tx.$count(attempts, eq(attempts.examId, id))) > 0) {
      throw conflict("EXAM_IN_USE", "Đã có học sinh vào thi nên không rút về được nữa");
    }
    await tx.update(exams).set({ status }).where(eq(exams.id, id));
    await audit(tx, user, `exam.${action}`, id, {
      before: { status: exam.status },
      after: { status },
    });
  });
}
