import {
  type Contest,
  type ContestContent,
  contestGaps,
  contestSchema,
  type ContestScoring,
  type ContestSummary,
  contestSummarySchema,
  type ExamAction,
  MAX_BOARD_ROWS,
  type OpenContest,
  openContestSchema,
  type TeacherContest,
  teacherContestSchema,
  type TeacherContestSummary,
  teacherContestSummarySchema,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, asc, desc, eq, gt, inArray, isNotNull, or, type SQL, sql } from "drizzle-orm";
import type { AuthUser } from "../auth/sessions.ts";
import {
  audit,
  byName,
  conflict,
  invalid,
  iso,
  managed,
  memberOf,
  notFound,
  notify,
  toDate,
  when,
} from "../classes/shared.ts";
import { compareAll } from "../classes/similarity.ts";
import { AppError } from "../errors.ts";
import { rankContest } from "./board.ts";

const {
  classroomMembers,
  classrooms,
  contestClassrooms,
  contestParticipants,
  contestProblems,
  contests,
  problems,
  problemVersions,
  studentProfiles,
  submissions,
  users,
} = schema;
type Row = typeof contests.$inferSelect;

/** Danh sách của học sinh chỉ lấy các contest gần đây nhất. */
const LISTED = 60;

const counted = (
  table: typeof contestProblems | typeof contestParticipants | typeof contestClassrooms,
) => sql<number>`(select count(*)::int from ${table} where ${table.contestId} = ${contests.id})`;
const counts = {
  problemCount: counted(contestProblems),
  participantCount: counted(contestParticipants),
};
const joinedBy = (userId: string) =>
  sql<boolean>`exists (select 1 from ${contestParticipants} where ${contestParticipants.contestId} = ${contests.id} and ${contestParticipants.userId} = ${userId})`;

/** Contest mở cho mọi người, cho lớp của em, hoặc em đã tham gia từ trước. */
const visibleTo = (db: Database, userId: string): SQL | undefined =>
  and(
    eq(contests.status, "published"),
    or(
      eq(contests.audience, "public"),
      joinedBy(userId),
      inArray(
        contests.id,
        db
          .select({ id: contestClassrooms.contestId })
          .from(contestClassrooms)
          .innerJoin(classrooms, eq(classrooms.id, contestClassrooms.classroomId))
          .innerJoin(classroomMembers, eq(classroomMembers.classroomId, classrooms.id))
          .where(memberOf(userId)),
      ),
    ),
  );

export const problemsOf = (db: Database, contestId: string) =>
  db
    .select({
      id: problems.id,
      slug: problems.slug,
      title: sql<string>`coalesce(${problemVersions.title}, ${problems.title})`,
      points: contestProblems.points,
      open: sql<boolean>`${problems.publishedVersionId} is not null`,
    })
    .from(contestProblems)
    .innerJoin(problems, eq(problems.id, contestProblems.problemId))
    .leftJoin(problemVersions, eq(problemVersions.id, problems.publishedVersionId))
    .where(eq(contestProblems.contestId, contestId))
    .orderBy(asc(contestProblems.sortOrder));

/** Tính lại từ các bài nộp mỗi lần xem, nên chấm lại một bài là bảng tự đúng theo. */
export async function rank(
  db: Database,
  contest: Row,
  list: { id: string; points: number }[],
  { me, realNames }: { me: string | null; realNames: boolean },
) {
  const [players, entries] = await Promise.all([
    db
      .select({
        userId: users.id,
        seat: contestParticipants.seat,
        name: realNames
          ? users.displayName
          : sql<
              string | null
            >`case when ${studentProfiles.profileVisibility} = 'public' then ${studentProfiles.publicNickname} end`,
      })
      .from(contestParticipants)
      .innerJoin(users, eq(users.id, contestParticipants.userId))
      .leftJoin(studentProfiles, eq(studentProfiles.userId, users.id))
      .where(eq(contestParticipants.contestId, contest.id)),
    db
      .select({
        userId: submissions.userId,
        problemId: submissions.problemId,
        verdict: submissions.verdict,
        score: submissions.score,
        submittedAt: submissions.submittedAt,
      })
      .from(submissions)
      .where(eq(submissions.contestId, contest.id))
      .orderBy(asc(submissions.submittedAt), asc(submissions.id)),
  ]);
  const scoring = contest.scoring as ContestScoring;
  const startsAt = contest.startsAt ?? contest.createdAt;
  return rankContest({ scoring, startsAt, problems: list }, players, entries, me);
}

