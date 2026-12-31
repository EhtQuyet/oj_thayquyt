import {
  type Answers,
  answersSchema,
  type EssayGrades,
  essayGradesSchema,
  isWaiting,
  matchOf,
  pointsOfAnswer,
  isAnswered,
  isCorrect,
  MAX_WRITTEN,
  type Question,
  type QuestionReport,
  questionReportSchema,
  type QuestionStat,
  type reviewQuizBodySchema,
  saidOf,
  shareOf,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import type { FileStorage } from "@thayquyt/db/storage";
import { and, asc, eq, inArray, isNotNull } from "drizzle-orm";
import type { z } from "zod";
import type { AuthUser } from "../auth/sessions.ts";
import { questionImages } from "../files/store.ts";
import { closeAttempts } from "./assignments.ts";
import { closeExpired, readQuestions } from "./attempts.ts";
import { activeMembers, invalid, managed, notFound } from "./shared.ts";

const { assignmentItems, assignments, attempts, classrooms, exams, quizzes } = schema;

/** Bài đã nộp của một em: đề em nhận được và câu trả lời. */
interface Sheet {
  student: string;
  questions: Question[];
  answers: Answers;
  grades: EssayGrades;
}

function statOf(question: Question, sheets: Sheet[]): QuestionStat {
  const picks: Record<string, number> = {};
  const written = new Map<string, { text: string; count: number }>();
  const missed: string[] = [];
  let [seen, right, blank, share] = [0, 0, 0, 0];
  for (const { student, questions, answers, grades } of sheets) {
    // Đề có thể được sửa giữa hai em: chấm theo đúng bản em đó đã nhận.
    const own = questions.find((q) => q.id === question.id);
    if (!own) continue;
    const answer = answers[own.id];
    const grade = grades[own.id];
    // Bài tự luận chưa chấm thì chưa biết em làm được bao nhiêu.
    if (isWaiting(own, answer, grade)) continue;
    seen++;
    share += shareOf(own, answer, grade);
    if (isCorrect(own, answer, grade)) right++;
    else missed.push(student);
    if (!isAnswered(answer)) {
      blank++;
      continue;
    }
    if (own.type === "essay" || own.type === "order") continue;
    if (own.options.length === 0) {
      const said =
        own.type === "graph"
          ? pointsOfAnswer(answer).map(({ x, y }) => `(${x}; ${y})`)
          : (answer ?? []).map((v) => v.trim() || "bỏ trống");
      const text = said.join("; ").replace(/\s+/g, " ").replace(/\./g, ",");
      if (isCorrect(own, answer)) continue;
      const key = text.toLocaleLowerCase("vi");
      const same = written.get(key) ?? { text, count: 0 };
      same.count++;
      written.set(key, same);
      continue;
    }
    for (const { id, correct, pair } of own.options) {
      const counted =
        own.type === "statements"
          ? saidOf(answer, id) === correct
          : own.type === "match"
            ? matchOf(answer, id) === pair?.id
            : answer?.includes(id);
      if (counted) picks[id] = (picks[id] ?? 0) + 1;
    }
  }
  return {
    question,
    seen,
    right,
    blank,
    percent: seen > 0 ? Math.round((share / seen) * 100) : 0,
    picks,
    written: [...written.values()].sort((a, b) => b.count - a.count).slice(0, MAX_WRITTEN),
    missed,
  };
}

/** Mọi câu các em đã gặp, bản mới nhất, theo thứ tự đề gốc. */
function questionsOf(sheets: Sheet[]) {
  const all = new Map<string, Question>();
  for (const { questions } of sheets.toReversed()) {
    for (const q of questions) if (!all.has(q.id)) all.set(q.id, q);
  }
  return [...all.values()];
}

type Kind = "exam" | "assignment";

/** Các phần có câu hỏi, và lớp của bài. Người khác thì 404. */
async function findSets(db: Database, kind: Kind, id: string, user: AuthUser) {
  const classroom = {
    id: classrooms.id,
    subject: classrooms.subject,
    grade: classrooms.grade,
  };
  if (kind === "exam") {
    const [found] = await db
      .select({ classroom, title: exams.title })
      .from(exams)
      .innerJoin(classrooms, eq(classrooms.id, exams.classroomId))
      .where(and(eq(exams.id, id), managed(user)));
    if (!found) throw notFound();
    await closeExpired(db, eq(attempts.examId, id));
    return { classroom: found.classroom, sets: [{ id, title: found.title }] };
  }
  const [found] = await db
    .select({ classroom })
    .from(assignments)
    .innerJoin(classrooms, eq(classrooms.id, assignments.classroomId))
    .where(and(eq(assignments.id, id), managed(user)));
  if (!found) throw notFound();
  const sets = await db
    .select({ id: assignmentItems.id, title: quizzes.title })
    .from(assignmentItems)
    .innerJoin(quizzes, eq(quizzes.id, assignmentItems.quizId))
    .where(eq(assignmentItems.assignmentId, id))
    .orderBy(asc(assignmentItems.sortOrder), asc(assignmentItems.id));
  await closeAttempts(
    db,
    sets.map((s) => s.id),
  );
  return { classroom: found.classroom, sets };
}

async function readSets(db: Database, kind: Kind, id: string, user: AuthUser) {
  const { classroom, sets } = await findSets(db, kind, id, user);
  const members = await activeMembers(db, classroom.id);
  const names = new Map(members.map((m) => [m.id, m.displayName]));
  const column = kind === "exam" ? attempts.examId : attempts.assignmentItemId;
  const ids = sets.map((s) => s.id);
  // Lượt đầu cho biết em hiểu tới đâu; các lượt sau em đã xem lời giải.
  const rows =
    ids.length > 0
      ? await db
          .selectDistinctOn([column, attempts.userId], {
            setId: column,
            userId: attempts.userId,
            submittedAt: attempts.submittedAt,
            questionsJson: attempts.questionsJson,
            answersJson: attempts.answersJson,
            gradesJson: attempts.gradesJson,
          })
          .from(attempts)
          .where(and(inArray(column, ids), isNotNull(attempts.submittedAt)))
          .orderBy(column, attempts.userId, asc(attempts.submittedAt))
      : [];
  rows.sort((a, b) => (a.submittedAt?.getTime() ?? 0) - (b.submittedAt?.getTime() ?? 0));
  return {
    classroom,
    members: members.length,
    sets: sets.map((set) => ({
      ...set,
      sheets: rows.flatMap((row): Sheet[] => {
        const student = names.get(row.userId);
        if (row.setId !== set.id || student === undefined) return [];
        return [
          {
            student,
            questions: readQuestions(row.questionsJson),
            answers: answersSchema.parse(row.answersJson),
            grades: essayGradesSchema.parse(row.gradesJson),
          },
        ];
      }),
    })),
  };
}

export async function questionReport(
  db: Database,
  storage: FileStorage | null,
  kind: Kind,
  id: string,
  user: AuthUser,
): Promise<QuestionReport> {
  const { sets, members } = await readSets(db, kind, id, user);
  const shown = sets.map(({ sheets, ...set }) => ({
    ...set,
    taken: sheets.length,
    members,
    questions: questionsOf(sheets).map((q) => statOf(q, sheets)),
  }));
  const images = await questionImages(
    db,
    storage,
    shown.flatMap((s) => s.questions.map((q) => q.question)),
  );
  return questionReportSchema.parse({ sets: shown, images });
}

/** Gom vài câu của bài thành một bộ mới để ôn. Giữ mã câu nên XP của câu cũ không cộng hai lần. */
export async function reviewQuiz(
  db: Database,
  kind: Kind,
  id: string,
  user: AuthUser,
  { title, questionIds }: z.output<typeof reviewQuizBodySchema>,
): Promise<string> {
  const { classroom, sets } = await readSets(db, kind, id, user);
  const byId = new Map(sets.flatMap((s) => questionsOf(s.sheets)).map((q) => [q.id, q]));
  const questions = questionIds.flatMap((q) => byId.get(q) ?? []);
  if (questions.length !== questionIds.length) {
    throw invalid("questionIds", "Có câu không còn trong bài này. Tải lại trang rồi chọn lại.");
  }
  const { subject, grade } = classroom;
  const [made] = await db
    .insert(quizzes)
    .values({ title, subject, grade, questionsJson: questions, createdBy: user.id })
    .returning({ id: quizzes.id });
  if (!made) throw new Error("Không tạo được bộ câu hỏi");
  return made.id;
}
