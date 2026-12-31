import {
  type Answers,
  answersSchema,
  arrange,
  type Attempt,
  attemptSchema,
  earnedPoints,
  essayGradesSchema,
  essayOf,
  type gradeEssayBodySchema,
  GRACE_SECONDS,
  isCorrect,
  isWaiting,
  MAX_ANSWER_LENGTH,
  MAX_ESSAY_FILES,
  blanksIn,
  publicQuestion,
  type Question,
  type QuestionOrder,
  QUIZ_PASS,
  questionsSchema,
  type Reveal,
  scoredAlone,
  shuffleOrder,
  type TeacherAttempt,
  teacherAttemptSchema,
  totalPoints,
  variantOf,
  XP,
} from "@thayquyt/contracts";
import { awardXp, type Database, schema } from "@thayquyt/db";
import type { FileStorage } from "@thayquyt/db/storage";
import { z } from "zod";
import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  lt,
  max,
  ne,
  type SQL,
  sql,
} from "drizzle-orm";
import { essayFiles, ownFile, questionImages } from "../files/store.ts";
import type { AuthUser } from "../auth/sessions.ts";
import { conflict, invalid, iso, managed, notFound, notify, round } from "./shared.ts";

const {
  assignmentItems,
  assignments,
  attempts,
  classrooms,
  examProblems,
  exams,
  problems,
  problemVersions,
  questionAwards,
  quizzes,
  submissions,
  users,
  xpTransactions,
} = schema;
type Row = typeof attempts.$inferSelect;

const GRACE_MS = GRACE_SECONDS * 1000;
const over = (deadlineAt: Date | null, now: Date) =>
  deadlineAt !== null && now.getTime() > deadlineAt.getTime() + GRACE_MS;
export const timeUp = () =>
  conflict("TIME_UP", "Đã hết giờ làm bài. Phần đã lưu trước đó vẫn được tính.");

export const readQuestions = (json: unknown): Question[] => questionsSchema.parse(json);

/** Tổng điểm của bản chụp đề, tính trong database để không phải tải cả đề. Tự luyện thì bỏ câu tự luận. */
export const snapshotPoints = sql<number>`(select coalesce(sum((q->>'points')::numeric), 0)::float8 from jsonb_array_elements(${attempts.questionsJson}) q where ${attempts.practiceQuizId} is null or q->>'type' <> 'essay')`;

/** Bản chụp đề cho một lượt mới, kèm thứ tự riêng của em nếu người soạn bật đảo đề. */
export const startSheet = ({
  questionsJson,
  shuffle,
}: {
  questionsJson: unknown;
  shuffle: boolean;
}) => {
  // Câu đổi số nhận bộ số riêng ngay ở đây, nên về sau chỗ nào cũng chỉ thấy số cụ thể.
  const questions = readQuestions(questionsJson).map((q) => variantOf(q));
  return { questionsJson: questions, orderJson: shuffle ? shuffleOrder(questions) : null };
};

/** Chốt các lượt đã quá giờ mà chưa bấm nộp, bằng đúng phần đã lưu. Gọi trước mỗi lần đọc kết quả. */
export async function closeExpired(db: Database, where: SQL | undefined) {
  const cutoff = new Date(Date.now() - GRACE_MS);
  const expired = and(where, eq(attempts.status, "IN_PROGRESS"), lt(attempts.deadlineAt, cutoff));
  const rows = await db.select().from(attempts).where(expired);
  for (const row of rows) {
    await db.transaction((tx) => finish(tx, row, row.deadlineAt ?? cutoff));
  }
}

