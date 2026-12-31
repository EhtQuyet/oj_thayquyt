import {
  type Answers,
  answersSchema,
  type ClassMastery,
  type EssayGrades,
  essayGradesSchema,
  curriculumOf,
  isAnswered,
  isWaiting,
  type Mastery,
  masteryOf,
  type Question,
  shareOf,
  type Subject,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, asc, desc, eq, isNotNull, or, sql } from "drizzle-orm";
import type { AuthUser } from "../auth/sessions.ts";
import { playedItems } from "../games/rounds.ts";
import { journeyMarks } from "../journey/runs.ts";
import { closeExpired, isRevealed, readQuestions } from "./attempts.ts";
import { activeMembers, managed, notFound } from "./shared.ts";

const { assignmentItems, assignments, attempts, classrooms, exams, quizzes } = schema;

const keyOf = (topic: string) => topic.toLocaleLowerCase("vi");

interface Sheet {
  userId: string;
  questions: Question[];
  answers: Answers;
  grades: EssayGrades;
}
interface Tally {
  name: string;
  count: number;
  percent: number;
}

/** Trò chơi có rất nhiều câu dễ, nên mỗi chủ đề chỉ tính chừng này câu chơi gần nhất. */
const GAME_ITEMS = 10;
type Marks = Map<string, { topic: string; share: number }>;
function gameMarks(played: Awaited<ReturnType<typeof playedItems>>): Marks {
  const marks: Marks = new Map();
  const counts = new Map<string, number>();
  for (const { id, topic, right } of played.toReversed()) {
    const count = counts.get(topic) ?? 0;
    if (count >= GAME_ITEMS) continue;
    counts.set(topic, count + 1);
    marks.set(id, { topic, share: right ? 1 : 0 });
  }
  return marks;
}

/** Lần làm sau cùng của mỗi câu, gộp theo chủ đề. `sheets` xếp từ cũ tới mới. */
function tally(
  sheets: Sheet[],
  topicOf: Map<string, string>,
  games: Marks = new Map(),
): Map<string, Tally> {
  const latest: Marks = new Map(games);
  for (const { questions, answers, grades } of sheets) {
    // Nộp giấy trắng là chưa làm chứ không phải chưa biết.
    if (!Object.values(answers).some(isAnswered)) continue;
    for (const q of questions) {
      const topic = q.topic ?? topicOf.get(q.id);
      const [answer, grade] = [answers[q.id], grades[q.id]];
      if (!topic || isWaiting(q, answer, grade)) continue;
      // Tự luận tự luyện thì không ai chấm.
      if (q.type === "essay" && !grade) continue;
      latest.set(q.id, { topic, share: shareOf(q, answer, grade) });
    }
  }
  const sums = new Map<string, { name: string; count: number; sum: number }>();
  for (const { topic, share } of latest.values()) {
    const own = sums.get(keyOf(topic)) ?? { name: topic, count: 0, sum: 0 };
    own.count++;
    own.sum += share;
    sums.set(keyOf(topic), own);
  }
  return new Map(
    [...sums].map(([key, { name, count, sum }]) => [
      key,
      { name, count, percent: Math.round((sum / count) * 100) },
    ]),
  );
}

/** Chủ đề có thể được gắn sau khi em đã làm, nên hỏi thêm bộ câu hỏi hiện tại. */
const topicsNow = (rows: { questionsJson: unknown }[]) =>
  new Map(
    rows
      .flatMap((r) => readQuestions(r.questionsJson))
      .flatMap((q) => (q.topic ? [[q.id, q.topic] as const] : [])),
  );

