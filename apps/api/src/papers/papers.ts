import {
  type CreatePaperInput,
  createPaperInputSchema,
  type ExamAction,
  type PaperContent,
  type PaperDetail,
  paperDetailSchema,
  type PaperSummary,
  paperSummarySchema,
  type RunningTrial,
  type TeacherPaper,
  teacherPaperSchema,
  type TeacherPaperSummary,
  teacherPaperSummarySchema,
  type Trial,
  trialSchema,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, asc, desc, eq, inArray, isNotNull, isNull, max, sql } from "drizzle-orm";
import type { AuthUser } from "../auth/sessions.ts";
import { audit, conflict, invalid, notFound } from "../classes/shared.ts";
import { assertNotInExam } from "../classes/attempts.ts";
import { rankContest } from "../contests/board.ts";
import { assertNotInContest } from "../contests/entry.ts";
import { AppError } from "../errors.ts";
import { runningTrial } from "./entry.ts";

const { paperProblems, papers, problems, problemVersions, submissions, trials, users } = schema;
type TrialRow = typeof trials.$inferSelect;

/** Đề của mỗi người chỉ cho xem lại chừng này lượt gần nhất. */
const SHOWN_TRIALS = 20;

// Tên bảng viết thẳng: truy vấn chỉ có một bảng thì drizzle bỏ tên bảng, cột "id" ở truy vấn con sẽ trỏ nhầm.
const problemCount = sql<number>`(select count(*)::int from paper_problems pp where pp.paper_id = papers.id)`;
const playerCount = sql<number>`(select count(distinct t.user_id)::int from trials t where t.paper_id = papers.id)`;
const trialCount = sql<number>`(select count(*)::int from trials t where t.paper_id = papers.id)`;
/** Giống cách tính "đã giải" của phần Luyện tập: bài làm trong phòng thi chưa công bố thì không kể. */
const solvedBy = (userId: string) =>
  sql<number>`(select count(distinct s.problem_id)::int from submissions s
    join paper_problems pp on pp.problem_id = s.problem_id
    where pp.paper_id = papers.id and s.user_id = ${userId}
      and s.verdict = 'ACCEPTED' and s.exam_attempt_id is null)`;
const trialsBy = (userId: string) =>
  sql<number>`(select count(*)::int from trials t where t.paper_id = papers.id and t.user_id = ${userId})`;

const problemsOf = (db: Database, paperId: string) =>
  db
    .select({
      id: problems.id,
      slug: problems.slug,
      title: sql<string>`coalesce(${problemVersions.title}, ${problems.title})`,
      difficulty: problemVersions.difficulty,
      points: paperProblems.points,
      open: sql<boolean>`${problems.publishedVersionId} is not null`,
    })
    .from(paperProblems)
    .innerJoin(problems, eq(problems.id, paperProblems.problemId))
    .leftJoin(problemVersions, eq(problemVersions.id, problems.publishedVersionId))
    .where(eq(paperProblems.paperId, paperId))
    .orderBy(asc(paperProblems.sortOrder));

// ---- Học sinh ----

const summaryOf = (userId: string | null) => ({
  paper: papers,
  problemCount,
  playerCount,
  solved: userId ? solvedBy(userId) : sql<number>`0`,
  trials: userId ? trialsBy(userId) : sql<number>`0`,
});

export async function listPapers(db: Database, userId: string | null): Promise<PaperSummary[]> {
  const rows = await db
    .select(summaryOf(userId))
    .from(papers)
    .where(eq(papers.status, "published"))
    .orderBy(desc(papers.year), asc(papers.title), asc(papers.id));
  return rows.map(({ paper, solved, trials: count, ...rest }) =>
    paperSummarySchema.parse({
      ...paper,
      ...rest,
      mine: userId ? { solved, trials: count } : null,
    }),
  );
}

export async function currentTrial(db: Database, userId: string): Promise<RunningTrial | null> {
  const row = await runningTrial(db, userId);
  if (!row) return null;
  const { id, paperId, title, deadlineAt } = row;
  return { id, paperId, title, deadlineAt: deadlineAt.toISOString() };
}

const endOf = ({ finishedAt, deadlineAt }: TrialRow, now: Date) =>
  finishedAt ?? (now >= deadlineAt ? deadlineAt : null);

