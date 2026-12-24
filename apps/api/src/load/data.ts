import type { Database } from "@thayquyt/db";
import { sql } from "drizzle-orm";

export const SIZE = {
  students: 5000,
  courses: 40,
  lessonsPerCourse: 12,
  problems: 200,
  submissions: 200_000,
  classes: 125,
  assignmentsPerClass: 6,
};
/** Số lớp đang trong giờ thi lúc đo, mỗi lớp 40 em. */
export const EXAM_CLASSES = 10;
export const PER_CLASS = SIZE.students / SIZE.classes;

/** Mã cố định theo số thứ tự, để phần giả lập biết mã mà không phải hỏi database. Hai số 4 và 8 cho đúng dạng UUID v4. */
export const key = (kind: string, n: string) =>
  sql.raw(
    `overlay(overlay(md5('${kind}-' || (${n})) placing '4' from 13) placing '8' from 17)::uuid`,
  );

const LEVELS = sql.raw(`(array['basic','intermediate','advanced'])`);
const text = (length: number) => "Nội dung mẫu để đo tải. ".repeat(Math.ceil(length / 24));

const statement = JSON.stringify({
  story: text(900),
  inputFormat: text(100),
  outputFormat: text(100),
  constraints: text(80),
  samples: [{ input: "1 2\n", output: "3\n", note: "" }],
});
const testGroups = JSON.stringify(
  [1, 2, 3, 4].map((n) => ({
    name: `Nhóm ${n}`,
    points: 25,
    tests: Array.from({ length: 5 }, () => ({
      input: "7 ".repeat(1000),
      output: "7 ".repeat(100),
    })),
  })),
);
const blocks = JSON.stringify([
  { type: "heading", text: "Mở đầu" },
  { type: "paragraph", text: text(1500) },
  { type: "code", language: "cpp", code: "int main() {\n  return 0;\n}\n".repeat(20) },
  { type: "paragraph", text: text(1500) },
]);

