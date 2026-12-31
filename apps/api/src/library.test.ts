import type { RoleCode } from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { startTestApi, type TestApi } from "./testing.ts";

const PDF = Buffer.from("%PDF-1.7\n");
type Who = { token: string; id: string };
let api: TestApi;
let teacher: Who;
let editor: Who;
let student: Who;
let n = 0;

async function signUp(role?: RoleCode): Promise<Who> {
  const reply = await api.call("POST /auth/register", {
    body: {
      email: `mon${++n}@example.test`,
      password: "mat-khau-thu-1",
      displayName: `Người ${n}`,
      educationLevel: "thcs",
    },
  });
  const { accessToken: token, user } = reply.body.data;
  if (role) {
    const [row] = await api.db.select().from(schema.roles).where(eq(schema.roles.code, role));
    await api.db.insert(schema.userRoles).values({ userId: user.id, roleId: row?.id ?? "" });
  }
  return { token, id: user.id };
}
beforeAll(async () => {
  api = await startTestApi();
  teacher = await signUp("teacher");
  editor = await signUp("content_editor");
  student = await signUp();
});
afterAll(() => api.stop());
beforeEach(() => api.counts.clear());

const send = (who: Who | null, route: string, body?: unknown) =>
  api.call(route, { token: who?.token, body });
async function done(who: Who | null, route: string, body?: unknown) {
  const reply = await send(who, route, body);
  expect([route, reply.status, reply.status >= 400 ? reply.body : null]).toEqual([
    route,
    reply.status < 300 ? reply.status : 200,
    null,
  ]);
  return reply.body.data;
}
const Q = crypto.randomUUID();
const question = {
  id: Q,
  type: "single",
  prompt: "$2 + 3$ bằng mấy?",
  code: "",
  options: [
    { id: "a", text: "5", correct: true },
    { id: "b", text: "6", correct: false },
  ],
  accepted: [],
  explanation: "Cộng hai số.",
  points: 2,
};
async function quizOf(who: Who, title: string, questions: unknown[] = [question]) {
  const quiz = await done(who, "POST /teacher/quizzes", { title, subject: "math", grade: 7 });
  return done(who, `PUT /teacher/quizzes/${quiz.id}`, {
    title,
    subject: "math",
    grade: 7,
    durationMinutes: null,
    reveal: "never",
    questions,
  });
}
const practiceOf = (who: Who | null) => done(who, "GET /catalog/practice?subject=math");

test("giáo viên gửi duyệt, người duyệt mở, học sinh luyện bao nhiêu lần cũng được", async () => {
  const quiz = await quizOf(teacher, "Cộng trừ");
  const share = `POST /teacher/quizzes/${quiz.id}/share`;
  // Bộ chưa gửi thì người duyệt cũng chưa thấy.
  expect((await send(editor, `GET /teacher/quizzes/${quiz.id}`)).status).toBe(404);
  expect((await send(student, `POST /practice/${quiz.id}/attempts`)).status).toBe(404);
  expect((await done(teacher, share, { action: "open" })).share).toBe("review");
  expect(await practiceOf(null)).toEqual([]);
  expect((await done(editor, "GET /teacher/desk")).quizzes).toBe(1);
  expect((await done(teacher, "GET /teacher/desk")).quizzes).toBe(0);
  const [asked] = await done(editor, "GET /teacher/quizzes");
  expect(asked).toMatchObject({ id: quiz.id, own: false, share: "review" });
  expect((await done(editor, share, { action: "open" })).share).toBe("open");

  const [guest] = await practiceOf(null);
  expect(guest).toMatchObject({ title: "Cộng trừ", questionCount: 1, points: 2, mine: null });
  expect(await done(null, "GET /catalog/practice?subject=physics")).toEqual([]);

  const start = `POST /practice/${quiz.id}/attempts`;
  expect((await send(null, start)).status).toBe(401);
  const { id } = await done(student, start);
  expect((await done(student, start)).id).toBe(id);
  expect((await practiceOf(student))[0].mine).toMatchObject({ openId: id, best: null, count: 0 });
  const opened = await done(student, `GET /attempts/${id}`);
  expect(opened).toMatchObject({ kind: "practice", subject: "math", parentId: quiz.id });
  expect(opened.result).toBeNull();
  expect(JSON.stringify(opened)).not.toContain("Cộng hai số");

  const sent = await done(student, `POST /attempts/${id}/submit`, { answers: { [Q]: ["a"] } });
  // Bộ này khi giao thì giấu điểm, nhưng tự luyện thì luôn cho xem.
  expect(sent.result).toMatchObject({ score: 2, total: 2, xp: 2 });
  const again = await done(student, start);
  expect(again.id).not.toBe(id);
  await done(student, `POST /attempts/${again.id}/submit`, { answers: {} });
  expect((await practiceOf(student))[0].mine).toEqual({
    openId: null,
    lastId: again.id,
    best: 100,
    count: 2,
  });
  // Làm lại đúng câu cũ thì không được cộng nữa.
  const third = await done(student, start);
  const same = await done(student, `POST /attempts/${third.id}/submit`, {
    answers: { [Q]: ["a"] },
  });
  expect(same.result.xp).toBe(0);
  // Bài tự luyện là của riêng em.
  expect((await send(teacher, `GET /teacher/attempts/${id}`)).status).toBe(404);
  expect((await send(editor, `GET /attempts/${id}`)).status).toBe(404);

  // Giáo viên sửa bộ đang mở thì phải duyệt lại.
  const { questions } = await done(teacher, `GET /teacher/quizzes/${quiz.id}`);
  const body = { title: "Cộng trừ 2", subject: "math", grade: 7, durationMinutes: 10 };
  const saved = await done(teacher, `PUT /teacher/quizzes/${quiz.id}`, {
    ...body,
    reveal: "submit",
    questions,
  });
  expect(saved.share).toBe("review");
  expect(await practiceOf(null)).toEqual([]);
  expect((await send(teacher, `DELETE /teacher/quizzes/${quiz.id}`)).body.error.code).toBe(
    "QUIZ_IN_USE",
  );
});