// ---- Thí sinh ----

export async function listContests(db: Database, userId: string): Promise<ContestSummary[]> {
  const rows = await db
    .select({ contest: contests, joined: joinedBy(userId), ...counts })
    .from(contests)
    .where(visibleTo(db, userId))
    .orderBy(desc(contests.startsAt), asc(contests.id))
    .limit(LISTED);
  return rows.map(({ contest, ...rest }) =>
    contestSummarySchema.parse({
      ...contest,
      ...rest,
      startsAt: iso(contest.startsAt),
      endsAt: iso(contest.endsAt),
    }),
  );
}

/** Trang chủ của khách: contest mở cho mọi người và chưa kết thúc. */
export async function openContests(db: Database): Promise<OpenContest[]> {
  const rows = await db
    .select({ contest: contests, ...counts })
    .from(contests)
    .where(
      and(
        eq(contests.status, "published"),
        eq(contests.audience, "public"),
        gt(contests.endsAt, sql`now()`),
      ),
    )
    .orderBy(asc(contests.startsAt), asc(contests.id))
    .limit(10);
  return rows.map(({ contest, ...rest }) =>
    openContestSchema.parse({
      ...contest,
      ...rest,
      startsAt: iso(contest.startsAt),
      endsAt: iso(contest.endsAt),
    }),
  );
}

export async function loadContest(db: Database, id: string, userId: string): Promise<Contest> {
  const [found] = await db
    .select({ contest: contests, joined: joinedBy(userId), ...counts })
    .from(contests)
    .where(and(eq(contests.id, id), visibleTo(db, userId)));
  const { startsAt, endsAt } = found?.contest ?? {};
  if (!found || !startsAt || !endsAt) throw notFound();
  const { contest, joined } = found;
  const now = new Date();
  const started = now >= startsAt;
  const over = now >= endsAt;
  const list = started ? await problemsOf(db, id) : [];
  const ranked = started ? await rank(db, contest, list, { me: userId, realNames: false }) : [];
  const shown = started && (over || contest.board === "live");
  const mine = ranked.find((r) => r.me);
  return contestSchema.parse({
    ...contest,
    ...found,
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    problems: over || (started && joined) ? list : null,
    mine: mine ? { ...mine, rank: shown ? mine.rank : null } : null,
    rows: shown ? ranked.slice(0, MAX_BOARD_ROWS) : null,
    serverNow: now.toISOString(),
  });
}

/** Ghi tên trước giờ hay trong giờ đều được. Bấm hai lần vẫn giữ số báo danh cũ. */
export function joinContest(db: Database, id: string, userId: string) {
  return db.transaction(async (tx) => {
    // Khoá contest để hai em ghi tên cùng lúc không nhận trùng số báo danh.
    const [contest] = await tx
      .select({ endsAt: contests.endsAt })
      .from(contests)
      .where(and(eq(contests.id, id), visibleTo(tx, userId)))
      .for("update");
    if (!contest) throw notFound();
    if (!contest.endsAt || new Date() >= contest.endsAt) {
      throw conflict("CONTEST_CLOSED", "Contest đã hết giờ");
    }
    await tx
      .insert(contestParticipants)
      .values({
        contestId: id,
        userId,
        seat: sql`(select coalesce(max(seat), 0) + 1 from contest_participants where contest_id = ${id})`,
      })
      .onConflictDoNothing({
        target: [contestParticipants.contestId, contestParticipants.userId],
      });
  });
}

// ---- Người mở contest ----

const ownedBy = (user: AuthUser): SQL | undefined =>
  user.roles.includes("admin") ? undefined : eq(contests.createdBy, user.id);
/** Mở cho cả hệ thống là việc của người quản lý kỳ thi, giáo viên chỉ mở cho lớp mình. */
const canOpenPublic = (user: AuthUser) =>
  user.roles.some((r) => r === "exam_manager" || r === "admin");