/** Tính lại từ các bài nộp mỗi lần xem, cách tính giống contest cộng điểm từng phần. */
async function score(db: Database, list: TrialRow[]) {
  const ids = list.map((t) => t.id);
  const sent =
    ids.length === 0
      ? []
      : await db
          .select({
            trialId: submissions.trialId,
            userId: submissions.userId,
            problemId: submissions.problemId,
            verdict: submissions.verdict,
            score: submissions.score,
            submittedAt: submissions.submittedAt,
          })
          .from(submissions)
          .where(inArray(submissions.trialId, ids))
          .orderBy(asc(submissions.submittedAt), asc(submissions.id));
  return list.map((trial) => {
    const [row] = rankContest(
      { scoring: "ioi", startsAt: trial.startedAt, problems: trial.problemsJson },
      [{ userId: trial.userId, seat: 1, name: null }],
      sent.filter((s) => s.trialId === trial.id),
      trial.userId,
    );
    const now = new Date();
    return {
      id: trial.id,
      startedAt: trial.startedAt.toISOString(),
      endedAt: endOf(trial, now)?.toISOString() ?? null,
      score: row?.score ?? 0,
      total: trial.problemsJson.reduce((sum, p) => sum + p.points, 0),
      cells: row?.cells ?? [],
    };
  });
}

export async function loadPaper(
  db: Database,
  id: string,
  userId: string | null,
): Promise<PaperDetail> {
  const [found] = await db
    .select(summaryOf(userId))
    .from(papers)
    .where(and(eq(papers.id, id), eq(papers.status, "published")));
  if (!found) throw notFound();
  const { paper, solved, trials: count, ...rest } = found;
  const [list, tried, runs, running] = await Promise.all([
    problemsOf(db, id),
    userId
      ? db
          .select({
            id: submissions.problemId,
            best: max(submissions.score),
            solved: sql<boolean>`coalesce(bool_or(${submissions.verdict} = 'ACCEPTED'), false)`,
          })
          .from(submissions)
          .innerJoin(paperProblems, eq(paperProblems.problemId, submissions.problemId))
          .where(
            and(
              eq(paperProblems.paperId, id),
              eq(submissions.userId, userId),
              isNull(submissions.examAttemptId),
            ),
          )
          .groupBy(submissions.problemId)
      : [],
    userId
      ? db
          .select()
          .from(trials)
          .where(and(eq(trials.paperId, id), eq(trials.userId, userId)))
          .orderBy(desc(trials.startedAt))
          .limit(SHOWN_TRIALS)
      : [],
    userId ? currentTrial(db, userId) : null,
  ]);
  return paperDetailSchema.parse({
    ...paper,
    ...rest,
    mine: userId ? { solved, trials: count } : null,
    problems: list.map((p) => {
      const own = tried.find((t) => t.id === p.id);
      return { ...p, solved: own?.solved ?? false, best: own?.best ?? null };
    }),
    trials: await score(db, runs),
    running,
    serverNow: new Date().toISOString(),
  });
}

/** Bắt đầu một lượt. Bấm hai lần, hoặc đang thi dở đúng đề này, thì vào lại lượt đang có. */
export function startTrial(db: Database, paperId: string, userId: string): Promise<string> {
  return db.transaction(async (tx) => {
    // Khoá tài khoản để hai tab bấm cùng lúc không tạo hai lượt.
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
    const current = await runningTrial(tx, userId);
    if (current?.paperId === paperId) return current.id;
    if (current) {
      throw conflict(
        "TRIAL_RUNNING",
        `Em đang thi thử "${current.title}". Kết thúc lượt đó rồi mới bắt đầu đề khác.`,
      );
    }
    const [paper] = await tx
      .select()
      .from(papers)
      .where(and(eq(papers.id, paperId), eq(papers.status, "published")));
    if (!paper) throw notFound();
    const list = (await problemsOf(tx, paperId)).filter((p) => p.open);
    if (list.length === 0) throw conflict("PAPER_EMPTY", "Đề này chưa có bài nào đang mở");
    // Bài đang ở kỳ thi hay contest thì không nộp ở đây được, nên báo trước khi đồng hồ chạy.
    for (const p of list) {
      await assertNotInExam(tx, userId, p.id);
      await assertNotInContest(tx, userId, p.id);
    }
    const startedAt = new Date();
    const [made] = await tx
      .insert(trials)
      .values({
        paperId,
        userId,
        startedAt,
        deadlineAt: new Date(startedAt.getTime() + paper.durationMinutes * 60_000),
        problemsJson: list.map(({ id, points }) => ({ id, points })),
      })
      .returning({ id: trials.id });
    if (!made) throw new Error("Không tạo được lượt thi thử");
    return made.id;
  });
}

export async function finishTrial(db: Database, id: string, userId: string) {
  await db
    .update(trials)
    .set({ finishedAt: sql`now()` })
    .where(
      and(
        eq(trials.id, id),
        eq(trials.userId, userId),
        isNull(trials.finishedAt),
        sql`${trials.deadlineAt} > now()`,
      ),
    );
}