test("bộ trống không mở được, học sinh không chia sẻ được", async () => {
  const quiz = await quizOf(editor, "Trống", []);
  const share = `POST /teacher/quizzes/${quiz.id}/share`;
  expect((await send(editor, share, { action: "open" })).body.error.code).toBe("QUIZ_EMPTY");
  expect((await send(student, share, { action: "open" })).status).toBe(403);
  expect((await send(teacher, share, { action: "open" })).status).toBe(404);
});

test("tài liệu: chỉ thứ đã duyệt mới ra trang của môn, đếm đúng theo môn", async () => {
  const upload = async (who: Who) =>
    done(who, "POST /uploads?purpose=lesson_file&name=de-cuong.pdf", PDF);
  const file = await upload(teacher);
  const body = { title: "Đề cương", description: "Ôn chương 1", subject: "chemistry", grade: 8 };
  expect((await send(editor, "POST /teacher/documents", { ...body, fileId: file.id })).status).toBe(
    422,
  );
  expect(
    (await send(student, "POST /teacher/documents", { ...body, fileId: file.id })).status,
  ).toBe(403);
  const [made] = await done(teacher, "POST /teacher/documents", { ...body, fileId: file.id });
  expect(made).toMatchObject({ share: "private", own: true, file: { name: "de-cuong.pdf" } });
  expect(await done(editor, "GET /teacher/documents")).toEqual([]);

  const share = `POST /teacher/documents/${made.id}/share`;
  await done(teacher, share, { action: "open" });
  const open = () => done(null, "GET /catalog/documents?subject=chemistry");
  expect(await open()).toEqual([]);
  await done(editor, share, { action: "open" });
  const [shown] = await open();
  expect(shown).toMatchObject({ title: "Đề cương", grade: 8 });
  expect(shown).not.toHaveProperty("author");
  const counts = await done(null, "GET /catalog/subjects");
  const chemistry = counts.find((c: { subject: string }) => c.subject === "chemistry");
  expect(chemistry).toMatchObject({ documents: 1, courses: 0, problems: 0, practice: 0 });

  const change = { ...body, title: "Đề cương mới", fileId: file.id };
  const [saved] = await done(teacher, `PUT /teacher/documents/${made.id}`, change);
  expect(saved).toMatchObject({ title: "Đề cương mới", share: "review" });
  // Người duyệt sửa được, giữ nguyên tệp của giáo viên.
  await done(editor, `PUT /teacher/documents/${made.id}`, change);
  expect(await done(teacher, `DELETE /teacher/documents/${made.id}`)).toEqual([]);
});