async function lockContest(tx: Database, id: string, user: AuthUser): Promise<Row> {
  const [contest] = await tx
    .select()
    .from(contests)
    .where(and(eq(contests.id, id), ownedBy(user)))
    .for("update");
  if (!contest) throw notFound();
  return contest;
}

const classesOf = (user: AuthUser) => and(eq(classrooms.status, "active"), managed(user));

export async function listOwnContests(
  db: Database,
  user: AuthUser,
): Promise<TeacherContestSummary[]> {
  const rows = await db
    .select({ contest: contests, classroomCount: counted(contestClassrooms), ...counts })
    .from(contests)
    .where(ownedBy(user))
    .orderBy(desc(contests.createdAt));
  return rows.map(({ contest, ...rest }) =>
    teacherContestSummarySchema.parse({
      ...contest,
      ...rest,
      startsAt: iso(contest.startsAt),
      endsAt: iso(contest.endsAt),
    }),
  );
}

export async function createContest(db: Database, user: AuthUser, title: string): Promise<string> {
  const [created] = await db
    .insert(contests)
    .values({ title, createdBy: user.id })
    .returning({ id: contests.id });
  if (!created) throw new Error("Không tạo được contest");
  return created.id;
}

export async function loadOwnContest(
  db: Database,
  id: string,
  user: AuthUser,
): Promise<TeacherContest> {
  const [contest] = await db
    .select()
    .from(contests)
    .where(and(eq(contests.id, id), ownedBy(user)));
  if (!contest) throw notFound();
  const [list, chosen, options] = await Promise.all([
    problemsOf(db, id),
    db
      .select({ id: classrooms.id, name: classrooms.name })
      .from(contestClassrooms)
      .innerJoin(classrooms, eq(classrooms.id, contestClassrooms.classroomId))
      .where(eq(contestClassrooms.contestId, id)),
    db.select({ id: classrooms.id, name: classrooms.name }).from(classrooms).where(classesOf(user)),
  ]);
  // Lớp đã chọn mà sau đó bị cất vẫn phải hiện ra để bỏ được.
  const all = [...new Map([...chosen, ...options].map((c) => [c.id, c])).values()];
  return teacherContestSchema.parse({
    ...contest,
    startsAt: iso(contest.startsAt),
    endsAt: iso(contest.endsAt),
    problems: list,
    classroomIds: chosen.map((c) => c.id),
    classrooms: all.sort((a, b) => byName(a.name, b.name)),
    canOpenPublic: canOpenPublic(user),
    rows: await rank(db, contest, list, { me: null, realNames: true }),
    serverNow: new Date().toISOString(),
  });
}

/** Đã mở thì không sửa được, để mọi thí sinh thi cùng một đề và một luật. */
export function saveContest(
  db: Database,
  id: string,
  user: AuthUser,
  { problems: list, classroomIds, startsAt, endsAt, ...rest }: ContestContent,
) {
  return db.transaction(async (tx) => {
    const contest = await lockContest(tx, id, user);
    if (contest.status !== "draft") {
      throw conflict("CONTEST_LOCKED", "Contest đã mở. Rút về rồi mới sửa được.");
    }
    if (rest.audience === "public" && !canOpenPublic(user)) {
      throw invalid("audience", "Bạn chỉ mở được contest cho lớp mình dạy");
    }
    const classIds = rest.audience === "public" ? [] : [...new Set(classroomIds)];
    if (classIds.length > 0) {
      const known = await tx.$count(
        classrooms,
        and(inArray(classrooms.id, classIds), classesOf(user)),
      );
      if (known < classIds.length) {
        throw invalid("classroomIds", "Có lớp đã cất hoặc không phải lớp của bạn");
      }
    }
    const problemIds = list.map((p) => p.id);
    const known =
      list.length === 0
        ? []
        : await tx
            .select({ id: problems.id })
            .from(problems)
            .where(and(isNotNull(problems.publishedVersionId), inArray(problems.id, problemIds)));
    const missing = list.findIndex((p) => !known.some((k) => k.id === p.id));
    if (missing >= 0) {
      throw invalid(`problems.${missing}`, "Bài này không còn mở để đưa vào contest");
    }
    await tx.delete(contestClassrooms).where(eq(contestClassrooms.contestId, id));
    await tx.delete(contestProblems).where(eq(contestProblems.contestId, id));
    if (classIds.length > 0) {
      await tx
        .insert(contestClassrooms)
        .values(classIds.map((classroomId) => ({ contestId: id, classroomId })));
    }
    if (list.length > 0) {
      await tx.insert(contestProblems).values(
        list.map((p, sortOrder) => ({
          contestId: id,
          problemId: p.id,
          points: p.points,
          sortOrder,
        })),
      );
    }
    await tx
      .update(contests)
      .set({ ...rest, startsAt: toDate(startsAt), endsAt: toDate(endsAt) })
      .where(eq(contests.id, id));
  });
}

