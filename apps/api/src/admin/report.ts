import {
  type PlatformFigures,
  type PlatformReport,
  platformReportSchema,
} from "@thayquyt/contracts";
import type { Database } from "@thayquyt/db";
import { type SQL, sql } from "drizzle-orm";

const DAY_MS = 86_400_000;

/** Chỉ tính học sinh thuần, để việc soạn và thử bài của giáo viên không làm đẹp số liệu. */
const pupils = sql`(
  select u.id, u.created_at from users u
  where u.status = 'active' and not exists (
    select 1 from user_roles ur join roles r on r.id = ur.role_id
    where ur.user_id = u.id and r.code <> 'student'
  )
)`;

/** Mọi việc học có ghi giờ. Đăng nhập rồi đi ra thì không tính là đang học. */
const work = sql`(
  select user_id, started_at as at from lesson_progress
  union all select user_id, completed_at from lesson_progress where completed_at is not null
  union all select user_id, submitted_at from submissions
  union all select user_id, submitted_at from scratch_submissions
  union all select user_id, started_at from attempts
  union all select user_id, submitted_at from assignment_answers
)`;

async function figures(db: Database, from: Date, to: Date): Promise<PlatformFigures> {
  const [start, end] = [from.toISOString(), to.toISOString()];
  const before = new Date(from.getTime() - (to.getTime() - from.getTime())).toISOString();
  const within = (column: SQL) =>
    sql`${column} >= ${start}::timestamptz and ${column} < ${end}::timestamptz`;
  const total = (query: SQL) => sql<number>`(select count(*)::int ${query})`;
  const seconds = (share: number) =>
    sql<
      number | null
    >`(select percentile_cont(${share}::float8) within group (order by extract(epoch from judged_at - queued_at)::float8)
      from submissions where verdict <> 'SYSTEM_ERROR' and ${within(sql`judged_at`)})`;
  const active = (a: SQL) => sql`exists (select 1 from ${work} w where w.user_id = p.id and ${a})`;

  const [row] = await db
    .select({
      newStudents: total(sql`from ${pupils} p where ${within(sql`p.created_at`)}`),
      startedStudents: total(
        sql`from ${pupils} p where ${within(sql`p.created_at`)} and ${active(sql`true`)}`,
      ),
      activeStudents: total(sql`from ${pupils} p where ${active(within(sql`w.at`))}`),
      returningStudents: total(
        sql`from ${pupils} p where ${active(within(sql`w.at`))} and ${active(
          sql`w.at >= ${before}::timestamptz and w.at < ${start}::timestamptz`,
        )}`,
      ),
      lessonsCompleted: total(
        sql`from lesson_progress join ${pupils} p on p.id = user_id where ${within(sql`completed_at`)}`,
      ),
      enrollments: total(
        sql`from enrollments join ${pupils} p on p.id = user_id where ${within(sql`enrolled_at`)}`,
      ),
      coursesCompleted: total(
        sql`from enrollments join ${pupils} p on p.id = user_id where ${within(sql`completed_at`)}`,
      ),
      submissions: total(sql`from submissions where ${within(sql`submitted_at`)}`),
      judged: total(
        sql`from submissions where status = 'FINAL' and verdict <> 'SYSTEM_ERROR' and ${within(sql`submitted_at`)}`,
      ),
      broken: total(
        sql`from submissions where verdict = 'SYSTEM_ERROR' and ${within(sql`submitted_at`)}`,
      ),
      typicalSeconds: seconds(0.5),
      slowSeconds: seconds(0.95),
      scratchSubmissions: total(sql`from scratch_submissions where ${within(sql`submitted_at`)}`),
      activeClassrooms: sql<number>`(
        select count(distinct a.classroom_id)::int from (
          select x.classroom_id, w.assignment_item_id, w.at from (
            select assignment_item_id, submitted_at as at from submissions
            union all select assignment_item_id, submitted_at from scratch_submissions
            union all select assignment_item_id, started_at from attempts
            union all select assignment_item_id, submitted_at from assignment_answers
          ) w
          join assignment_items i on i.id = w.assignment_item_id
          join assignments x on x.id = i.assignment_id
          union all
          select e.classroom_id, null, t.started_at from attempts t join exams e on e.id = t.exam_id
        ) a where ${within(sql`a.at`)}
      )`,
      examSeats: total(
        sql`from exams e join classroom_members m on m.classroom_id = e.classroom_id and m.status = 'active'
          where e.status = 'published' and m.joined_at < e.ends_at and ${within(sql`e.ends_at`)}`,
      ),
      examsTaken: total(
        sql`from attempts t join exams e on e.id = t.exam_id
          join classroom_members m on m.classroom_id = e.classroom_id and m.user_id = t.user_id and m.status = 'active'
          where e.status = 'published' and m.joined_at < e.ends_at and ${within(sql`e.ends_at`)}`,
      ),
    })
    .from(sql`(select 1) as mot`);
  if (!row) throw new Error("Không đọc được số liệu");
  return row;
}

/** Số liệu của kỳ gần nhất và kỳ liền trước để so. */
export async function platformReport(
  db: Database,
  days: number,
  to = new Date(),
): Promise<PlatformReport> {
  const from = new Date(to.getTime() - days * DAY_MS);
  const [current, previous] = await Promise.all([
    figures(db, from, to),
    figures(db, new Date(from.getTime() - days * DAY_MS), from),
  ]);
  return platformReportSchema.parse({
    from: from.toISOString(),
    to: to.toISOString(),
    current,
    previous,
  });
}