test("môn học động: chỉ admin thêm, sửa, xếp; môn có bài thì chỉ ẩn được", async () => {
  const admin = await signUp("admin");
  const body = {
    name: "Âm nhạc",
    slug: "am-nhac",
    summary: "Nhạc lí",
    color: "violet",
    icon: "book",
    mark: "đô rê mi",
  };
  expect((await send(editor, "POST /admin/subjects", body)).status).toBe(403);
  for (const slug of ["luyen-tap", "Âm nhạc", "a--b"]) {
    expect((await send(admin, "POST /admin/subjects", { ...body, slug })).status).toBe(422);
  }
  const list = await done(admin, "POST /admin/subjects", body);
  expect(list.at(-1)).toMatchObject({
    subject: "am-nhac",
    name: "Âm nhạc",
    open: true,
    courses: 0,
  });
  const twice = await send(admin, "POST /admin/subjects", { ...body, slug: "am-nhac-2" });
  expect(twice.body.error.details).toMatchObject([{ path: "name" }]);

  // Môn mới dùng được ngay; môn không có thật thì bị chặn ở đúng ô môn.
  const quiz = { title: "Nốt nhạc", grade: 6 };
  await done(teacher, "POST /teacher/quizzes", { ...quiz, subject: "am-nhac" });
  const wrong = await send(teacher, "POST /teacher/quizzes", { ...quiz, subject: "khong-co" });
  expect([wrong.status, wrong.body.error.details]).toMatchObject([422, [{ path: "subject" }]]);
  expect((await send(admin, "DELETE /admin/subjects/am-nhac")).body.error.code).toBe(
    "SUBJECT_IN_USE",
  );

  const saved = await done(admin, "PUT /admin/subjects/am-nhac", {
    ...body,
    slug: "nhac",
    open: false,
  });
  expect(saved.at(-1)).toMatchObject({ subject: "am-nhac", slug: "nhac", open: false });
  const codes = saved.map((s: { subject: string }) => s.subject).reverse();
  const ordered = await done(admin, "PUT /admin/subjects", { subjects: codes });
  expect(ordered.map((s: { subject: string }) => s.subject)).toEqual(codes);

  // Môn có máy chấm giữ nguyên đường dẫn, vì liên kết bài nộp và contest nằm trong đó.
  const coding = { ...body, name: "Tin học", slug: "tin", open: true };
  expect((await send(admin, "PUT /admin/subjects/informatics", coding)).body.error.code).toBe(
    "SUBJECT_FIXED",
  );
  await done(admin, "DELETE /admin/subjects/civics");
  const left = await done(null, "GET /catalog/subjects");
  expect(left.some((s: { subject: string }) => s.subject === "civics")).toBe(false);
});

test("trắc nghiệm tự luyện: mỗi câu cộng XP một lần, mỗi bộ tính là một việc một lần", async () => {
  const em = await signUp();
  const ids = [0, 1, 2, 3, 4].map(() => crypto.randomUUID());
  const quiz = await quizOf(
    editor,
    "Năm câu",
    ids.map((id) => ({ ...question, id })),
  );
  await done(editor, `POST /teacher/quizzes/${quiz.id}/share`, { action: "open" });
  /** Làm một lượt, đúng `right` câu đầu, các câu còn lại chọn sai. */
  const play = async (quizId: string, right: number) => {
    const { id } = await done(em, `POST /practice/${quizId}/attempts`);
    const answers = Object.fromEntries(ids.map((q, i) => [q, [i < right ? "a" : "b"]]));
    return (await done(em, `POST /attempts/${id}/submit`, { answers })).result.xp;
  };
  const ledger = async () =>
    (
      await api.db
        .select()
        .from(schema.xpTransactions)
        .where(eq(schema.xpTransactions.userId, em.id))
    ).map((x) => [x.sourceType, x.points, x.reason]);
  const today = async () => (await done(em, "GET /me/progress")).days.at(-1).count;

  expect(await play(quiz.id, 0)).toBe(0);
  expect(await play(quiz.id, 2)).toBe(4);
  expect(await today()).toBe(0);
  expect(await play(quiz.id, 3)).toBe(2);
  expect(await today()).toBe(1);
  expect(await play(quiz.id, 5)).toBe(4);
  expect(await play(quiz.id, 5)).toBe(0);
  expect(await today()).toBe(1);
  expect(await ledger()).toEqual([
    ["quiz_more", 4, "Năm câu"],
    ["quiz", 2, "Năm câu"],
    ["quiz_more", 4, "Năm câu"],
  ]);

  // Bộ nhân bản giữ mã câu nên không kiếm thêm được.
  const copy = await done(editor, `POST /teacher/quizzes/${quiz.id}/copy`);
  await done(editor, `POST /teacher/quizzes/${copy.id}/share`, { action: "open" });
  expect(await play(copy.id, 5)).toBe(0);
});

test("lượt tự luyện hết giờ mà quên nộp vẫn được tính XP phần đã lưu", async () => {
  const em = await signUp();
  const id = crypto.randomUUID();
  const quiz = await quizOf(editor, "Quên nộp", [{ ...question, id }]);
  await done(editor, `POST /teacher/quizzes/${quiz.id}/share`, { action: "open" });
  const attempt = await done(em, `POST /practice/${quiz.id}/attempts`);
  await done(em, `PUT /attempts/${attempt.id}/answers`, { answers: { [id]: ["a"] } });
  await api.db
    .update(schema.attempts)
    .set({ deadlineAt: new Date(Date.now() - 3_600_000) })
    .where(eq(schema.attempts.id, attempt.id));
  // Mở hai nơi cùng lúc cũng chỉ cộng một lần.
  const seen = await Promise.all([1, 2].map(() => done(em, `GET /attempts/${attempt.id}`)));
  expect(seen.map((a) => a.status)).toEqual(["SUBMITTED", "SUBMITTED"]);
  expect((await done(em, "GET /me/achievements")).total).toBe(2);
});