const sheetRows = (db: Database) =>
  db
    .select({
      userId: attempts.userId,
      practice: attempts.practiceQuizId,
      questionsJson: attempts.questionsJson,
      answersJson: attempts.answersJson,
      gradesJson: attempts.gradesJson,
      reveal: sql<string>`coalesce(${exams.reveal}, ${quizzes.reveal})`,
      closesAt: exams.endsAt,
      dueAt: assignments.dueAt,
      grade: sql<number | null>`coalesce(${classrooms.grade}, ${quizzes.grade})`,
    })
    .from(attempts)
    .leftJoin(exams, eq(exams.id, attempts.examId))
    .leftJoin(assignmentItems, eq(assignmentItems.id, attempts.assignmentItemId))
    .leftJoin(assignments, eq(assignments.id, assignmentItems.assignmentId))
    .leftJoin(
      quizzes,
      eq(quizzes.id, sql`coalesce(${assignmentItems.quizId}, ${attempts.practiceQuizId})`),
    )
    .leftJoin(
      classrooms,
      eq(classrooms.id, sql`coalesce(${exams.classroomId}, ${assignments.classroomId})`),
    );
type SheetRow = Awaited<ReturnType<typeof sheetRows>>[number];
const toSheet = (row: SheetRow): Sheet => ({
  userId: row.userId,
  questions: readQuestions(row.questionsJson),
  answers: answersSchema.parse(row.answersJson),
  grades: essayGradesSchema.parse(row.gradesJson),
});

export async function myMastery(
  db: Database,
  userId: string,
  subject: Subject,
  wanted?: number,
): Promise<Mastery> {
  const mine = eq(attempts.userId, userId);
  await closeExpired(db, mine);
  const [played, passed, rows, open] = await Promise.all([
    playedItems(db, userId, subject),
    journeyMarks(db, userId, subject),
    sheetRows(db)
      .where(
        and(
          mine,
          isNotNull(attempts.submittedAt),
          eq(sql`coalesce(${quizzes.subject}, ${classrooms.subject})`, subject),
        ),
      )
      .orderBy(asc(attempts.submittedAt)),
    db
      .select({
        id: quizzes.id,
        title: quizzes.title,
        grade: quizzes.grade,
        questionsJson: quizzes.questionsJson,
      })
      .from(quizzes)
      .where(and(eq(quizzes.share, "open"), eq(quizzes.subject, subject)))
      .orderBy(asc(quizzes.grade), desc(quizzes.createdAt)),
  ]);
  // Bài chưa công bố thì chưa được để lộ em làm đúng hay sai qua đường này.
  const now = new Date();
  const seen = rows.filter((r) => r.practice || isRevealed(r.reveal, r.closesAt ?? r.dueAt, now));
  const alone = gameMarks(played);
  for (const { id, topic, right } of passed) alone.set(id, { topic, share: right ? 1 : 0 });
  const done = tally(seen.map(toSheet), topicsNow(open), alone);
  const quizTopics = open.map(({ questionsJson, ...quiz }) => {
    const names = new Map<string, { name: string; count: number }>();
    for (const { topic } of readQuestions(questionsJson)) {
      if (!topic) continue;
      const own = names.get(keyOf(topic)) ?? { name: topic, count: 0 };
      own.count++;
      names.set(keyOf(topic), own);
    }
    return { ...quiz, names };
  });

  const known = (grade: number) => curriculumOf(subject, grade).length > 0;
  const grades = Array.from({ length: 12 }, (_, i) => i + 1).filter(
    (g) => known(g) || quizTopics.some((q) => q.grade === g && q.names.size > 0),
  );
  const latestGrade = seen.findLast((r) => r.grade !== null && grades.includes(r.grade))?.grade;
  const firstOpen = quizTopics.find((q) => q.grade !== null && q.names.size > 0)?.grade;
  const grade =
    (wanted !== undefined && grades.includes(wanted)
      ? wanted
      : (latestGrade ?? passed.at(-1)?.grade ?? played.at(-1)?.grade ?? firstOpen)) ??
    grades[0] ??
    null;

  const plan = curriculumOf(subject, grade);
  const planned = new Set(plan.map((t) => keyOf(t.name)));
  // Chủ đề thầy cô tự đặt tên, không trùng tên nào trong chương trình.
  const extra = new Map<string, string>();
  for (const quiz of quizTopics) {
    if (quiz.grade !== grade) continue;
    for (const [key, { name }] of quiz.names) if (!planned.has(key)) extra.set(key, name);
  }
  return {
    grade,
    grades,
    topics: [
      ...plan,
      ...[...extra.values()]
        .sort((a, b) => a.localeCompare(b, "vi"))
        .map((name) => ({ name, strand: null })),
    ].map(({ name, strand }) => {
      const { count = 0, percent = 0 } = done.get(keyOf(name)) ?? {};
      return {
        name,
        strand,
        count,
        percent,
        state: masteryOf(count, percent),
        practice: quizTopics
          .flatMap((q) => {
            const own = q.names.get(keyOf(name));
            return own ? [{ id: q.id, title: q.title, questions: own.count }] : [];
          })
          .sort((a, b) => b.questions - a.questions)
          .slice(0, 3),
      };
    }),
  };
}