export function moveContest(db: Database, id: string, user: AuthUser, action: ExamAction) {
  return db.transaction(async (tx) => {
    const contest = await lockContest(tx, id, user);
    const status = action === "publish" ? "published" : "draft";
    if (contest.status === status) return;
    if (action === "publish") await publish(tx, contest, user);
    else if ((await tx.$count(contestParticipants, eq(contestParticipants.contestId, id))) > 0) {
      throw conflict("CONTEST_IN_USE", "Đã có thí sinh ghi tên nên không rút về được nữa");
    }
    await tx.update(contests).set({ status }).where(eq(contests.id, id));
    await audit(tx, user, `contest.${action}`, id, {
      before: { status: contest.status },
      after: { status },
    });
  });
}

async function publish(tx: Database, contest: Row, user: AuthUser) {
  const [list, chosen] = await Promise.all([
    problemsOf(tx, contest.id),
    tx
      .select({ id: classrooms.id, status: classrooms.status })
      .from(contestClassrooms)
      .innerJoin(classrooms, eq(classrooms.id, contestClassrooms.classroomId))
      .where(eq(contestClassrooms.contestId, contest.id)),
  ]);
  const audience = contest.audience as ContestContent["audience"];
  const gaps = contestGaps(
    {
      startsAt: iso(contest.startsAt),
      endsAt: iso(contest.endsAt),
      audience,
      classroomIds: chosen,
      problems: list,
    },
    Date.now(),
  );
  if (list.some((p) => !p.open)) gaps.push("Có bài code đã bị cất. Bỏ bài đó ra khỏi đề.");
  if (chosen.some((c) => c.status !== "active")) gaps.push("Có lớp đã cất. Bỏ chọn lớp đó.");
  // Quyền có thể đã bị rút từ lúc soạn.
  if (audience === "public" && !canOpenPublic(user)) gaps.push("Bạn chỉ mở được cho lớp mình dạy.");
  if (gaps.length > 0 || !contest.startsAt) {
    const details = gaps.map((message) => ({ path: "contest", message }));
    throw new AppError(409, "NOT_READY", "Contest chưa đủ để mở", details);
  }
  // Contest cho mọi người thì chỉ hiện ở trang contest, không báo cho cả hệ thống.
  if (chosen.length === 0) return;
  const members = await tx
    .selectDistinct({ id: classroomMembers.userId })
    .from(classroomMembers)
    .where(
      and(
        inArray(
          classroomMembers.classroomId,
          chosen.map((c) => c.id),
        ),
        eq(classroomMembers.status, "active"),
      ),
    );
  await notify(
    tx,
    members.map((m) => m.id),
    {
      type: "contest",
      title: `Contest: ${contest.title}`,
      body: `Bắt đầu lúc ${when(contest.startsAt)}, có ${list.length} bài. Ghi tên trước để vào thi cho nhanh.`,
      link: `/contest/${contest.id}`,
    },
  );
}

export async function contestSimilarity(db: Database, id: string, user: AuthUser) {
  const [found] = await db
    .select({ id: contests.id })
    .from(contests)
    .where(and(eq(contests.id, id), ownedBy(user)));
  if (!found) throw notFound();
  return compareAll(db, await problemsOf(db, id), null, eq(submissions.contestId, id));
}