/** Dữ liệu bịa hoàn toàn, sinh ngay trong PostgreSQL nên vài trăm nghìn dòng chỉ mất vài giây. */
export async function fill(db: Database, passwordHash: string): Promise<void> {
  const s = SIZE;
  const lessons = s.courses * s.lessonsPerCourse;
  const steps = [
    // Tài khoản: 1..students là học sinh, mỗi lớp thêm một giáo viên, số 0 là admin.
    sql`insert into users (id, email, password_hash, display_name)
      select ${key("user", "n")}, 'hs' || n || '@do-tai.test', ${passwordHash}, 'Học sinh ' || n
      from generate_series(1, ${s.students}::int) n`,
    sql`insert into users (id, email, password_hash, display_name)
      select ${key("teacher", "n")}, 'gv' || n || '@do-tai.test', ${passwordHash}, 'Giáo viên ' || n
      from generate_series(0, ${s.classes}::int) n`,
    sql`insert into user_roles (user_id, role_id)
      select u.id, r.id from users u join roles r on r.code =
        case when u.email like 'hs%' then 'student' when u.email = 'gv0@do-tai.test' then 'admin' else 'teacher' end`,
    sql`insert into student_profiles (user_id, education_level_id, grade, public_nickname, bug_color, profile_visibility)
      select ${key("user", "n")}, (select id from education_levels where code = 'thcs'), 8, 'Bọ ' || n, 'red',
        case when n % 2 = 0 then 'leaderboard' else 'private' end
      from generate_series(1, ${s.students}::int) n`,
    sql`insert into refresh_sessions (id, user_id, token_hash, expires_at)
      select ${key("session", "u.id")}, u.id, md5(u.id::text), now() + interval '1 day' from users u`,

    // Khoá học
    sql`insert into courses (id, slug, title, education_level_id, language, difficulty, status, created_by)
      select ${key("course", "n")}, 'khoa-' || n, 'Khoá đo tải ' || n, (select id from education_levels where code = 'thcs'),
        'cpp', ${LEVELS}[1 + n % 3], 'published', ${key("teacher", "1")}
      from generate_series(1, ${s.courses}::int) n`,
    sql`insert into course_modules (id, course_id, title, sort_order)
      select ${key("module", "n")}, ${key("course", "n")}, 'Chương 1', 1 from generate_series(1, ${s.courses}::int) n`,
    sql`insert into lessons (id, module_id, title, lesson_type, duration_minutes, content_json, sort_order)
      select ${key("lesson", "n")}, ${key("module", `1 + (n - 1) / ${s.lessonsPerCourse}`)}, 'Bài ' || n, 'theory', 15,
        jsonb_build_object('blocks', ${blocks}::jsonb), n
      from generate_series(1, ${lessons}::int) n`,
    sql`insert into course_versions (id, course_id, version, title, summary, search_text, education_level_id, language,
        difficulty, lesson_count, duration_minutes, content_json, published_by)
      select ${key("course-version", "n")}, c.id, 1, c.title, 'Tóm tắt', 'khoa do tai ' || n, c.education_level_id, 'cpp',
        c.difficulty, ${s.lessonsPerCourse}::int, 180,
        jsonb_build_object('description', 'Mô tả', 'outcomes', '[]'::jsonb, 'modules', jsonb_build_array(jsonb_build_object(
          'id', ${key("module", "n")}, 'title', 'Chương 1', 'lessons',
          (select jsonb_agg(jsonb_build_object('id', l.id, 'title', l.title, 'type', l.lesson_type,
            'durationMinutes', 15, 'content', l.content_json) order by l.sort_order)
            from lessons l where l.module_id = ${key("module", "n")})))),
        c.created_by
      from generate_series(1, ${s.courses}::int) n join courses c on c.id = ${key("course", "n")}`,
    sql`update courses c set published_version_id = v.id from course_versions v where v.course_id = c.id`,
    // Mỗi em học 3 khoá, xong nửa số bài.
    sql`insert into enrollments (user_id, course_id)
      select ${key("user", "n")}, ${key("course", `1 + (n + k) % ${s.courses}`)}
      from generate_series(1, ${s.students}::int) n, generate_series(0, 2) k`,
    sql`insert into lesson_progress (user_id, lesson_id, course_id, status, completed_at)
      select ${key("user", "n")}, ${key("lesson", `((n + k) % ${s.courses}) * ${s.lessonsPerCourse} + j`)},
        ${key("course", `1 + (n + k) % ${s.courses}`)}, 'completed', now()
      from generate_series(1, ${s.students}::int) n, generate_series(0, 2) k, generate_series(1, ${s.lessonsPerCourse / 2}::int) j`,

    // Bài tập và bài nộp. Bài đầu danh sách được nộp nhiều hơn hẳn, như ngoài đời.
    sql`insert into problems (id, slug, title, difficulty, languages, time_limit_ms, memory_limit_mb, allow_custom_run,
        statement_json, test_groups_json, status, created_by)
      select ${key("problem", "n")}, 'bai-' || n, 'Bài đo tải ' || n, ${LEVELS}[1 + n % 3], array['cpp17','python3'], 1000, 256,
        true, ${statement}::jsonb, ${testGroups}::jsonb, 'published', ${key("teacher", "1")}
      from generate_series(1, ${s.problems}::int) n`,
    sql`insert into problem_versions (id, problem_id, version, title, difficulty, languages, time_limit_ms, memory_limit_mb,
        allow_custom_run, statement_json, test_groups_json, search_text, published_by)
      select ${key("problem-version", "n")}, p.id, 1, p.title, p.difficulty, p.languages, p.time_limit_ms, p.memory_limit_mb,
        true, p.statement_json, p.test_groups_json, 'bai do tai ' || n, p.created_by
      from generate_series(1, ${s.problems}::int) n join problems p on p.id = ${key("problem", "n")}`,
    sql`update problems p set published_version_id = v.id from problem_versions v where v.problem_id = p.id`,
    sql`insert into submissions (problem_id, problem_version_id, user_id, client_request_id, language_code, source_code,
        status, verdict, score, group_results_json, execution_time_ms, memory_kb, submitted_at, judged_at)
      select ${key("problem", "p")}, ${key("problem-version", "p")}, ${key("user", "u")}, gen_random_uuid(), 'cpp17',
        repeat('int main() { return 0; } ', 30), 'FINAL', case when ok then 'ACCEPTED' else 'WRONG_ANSWER' end,
        case when ok then 100 else 50 end, '[]'::jsonb, 12, 3300, t, t
      from (select 1 + floor(power(random(), 2) * ${s.problems}::int)::int p, 1 + floor(random() * ${s.students}::int)::int u,
          random() < 0.45 ok, now() - random() * interval '180 days' t
        from generate_series(1, ${s.submissions}::int)) x`,
    sql`insert into xp_transactions (user_id, source_type, source_id, difficulty, points, reason, idempotency_key, created_at)
      select user_id, 'problem', problem_id, 'basic', 20, 'Giải đúng bài code', user_id || ':' || problem_id, min(submitted_at)
      from submissions where verdict = 'ACCEPTED' group by user_id, problem_id`,

    // Lớp, bài giao, thông báo
    sql`insert into classrooms (id, name, teacher_id, join_code)
      select ${key("class", "n")}, 'Lớp ' || n, ${key("teacher", "n")}, 'LOP' || lpad(n::text, 5, '0')
      from generate_series(1, ${s.classes}::int) n`,
    sql`insert into classroom_members (classroom_id, user_id)
      select ${key("class", `1 + (n - 1) / ${PER_CLASS}`)}, ${key("user", "n")} from generate_series(1, ${s.students}::int) n`,
    sql`insert into assignments (id, classroom_id, title, status, published_at, due_at, created_by)
      select ${key("assignment", "c || '-' || a")}, ${key("class", "c")}, 'Tuần ' || a, 'published', now(),
        now() + (a - 3) * interval '7 days', ${key("teacher", "c")}
      from generate_series(1, ${s.classes}::int) c, generate_series(1, ${s.assignmentsPerClass}::int) a`,
    sql`insert into assignment_items (id, assignment_id, item_type, problem_id, prompt, points, sort_order)
      select ${key("item", "c || '-' || a || '-' || i")}, ${key("assignment", "c || '-' || a")}, 'problem',
        ${key("problem", "a * 10 + i")}, '', 10, i
      from generate_series(1, ${s.classes}::int) c, generate_series(1, ${s.assignmentsPerClass}::int) a, generate_series(1, 4) i`,
    sql`insert into submissions (problem_id, problem_version_id, user_id, client_request_id, assignment_item_id, language_code,
        source_code, status, verdict, score, group_results_json, submitted_at, judged_at)
      select ${key("problem", "a * 10 + i")}, ${key("problem-version", "a * 10 + i")}, ${key("user", "n")}, gen_random_uuid(),
        ${key("item", `(1 + (n - 1) / ${PER_CLASS}) || '-' || a || '-' || i`)}, 'cpp17', 'int main() {}', 'FINAL',
        'ACCEPTED', 100, '[]'::jsonb, now(), now()
      from generate_series(1, ${s.students}::int) n, generate_series(1, 3) a, generate_series(1, 4) i`,
    sql`insert into notifications (user_id, type, title, body, link, created_at)
      select ${key("user", "n")}, 'assignment', 'Có bài mới', 'Tuần ' || k, '/lop', now() - k * interval '1 day'
      from generate_series(1, ${s.students}::int) n, generate_series(1, 20) k`,

    // Kỳ thi đang diễn ra ở vài lớp đầu, mọi em đã vào phòng.
    sql`insert into exams (id, classroom_id, title, starts_at, ends_at, duration_minutes, questions_json, status, created_by)
      select ${key("exam", "c")}, ${key("class", "c")}, 'Kiểm tra', now() - interval '5 minutes', now() + interval '2 hours', 90,
        (select jsonb_agg(jsonb_build_object('id', ${key("question", "q")}, 'type', 'single', 'prompt', ${text(200)}::text, 'code', '',
          'options', '[{"id":"a","text":"Một","correct":true},{"id":"b","text":"Hai","correct":false}]'::jsonb,
          'accepted', '[]'::jsonb, 'points', 1, 'explanation', '')) from generate_series(1, 20) q),
        'published', ${key("teacher", "c")}
      from generate_series(1, ${EXAM_CLASSES}::int) c`,
    sql`insert into attempts (id, user_id, exam_id, questions_json, started_at, deadline_at)
      select ${key("attempt", "n")}, ${key("user", "n")}, e.id, e.questions_json, now(), now() + interval '90 minutes'
      from generate_series(1, ${EXAM_CLASSES * PER_CLASS}::int) n
      join exams e on e.id = ${key("exam", `1 + (n - 1) / ${PER_CLASS}`)}`,
    sql`vacuum analyze`,
  ];
  for (const step of steps) await db.execute(step);
}