/** Lớp ôn lại bài của lớp dưới thì chủ đề vẫn về đúng mạch. */
const strandOf = (subject: Subject, key: string) =>
  Array.from({ length: 12 }, (_, i) => curriculumOf(subject, i + 1))
    .flat()
    .find((t) => keyOf(t.name) === key)?.strand ?? null;

/** Chỉ tính bài giao và kỳ thi của lớp này. Bài em tự luyện là chuyện riêng của em. */
export async function classMastery(
  db: Database,
  id: string,
  user: AuthUser,
): Promise<ClassMastery> {
  const [classroom] = await db
    .select({ subject: classrooms.subject, grade: classrooms.grade })
    .from(classrooms)
    .where(and(eq(classrooms.id, id), managed(user)));
  if (!classroom) throw notFound();
  const ofClass = or(eq(exams.classroomId, id), eq(assignments.classroomId, id));
  const [members, rows, used] = await Promise.all([
    activeMembers(db, id),
    sheetRows(db)
      .where(and(ofClass, isNotNull(attempts.submittedAt)))
      .orderBy(asc(attempts.submittedAt)),
    db
      .select({ questionsJson: quizzes.questionsJson })
      .from(quizzes)
      .innerJoin(assignmentItems, eq(assignmentItems.quizId, quizzes.id))
      .innerJoin(assignments, eq(assignments.id, assignmentItems.assignmentId))
      .where(eq(assignments.classroomId, id)),
  ]);
  const topicOf = topicsNow(used);
  const sheets = rows.map(toSheet);
  const each = members.map((m) => ({
    id: m.id,
    name: m.displayName,
    topics: tally(
      sheets.filter((s) => s.userId === m.id),
      topicOf,
    ),
  }));
  const plan = curriculumOf(classroom.subject as Subject, classroom.grade);
  const names = new Map<string, string>();
  for (const { topics } of each) for (const [key, { name }] of topics) names.set(key, name);
  const planned = plan.filter((t) => names.has(keyOf(t.name)));
  const plannedKeys = new Set(planned.map((t) => keyOf(t.name)));
  const extra = [...names].flatMap(([key, name]) =>
    plannedKeys.has(key) ? [] : [{ name, strand: strandOf(classroom.subject as Subject, key) }],
  );
  return {
    members: members.length,
    topics: [...planned, ...extra].map(({ name, strand }) => {
      const own = each.flatMap(({ topics, ...member }) => {
        const t = topics.get(keyOf(name));
        return t ? [{ ...member, percent: t.percent, state: masteryOf(t.count, t.percent) }] : [];
      });
      return {
        name,
        strand,
        tried: own.length,
        percent: Math.round(own.reduce((sum, o) => sum + o.percent, 0) / own.length),
        strong: own.filter((o) => o.state === "strong").length,
        weak: own
          .filter((o) => o.state === "weak")
          .map(({ id: memberId, name: member, percent }) => ({
            id: memberId,
            name: member,
            percent,
          })),
      };
    }),
  };
}
