import {
  answersSchema,
  essayGradesSchema,
  isWaiting,
  monthRange,
  shareOf,
  type slipCommentInputSchema,
  type Slips,
  slipsSchema,
  type SlipWork,
  type Topic,
  WEAK_RULES,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, asc, eq, inArray, isNotNull, or } from "drizzle-orm";
import type { z } from "zod";
import type { AuthUser } from "../auth/sessions.ts";
import { readQuestions } from "./attempts.ts";
import { gatherWork } from "./report.ts";
import { managed, notFound } from "./shared.ts";

const { attempts, classroomMembers, classrooms, problems, quizzes, slipComments } = schema;

const outOfTen = (percent: number | null) => (percent === null ? null : Math.round(percent) / 10);
const mean = (values: (number | null)[]) => {
  const known = values.filter((v) => v !== null);
  return outOfTen(known.length > 0 ? known.reduce((sum, v) => sum + v, 0) / known.length : null);
};

/** Phần được theo từng chủ đề của từng em, để chỉ ra chỗ cần ôn thêm. */
function topicTally<T extends string>() {
  const tally = new Map<string, Map<string, { name: T; sum: number; count: number }>>();
  return {
    add(userId: string, name: T, share: number) {
      const topics =
        tally.get(userId) ?? new Map<string, { name: T; sum: number; count: number }>();
      tally.set(userId, topics);
      const key = name.toLocaleLowerCase("vi");
      const topic = topics.get(key) ?? { name, sum: 0, count: 0 };
      topic.sum += share;
      topic.count++;
      topics.set(key, topic);
    },
    weak: (userId: string): T[] =>
      [...(tally.get(userId)?.values() ?? [])]
        .filter((t) => t.count >= WEAK_RULES.needs && (t.sum / t.count) * 100 < WEAK_RULES.percent)
        .sort((a, b) => a.sum / a.count - b.sum / b.count)
        .map((t) => t.name),
  };
}