async function finish(tx: Database, row: Row, submittedAt: Date) {
  const questions = readQuestions(row.questionsJson);
  const answers = answersSchema.parse(row.answersJson);
  const practice = row.practiceQuizId !== null;
  const closed = await tx
    .update(attempts)
    .set({
      status: "SUBMITTED",
      submittedAt,
      questionScore: earnedPoints(practice ? scoredAlone(questions) : questions, answers),
      // Tự luyện thì em tự đối chiếu lời giải, không ai phải chấm.
      waiting: practice
        ? 0
        : questions.filter((q) => isWaiting(q, answers[q.id], undefined)).length,
    })
    .where(and(eq(attempts.id, row.id), eq(attempts.status, "IN_PROGRESS")))
    .returning({ id: attempts.id });
  if (closed.length > 0 && row.practiceQuizId) {
    await awardPractice(tx, row, row.practiceQuizId, scoredAlone(questions), answers);
  }
}

/** Cộng XP cho những câu em làm đúng lần đầu. Mỗi bộ chỉ tính là một việc đúng một lần. */
async function awardPractice(
  tx: Database,
  { id, userId }: Row,
  quizId: string,
  questions: Question[],
  answers: Answers,
) {
  const right = questions.filter((q) => isCorrect(q, answers[q.id]));
  if (right.length === 0) return;
  const fresh = await tx
    .insert(questionAwards)
    .values(right.map((q) => ({ userId, questionId: q.id })))
    .onConflictDoNothing()
    .returning({ id: questionAwards.questionId });
  if (fresh.length === 0) return;
  const [quiz] = await tx
    .select({ title: quizzes.title })
    .from(quizzes)
    .where(eq(quizzes.id, quizId));
  const counted = await tx
    .select({ id: xpTransactions.id })
    .from(xpTransactions)
    .innerJoin(attempts, eq(attempts.id, xpTransactions.sourceId))
    .where(
      and(
        eq(xpTransactions.userId, userId),
        eq(xpTransactions.sourceType, "quiz"),
        eq(attempts.practiceQuizId, quizId),
      ),
    )
    .limit(1);
  const task = counted.length === 0 && right.length >= questions.length * QUIZ_PASS;
  await awardXp(tx, {
    userId,
    source: task ? "quiz" : "quiz_more",
    sourceId: id,
    points: fresh.length * XP.question,
    reason: quiz?.title ?? "Trắc nghiệm",
  });
}

/** Câu trả lời có đúng khuôn của câu hỏi không. Đúng hay sai thì chưa xét ở đây. */
function fits(question: Question, answer: string[]): boolean {
  const { type, options, prompt, graph } = question;
  const known = (id: string) => options.some((o) => o.id === id);
  const distinct = (ids: string[]) => new Set(ids).size === ids.length;
  if (type !== "essay" && answer.some((v) => v.length > MAX_ANSWER_LENGTH)) return false;
  switch (type) {
    case "short":
    case "column":
      return answer.length <= 1;
    case "fill":
      return answer.length <= blanksIn(prompt);
    case "essay":
      return answer.length <= MAX_ESSAY_FILES + 1 && distinct(essayOf(answer).files);
    case "statements": {
      const said = answer.map((v) => v.slice(1));
      return answer.every((v) => /^[+-]/.test(v)) && distinct(said) && said.every(known);
    }
    case "match": {
      const pairs = answer.map((v) => v.split("="));
      return (
        distinct(pairs.map(([left = ""]) => left)) &&
        pairs.every(
          ([left = "", right]) => known(left) && options.some((o) => o.pair?.id === right),
        )
      );
    }
    case "order":
      return distinct(answer) && answer.every(known);
    case "graph":
      return (
        !!graph &&
        answer.length <= graph.targets.length &&
        answer.every((v) => {
          const [x = NaN, y = NaN, ...more] = v.split(";").map(Number);
          return (
            more.length === 0 &&
            x >= graph.x[0] &&
            x <= graph.x[1] &&
            y >= graph.y[0] &&
            y <= graph.y[1]
          );
        })
      );
    default:
      return answer.every(known) && (type === "multiple" || answer.length <= 1);
  }
}
export function checkAnswers(questions: Question[], answers: Answers) {
  for (const [id, answer] of Object.entries(answers)) {
    const question = questions.find((q) => q.id === id);
    if (!question || !fits(question, answer)) throw invalid("answers", "Câu trả lời không khớp đề");
  }
}