export async function loadTrial(db: Database, id: string, userId: string): Promise<Trial> {
  const [found] = await db
    .select({ trial: trials, paper: papers })
    .from(trials)
    .innerJoin(papers, eq(papers.id, trials.paperId))
    .where(and(eq(trials.id, id), eq(trials.userId, userId)));
  if (!found) throw notFound();
  const { trial, paper } = found;
  const [[result], details] = await Promise.all([
    score(db, [trial]),
    db
      .select({
        id: problems.id,
        slug: problems.slug,
        title: sql<string>`coalesce(${problemVersions.title}, ${problems.title})`,
        open: sql<boolean>`${problems.publishedVersionId} is not null`,
      })
      .from(problems)
      .leftJoin(problemVersions, eq(problemVersions.id, problems.publishedVersionId))
      .where(
        inArray(
          problems.id,
          trial.problemsJson.map((p) => p.id),
        ),
      ),
  ]);
  return trialSchema.parse({
    ...result,
    paper: { id: paper.id, title: paper.title, open: paper.status === "published" },
    instructions: paper.instructions,
    deadlineAt: trial.deadlineAt.toISOString(),
    problems: trial.problemsJson.map((p, i) => ({
      ...p,
      ...details.find((d) => d.id === p.id),
      cell: result?.cells[i],
    })),
    serverNow: new Date().toISOString(),
  });
}

// ---- Người soạn đề ----

export async function listAllPapers(db: Database): Promise<TeacherPaperSummary[]> {
  const rows = await db
    .select({ paper: papers, problemCount, trialCount })
    .from(papers)
    .orderBy(desc(papers.year), desc(papers.createdAt));
  return rows.map(({ paper, ...rest }) => teacherPaperSummarySchema.parse({ ...paper, ...rest }));
}

export async function createPaper(db: Database, user: AuthUser, input: CreatePaperInput) {
  const [made] = await db
    .insert(papers)
    .values({ ...createPaperInputSchema.parse(input), createdBy: user.id })
    .returning({ id: papers.id });
  if (!made) throw new Error("Không tạo được đề");
  return made.id;
}

export async function loadPaperDraft(db: Database, id: string): Promise<TeacherPaper> {
  const [paper] = await db.select().from(papers).where(eq(papers.id, id));
  if (!paper) throw notFound();
  return teacherPaperSchema.parse({ ...paper, problems: await problemsOf(db, id) });
}

async function lockPaper(tx: Database, id: string) {
  const [paper] = await tx.select().from(papers).where(eq(papers.id, id)).for("update");
  if (!paper) throw notFound();
  return paper;
}

/** Sửa đề không đụng tới các lượt đã bắt đầu: mỗi lượt giữ riêng giờ, bài và điểm của nó. */
export function savePaper(
  db: Database,
  id: string,
  user: AuthUser,
  { problems: list, ...rest }: PaperContent,
) {
  return db.transaction(async (tx) => {
    const paper = await lockPaper(tx, id);
    const live = paper.status === "published";
    if (live && list.length === 0) throw invalid("problems", "Đề đang mở cần ít nhất một bài");
    const kept = (await problemsOf(tx, id)).map((p) => p.id);
    const known =
      list.length === 0
        ? []
        : await tx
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
    const missing = list.findIndex(
      (p) => !known.some((k) => k.id === p.id) && !kept.includes(p.id),
    );
    if (missing >= 0) {
      throw invalid(`problems.${missing}`, "Bài này không còn mở để đưa vào đề");
    }
    await tx.delete(paperProblems).where(eq(paperProblems.paperId, id));
    if (list.length > 0) {
      await tx.insert(paperProblems).values(
        list.map((p, sortOrder) => ({
          paperId: id,
          problemId: p.id,
          points: p.points,
          sortOrder,
        })),
      );
    }
    await tx.update(papers).set(rest).where(eq(papers.id, id));
    if (live) await audit(tx, user, "paper.save", id);
  });
}

export function movePaper(db: Database, id: string, user: AuthUser, action: ExamAction) {
  return db.transaction(async (tx) => {
    const paper = await lockPaper(tx, id);
    const status = action === "publish" ? "published" : "draft";
    if (paper.status === status) return;
    if (action === "publish" && !(await problemsOf(tx, id)).some((p) => p.open)) {
      const message = "Thêm ít nhất một bài code đang mở.";
      throw new AppError(409, "NOT_READY", message, [{ path: "problems", message }]);
    }
    await tx.update(papers).set({ status }).where(eq(papers.id, id));
    await audit(tx, user, action === "publish" ? "paper.publish" : "paper.unpublish", id);
  });
}