/** Phiếu tháng của cả lớp. Bài tính vào tháng có hạn nộp, bài không có hạn thì theo ngày giao. */
export async function classSlips(
  db: Database,
  id: string,
  month: string,
  user: AuthUser,
  now = new Date(),
): Promise<Slips> {
  const [from, to] = monthRange(month);
  const inMonth = (date: Date | null): date is Date => date !== null && date >= from && date < to;
  const { classroom, members, marks, entries, ...all } = await gatherWork(db, id, user, now);
  const homework = all.homework.filter(({ row }) => inMonth(row.dueAt ?? row.publishedAt));
  const tests = all.tests.filter(({ exam }) => inMonth(exam.endsAt));

  const items = homework.flatMap((h) => h.items);
  const quizItems = items.filter((i) => i.quizId !== null);
  const codeItems = items.filter((i) => i.problemId !== null);
  const inIds = <T extends typeof attempts.examId | typeof attempts.assignmentItemId>(
    column: T,
    ids: string[],
  ) => (ids.length > 0 ? inArray(column, ids) : undefined);
  const source = or(
    inIds(
      attempts.assignmentItemId,
      quizItems.map((i) => i.id),
    ),
    inIds(
      attempts.examId,
      tests.map((t) => t.exam.id),
    ),
  );
  const [sheets, tagged, coded, comments] = await Promise.all([
    source
      ? db
          .select({
            userId: attempts.userId,
            questionsJson: attempts.questionsJson,
            answersJson: attempts.answersJson,
            gradesJson: attempts.gradesJson,
          })
          .from(attempts)
          .where(and(source, isNotNull(attempts.submittedAt)))
          .orderBy(asc(attempts.submittedAt))
      : [],
    quizItems.length > 0
      ? db
          .select({ questionsJson: quizzes.questionsJson })
          .from(quizzes)
          .where(
            inArray(
              quizzes.id,
              quizItems.flatMap((i) => i.quizId ?? []),
            ),
          )
      : [],
    codeItems.length > 0
      ? db
          .select({ id: problems.id, topics: problems.topics })
          .from(problems)
          .where(
            inArray(
              problems.id,
              codeItems.flatMap((i) => i.problemId ?? []),
            ),
          )
      : [],
    db
      .select({ userId: slipComments.userId, comment: slipComments.comment })
      .from(slipComments)
      .where(and(eq(slipComments.classroomId, id), eq(slipComments.month, month))),
  ]);

  // Chủ đề có thể được gắn sau khi các em đã làm, nên hỏi thêm bộ câu hỏi hiện tại.
  const topicOf = new Map(
    tagged.flatMap((t) => readQuestions(t.questionsJson)).map((q) => [q.id, q.topic]),
  );
  // Làm một câu nhiều lần thì tính lần sau cùng: phiếu nói chỗ em còn yếu, không phải từng yếu.
  const latest = new Map<string, { userId: string; topic: string; share: number }>();
  for (const { userId, questionsJson, answersJson, gradesJson } of sheets) {
    const answers = answersSchema.parse(answersJson);
    const grades = essayGradesSchema.parse(gradesJson);
    for (const q of readQuestions(questionsJson)) {
      const topic = q.topic ?? topicOf.get(q.id);
      const [answer, grade] = [answers[q.id], grades[q.id]];
      if (topic && !isWaiting(q, answer, grade)) {
        latest.set(`${userId}:${q.id}`, { userId, topic, share: shareOf(q, answer, grade) });
      }
    }
  }
  const questionTopics = topicTally<string>();
  for (const { userId, topic, share } of latest.values()) questionTopics.add(userId, topic, share);
  const codeTopics = topicTally<Topic>();
  for (const item of codeItems) {
    const topics = (coded.find((p) => p.id === item.problemId)?.topics ?? []) as Topic[];
    for (const m of members) {
      const scores = entries
        .entries(item.id, m.id)
        .flatMap((e) => (e.score === null ? [] : e.score));
      if (scores.length === 0) continue;
      for (const topic of topics) codeTopics.add(m.id, topic, Math.max(...scores) / 100);
    }
  }

  return slipsSchema.parse({
    classroom,
    month,
    createdAt: now.toISOString(),
    students: members.map((m) => {
      const own = <T extends { userId: string }>(cells: T[]) =>
        cells.find((c) => c.userId === m.id);
      const work: SlipWork[] = [
        ...homework.flatMap(({ row, cells }): SlipWork[] => {
          const cell = own(cells);
          if (!cell) return [];
          const { full, missing, late, started, percent } = cell;
          return [
            {
              id: row.id,
              kind: "assignment",
              title: row.title,
              at: (row.dueAt ?? row.publishedAt ?? now).toISOString(),
              dated: row.dueAt !== null,
              status: missing
                ? started
                  ? "partial"
                  : "missing"
                : !full
                  ? "open"
                  : late
                    ? "late"
                    : "done",
              score: outOfTen(percent),
            },
          ];
        }),
        ...tests.flatMap(({ exam, cells }): SlipWork[] => {
          const cell = own(cells);
          if (!cell) return [];
          return [
            {
              id: exam.id,
              kind: "exam",
              title: exam.title,
              at: (exam.endsAt ?? now).toISOString(),
              dated: true,
              status: cell.missed ? "missing" : cell.submitted ? "done" : "open",
              score: outOfTen(cell.percent),
            },
          ];
        }),
      ].sort((a, b) => a.at.localeCompare(b.at));
      const seen = marks
        .filter((k) => k.userId === m.id && inMonth(k.startsAt))
        .map((k) => k.status);
      const times = (status: string) => seen.filter((s) => s === status).length;
      const percents = <T extends { userId: string; percent: number | null }>(
        list: { cells: T[] }[],
      ) => list.map(({ cells }) => own(cells)?.percent ?? null);
      return {
        id: m.id,
        displayName: m.displayName,
        assignmentScore: mean(percents(homework)),
        examScore: mean(percents(tests)),
        work,
        attendance: {
          sessions: seen.length,
          present: times("present"),
          late: times("late"),
          excused: times("excused"),
          absent: times("absent"),
        },
        weak: { questions: questionTopics.weak(m.id), code: codeTopics.weak(m.id) },
        comment: comments.find((c) => c.userId === m.id)?.comment ?? "",
      };
    }),
  });
}

export async function saveSlipComment(
  db: Database,
  { id, userId, month, comment }: z.output<typeof slipCommentInputSchema>,
  user: AuthUser,
) {
  const [member] = await db
    .select({ id: classroomMembers.userId })
    .from(classroomMembers)
    .innerJoin(classrooms, eq(classrooms.id, classroomMembers.classroomId))
    .where(
      and(
        eq(classrooms.id, id),
        managed(user),
        eq(classroomMembers.userId, userId),
        eq(classroomMembers.status, "active"),
      ),
    );
  if (!member) throw notFound();
  const { classroomId, userId: owner, month: when } = slipComments;
  if (comment === "") {
    await db
      .delete(slipComments)
      .where(and(eq(classroomId, id), eq(owner, userId), eq(when, month)));
  } else {
    await db
      .insert(slipComments)
      .values({ classroomId: id, userId, month, comment, writtenBy: user.id })
      .onConflictDoUpdate({
        target: [classroomId, owner, when],
        set: { comment, writtenBy: user.id, updatedAt: new Date() },
      });
  }
  return { comment };
}