/** Ảnh mới gắn vào bài tự luận phải là ảnh em vừa tải lên. */
async function checkEssayFiles(tx: Database, row: Row, questions: Question[], answers: Answers) {
  const before = answersSchema.parse(row.answersJson);
  for (const { id, type } of questions) {
    if (type !== "essay" || !answers[id]) continue;
    const { files } = essayOf(answers[id]);
    if (files.length > 0 && row.practiceQuizId) {
      throw invalid("answers", "Bài tự luyện không có người chấm nên không nhận ảnh");
    }
    const kept = essayOf(before[id]).files;
    for (const file of files.filter((f) => !kept.includes(f))) {
      if (!z.uuid().safeParse(file).success) throw invalid("answers", "Ảnh bài làm không hợp lệ");
      await ownFile(tx, file, row.userId, "essay");
    }
  }
}

/** Lưu đáp án, và nộp luôn nếu `submit`. Giờ được xét là giờ máy chủ. */
export function saveAnswers(
  db: Database,
  id: string,
  userId: string,
  answers: Answers,
  submit: boolean,
): Promise<Date> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(attempts)
      .where(and(eq(attempts.id, id), eq(attempts.userId, userId)))
      .for("update");
    if (!row) throw notFound();
    const now = new Date();
    if (row.status !== "IN_PROGRESS") {
      // Bấm nộp hai lần, hoặc mạng rớt đúng lúc trả lời: bài đã nộp rồi thì coi như xong.
      if (submit) return row.submittedAt ?? now;
      throw conflict("ATTEMPT_CLOSED", "Bài này đã nộp nên không sửa được nữa");
    }
    if (over(row.deadlineAt, now)) throw timeUp();
    const questions = readQuestions(row.questionsJson);
    checkAnswers(questions, answers);
    await checkEssayFiles(tx, row, questions, answers);
    const answersJson = { ...answersSchema.parse(row.answersJson), ...answers };
    await tx.update(attempts).set({ answersJson, savedAt: now }).where(eq(attempts.id, id));
    if (submit) await finish(tx, { ...row, answersJson }, now);
    return now;
  });
}

/** Đã tới lúc cho học sinh xem điểm và đáp án chưa. */
export function isRevealed(reveal: string, closesAt: Date | null, now = new Date()): boolean {
  switch (reveal as Reveal) {
    case "submit":
      return true;
    case "closed":
      return over(closesAt, now);
    case "never":
      return false;
  }
}

/** Điểm cao nhất của từng bài code trong mỗi lượt thi. */
export async function codeScores(db: Database, attemptIds: string[]) {
  const scores = new Map<string, { best: number | null; judging: boolean; count: number }>();
  if (attemptIds.length > 0) {
    const rows = await db
      .select({
        attemptId: submissions.examAttemptId,
        problemId: submissions.problemId,
        best: max(submissions.score),
        judging: sql<boolean>`bool_or(${submissions.status} <> 'FINAL')`,
        count: count(),
      })
      .from(submissions)
      .where(inArray(submissions.examAttemptId, attemptIds))
      .groupBy(submissions.examAttemptId, submissions.problemId);
    for (const { attemptId, problemId, ...rest } of rows) {
      scores.set(`${attemptId}:${problemId}`, rest);
    }
  }
  return (attemptId: string, problemId: string) =>
    scores.get(`${attemptId}:${problemId}`) ?? { best: null, judging: false, count: 0 };
}

export const problemsOf = (db: Database, examId: string) =>
  db
    .select({
      id: problems.id,
      slug: problems.slug,
      title: sql<string>`coalesce(${problemVersions.title}, ${problems.title})`,
      points: examProblems.points,
    })
    .from(examProblems)
    .innerJoin(problems, eq(problems.id, examProblems.problemId))
    .leftJoin(problemVersions, eq(problemVersions.id, problems.publishedVersionId))
    .where(eq(examProblems.examId, examId))
    .orderBy(asc(examProblems.sortOrder));

/** Điểm cả lượt: phần câu hỏi cộng phần code. */
export function attemptScore(
  row: Pick<Row, "id" | "questionScore">,
  list: { id: string; points: number }[],
  code: Awaited<ReturnType<typeof codeScores>>,
) {
  const parts = list.map((p) => ({ ...code(row.id, p.id), points: p.points }));
  const earned = parts.map((p) => round(((p.best ?? 0) / 100) * p.points));
  return {
    score: round((row.questionScore ?? 0) + earned.reduce((sum, e) => sum + e, 0)),
    judging: parts.some((p) => p.judging),
  };
}

const contextRows = (db: Database) =>
  db
    .select({
      attempt: attempts,
      student: users.displayName,
      exam: { id: exams.id, title: exams.title, reveal: exams.reveal, endsAt: exams.endsAt },
      grade: sql<number | null>`coalesce(${classrooms.grade}, ${quizzes.grade})`,
      assignment: { id: assignments.id, dueAt: assignments.dueAt },
      quiz: {
        id: quizzes.id,
        title: quizzes.title,
        reveal: quizzes.reveal,
        subject: quizzes.subject,
      },
    })
    .from(attempts)
    .innerJoin(users, eq(users.id, attempts.userId))
    .leftJoin(exams, eq(exams.id, attempts.examId))
    .leftJoin(assignmentItems, eq(assignmentItems.id, attempts.assignmentItemId))
    .leftJoin(assignments, eq(assignments.id, assignmentItems.assignmentId))
    .leftJoin(
      quizzes,
      eq(quizzes.id, sql`coalesce(${assignmentItems.quizId}, ${attempts.practiceQuizId})`),
    )
    // Lượt tự luyện không thuộc lớp nào.
    .leftJoin(
      classrooms,
      eq(classrooms.id, sql`coalesce(${exams.classroomId}, ${assignments.classroomId})`),
    );

type ContextRow = Awaited<ReturnType<typeof contextRows>>[number];

async function toAttempt(
  db: Database,
  storage: FileStorage | null,
  row: ContextRow,
  forTeacher: boolean,
): Promise<Attempt> {
  const { attempt, exam, assignment, quiz, student, grade } = row;
  const now = new Date();
  const order = attempt.orderJson as QuestionOrder | null;
  const sheet = readQuestions(attempt.questionsJson);
  const questions = forTeacher ? sheet : arrange(sheet, order);
  const list = exam ? await problemsOf(db, exam.id) : [];
  const code = await codeScores(db, list.length > 0 ? [attempt.id] : []);
  const practice = attempt.practiceQuizId !== null;
  // Tự luyện là để biết ngay mình sai đâu, dù bộ đó khi giao thì giấu điểm.
  const reveal = practice ? "submit" : (exam?.reveal ?? quiz?.reveal ?? "never");
  const closesAt = exam ? exam.endsAt : (assignment?.dueAt ?? null);
  const submitted = attempt.status === "SUBMITTED";
  const visible = submitted && (forTeacher || isRevealed(reveal, closesAt, now));
  const answers = answersSchema.parse(attempt.answersJson);
  const scored = practice ? scoredAlone(questions) : questions;
  const [award] =
    practice && visible
      ? await db
          .select({ points: xpTransactions.points })
          .from(xpTransactions)
          .where(
            and(
              eq(xpTransactions.userId, attempt.userId),
              eq(xpTransactions.sourceId, attempt.id),
              inArray(xpTransactions.sourceType, ["quiz", "quiz_more"]),
            ),
          )
      : [];
  return attemptSchema.parse({
    id: attempt.id,
    kind: exam ? "exam" : practice ? "practice" : "quiz",
    subject: practice ? quiz?.subject : null,
    title: exam?.title ?? quiz?.title,
    student,
    parentId: exam?.id ?? assignment?.id ?? quiz?.id,
    status: attempt.status,
    startedAt: attempt.startedAt.toISOString(),
    deadlineAt: iso(attempt.deadlineAt),
    submittedAt: iso(attempt.submittedAt),
    savedAt: iso(attempt.savedAt),
    serverNow: now.toISOString(),
    questions: questions.map(publicQuestion),
    numbers:
      forTeacher && order
        ? Object.fromEntries(order.questions.map((questionId, i) => [questionId, i + 1]))
        : null,
    images: await questionImages(db, storage, questions),
    answers,
    grade,
    files: await essayFiles(
      db,
      storage,
      attempt.userId,
      questions.flatMap((q) => (q.type === "essay" ? essayOf(answers[q.id]).files : [])),
    ),
    hints:
      practice && !submitted
        ? Object.fromEntries(questions.flatMap((q) => (q.hints?.length ? [[q.id, q.hints]] : [])))
        : {},
    problems: list.map((p) => {
      const { best, judging, count: submissionCount } = code(attempt.id, p.id);
      const earned = visible && !judging ? round(((best ?? 0) / 100) * p.points) : null;
      return { slug: p.slug, title: p.title, points: p.points, submissionCount, earned };
    }),
    reveal,
    result: visible
      ? {
          ...attemptScore(attempt, list, code),
          total: round(totalPoints(scored) + totalPoints(list)),
          waiting: attempt.waiting,
          grades: attempt.gradesJson,
          xp: award?.points ?? 0,
          questions,
        }
      : null,
  });
}

export async function loadAttempt(
  db: Database,
  storage: FileStorage | null,
  id: string,
  userId: string,
): Promise<Attempt> {
  const mine = and(eq(attempts.id, id), eq(attempts.userId, userId));
  await closeExpired(db, mine);
  const [row] = await contextRows(db).where(mine);
  if (!row) throw notFound();
  return toAttempt(db, storage, row, false);
}

/** Lượt kế tiếp của cùng bài còn câu tự luận chưa chấm, xếp theo giờ nộp. */
async function nextWaiting(db: Database, { id, examId, assignmentItemId }: Row) {
  const [next] = await db
    .select({ id: attempts.id })
    .from(attempts)
    .where(
      and(
        examId
          ? eq(attempts.examId, examId)
          : eq(attempts.assignmentItemId, assignmentItemId ?? id),
        gt(attempts.waiting, 0),
        ne(attempts.id, id),
      ),
    )
    .orderBy(asc(attempts.submittedAt), asc(attempts.id))
    .limit(1);
  return next?.id ?? null;
}

/** Giáo viên của lớp chấm một câu tự luận. Chấm lại được, điểm cả bài tính lại theo. */
export function gradeEssay(
  db: Database,
  id: string,
  user: AuthUser,
  { questionId, marks, comment }: z.output<typeof gradeEssayBodySchema>,
) {
  return db.transaction(async (tx) => {
    const [found] = await contextRows(tx)
      .where(and(eq(attempts.id, id), isNull(attempts.practiceQuizId), managed(user)))
      .for("update", { of: attempts });
    if (!found) throw notFound();
    const { attempt, exam, quiz } = found;
    if (attempt.status !== "SUBMITTED") {
      throw conflict("ATTEMPT_OPEN", "Em này còn đang làm bài nên chưa chấm được");
    }
    const questions = readQuestions(attempt.questionsJson);
    const question = questions.find((q) => q.id === questionId && q.type === "essay");
    if (!question) throw notFound();
    const rubric = question.rubric ?? [];
    for (const { id: part, points, text } of rubric) {
      const mark = marks[part];
      if (mark === undefined) throw invalid(`marks.${part}`, `Chưa cho điểm ý: ${text}`);
      if (mark > points) throw invalid(`marks.${part}`, `Ý này tối đa ${num(points)} điểm`);
    }
    const answers = answersSchema.parse(attempt.answersJson);
    const kept = Object.fromEntries(rubric.map((r) => [r.id, round(marks[r.id] ?? 0)]));
    const grades = {
      ...essayGradesSchema.parse(attempt.gradesJson),
      [questionId]: { marks: kept, comment },
    };
    const waiting = questions.filter((q) => isWaiting(q, answers[q.id], grades[q.id])).length;
    await tx
      .update(attempts)
      .set({
        gradesJson: grades,
        waiting,
        questionScore: earnedPoints(questions, answers, grades),
        gradedBy: user.id,
        gradedAt: new Date(),
      })
      .where(eq(attempts.id, id));
    // Báo một lần, lúc chấm xong câu cuối cùng.
    if (attempt.waiting > 0 && waiting === 0 && (exam ?? quiz)?.reveal !== "never") {
      await notify(tx, [attempt.userId], {
        type: "grade",
        title: `Đã chấm bài: ${exam?.title ?? quiz?.title ?? ""}`,
        body: "Thầy cô đã chấm xong phần tự luận.",
        link: `/lam-bai/${id}`,
      });
    }
  });
}
const num = (value: number) => String(value).replace(".", ",");

/** Chỉ giáo viên của lớp chứa lượt làm này đọc được, kèm code đã nộp. */
export async function loadTeacherAttempt(
  db: Database,
  storage: FileStorage | null,
  id: string,
  user: AuthUser,
): Promise<TeacherAttempt> {
  // Bài tự luyện là chuyện riêng của em, không ai xem hộ.
  const where = and(eq(attempts.id, id), isNull(attempts.practiceQuizId), managed(user));
  const [allowed] = await contextRows(db).where(where);
  if (!allowed) throw notFound();
  await closeExpired(db, eq(attempts.id, id));
  const [row] = await contextRows(db).where(where);
  const sent = await db
    .select({ submission: submissions, slug: problems.slug })
    .from(submissions)
    .innerJoin(problems, eq(problems.id, submissions.problemId))
    .where(eq(submissions.examAttemptId, id))
    .orderBy(desc(submissions.submittedAt));
  return teacherAttemptSchema.parse({
    ...(await toAttempt(db, storage, row ?? allowed, true)),
    nextId: await nextWaiting(db, (row ?? allowed).attempt),
    submissions: sent.map(({ submission: s, slug }) => ({
      id: s.id,
      submittedAt: s.submittedAt.toISOString(),
      late: false,
      score: s.score,
      total: 100,
      verdict: s.verdict,
      languageCode: s.languageCode,
      content: s.sourceCode,
      problemSlug: slug,
    })),
  });
}

/** Lượt thi đang mở của người này, để nhận bài code. Khoá dòng để không nộp chen vào lúc chốt bài. */
export async function openExamAttempt(tx: Database, id: string, userId: string, problemId: string) {
  const [row] = await tx
    .select({ attempt: attempts })
    .from(attempts)
    .innerJoin(examProblems, eq(examProblems.examId, attempts.examId))
    .where(
      and(eq(attempts.id, id), eq(attempts.userId, userId), eq(examProblems.problemId, problemId)),
    )
    .for("share", { of: attempts });
  if (!row) throw notFound();
  if (row.attempt.status !== "IN_PROGRESS") {
    throw conflict("ATTEMPT_CLOSED", "Bài thi đã nộp nên không gửi thêm code được nữa");
  }
  if (over(row.attempt.deadlineAt, new Date())) throw timeUp();
}

/** Đang thi bài nào thì không nộp luyện tập bài đó để dò kết quả. */
export async function assertNotInExam(db: Database, userId: string, problemId: string) {
  const [row] = await db
    .select({ deadlineAt: attempts.deadlineAt })
    .from(attempts)
    .innerJoin(examProblems, eq(examProblems.examId, attempts.examId))
    .where(
      and(
        eq(attempts.userId, userId),
        eq(attempts.status, "IN_PROGRESS"),
        eq(examProblems.problemId, problemId),
      ),
    );
  if (row && !over(row.deadlineAt, new Date())) {
    throw conflict("IN_EXAM", "Bài này đang nằm trong kỳ thi của em. Hãy nộp ở phòng thi.");
  }
}
