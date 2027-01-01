import {
  commentListResponseSchema,
  COMMENTS_PER_MINUTE,
  hasContact,
  openContestsResponseSchema,
  ownPostResponseSchema,
  postListResponseSchema,
  postResponseSchema,
  recentCommentsResponseSchema,
  reportedCommentsResponseSchema,
  type RoleCode,
  type SavePostBody,
} from "@thayquyt/contracts";
import { schema } from "@thayquyt/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { startTestApi, type TestApi } from "../testing.ts";

interface Person {
  id: string;
  token: string;
}
let api: TestApi;
let editor: Person;
let teacher: Person;
let mai: Person;
let n = 0;

async function signUp(displayName: string, role?: RoleCode): Promise<Person> {
  const { body } = await api.call("POST /auth/register", {
    body: {
      email: `bang-tin${++n}@example.test`,
      password: "mat-khau-thu-1",
      displayName,
      educationLevel: "thcs",
    },
  });
  const { accessToken: token, user } = body.data;
  if (role) {
    const [row] = await api.db.select().from(schema.roles).where(eq(schema.roles.code, role));
    await api.db.insert(schema.userRoles).values({ userId: user.id, roleId: row?.id ?? "" });
  }
  return { id: user.id, token };
}
const as = (who: Person | null, route: string, body?: unknown) =>
  api.call(route, { ...(who && { token: who.token }), body });
const post = (change: Partial<SavePostBody> = {}): SavePostBody => ({
  title: "Mở contest cuối tuần",
  kind: "news",
  body: "Contest bắt đầu lúc 20 giờ thứ Bảy.",
  imageId: null,
  pinned: false,
  published: true,
  ...change,
});
async function publish(change?: Partial<SavePostBody>) {
  const reply = await as(editor, "POST /teacher/posts", post(change));
  expect(reply.status).toBe(201);
  return ownPostResponseSchema.parse(reply.body).data;
}
const list = async (who: Person | null, query = "") =>
  postListResponseSchema.parse((await as(who, `GET /posts${query}`)).body);

beforeAll(async () => {
  api = await startTestApi();
  editor = await signUp("Biên tập", "content_editor");
  teacher = await signUp("Cô An", "teacher");
  mai = await signUp("Lê Thị Mai");
  await as(mai, "PATCH /me", { publicNickname: "Mèo Code" });
});
afterAll(() => api.stop());
beforeEach(() => api.counts.clear());

test("bài viết: khách đọc được bài đã đăng, bản nháp thì không, chỉ người phụ trách mới viết", async () => {
  const draft = await publish({ title: "Bản nháp", published: false });
  const shown = await publish({ body: `${"Một câu dài. ".repeat(40)}` });
  const { data } = await list(null);
  expect(data.map((p) => p.id)).toEqual([shown.id]);
  expect(data[0]?.excerpt.endsWith("…")).toBe(true);
  expect((await as(null, `GET /posts/${draft.id}`)).status).toBe(404);
  const read = postResponseSchema.parse((await as(null, `GET /posts/${shown.id}`)).body).data;
  expect(read).toMatchObject({ author: "Biên tập", liked: false, likes: 0 });

  for (const who of [mai, teacher]) {
    expect((await as(who, "POST /teacher/posts", post())).status).toBe(403);
  }
  expect((await as(editor, "POST /teacher/posts", post({ body: "" }))).status).toBe(422);
  // Đang hiện thì phải rút về rồi mới xoá được.
  expect((await as(editor, `DELETE /teacher/posts/${shown.id}`)).body.error.code).toBe("POST_OPEN");
  await as(editor, `PUT /teacher/posts/${shown.id}`, post({ published: false }));
  expect((await as(editor, `DELETE /teacher/posts/${shown.id}`)).status).toBe(200);
  expect((await list(null)).data).toEqual([]);
});

test("token hỏng thì báo 401 chứ không coi là khách, để web xin token mới", async () => {
  expect((await api.call("GET /posts", { token: "hong" })).status).toBe(401);
});

test("bảng tin: bài ghim đứng đầu, lọc theo loại, xếp theo bình luận mới", async () => {
  const first = await publish({ title: "Bài một", pinned: true });
  const second = await publish({ title: "Bài hai", kind: "tip" });
  const titles = async (query: string) => (await list(mai, query)).data.map((p) => p.title);
  expect(await titles("")).toEqual(["Bài một", "Bài hai"]);
  expect(await titles("?kind=tip")).toEqual(["Bài hai"]);
  await as(mai, "POST /comments", { postId: second.id, body: "Hay quá" });
  expect(await titles("?sort=active")).toEqual(["Bài hai", "Bài một"]);

  const like = (liked: boolean) => as(mai, `PUT /posts/${first.id}/like`, { liked });
  await like(true);
  expect((await like(true)).body.data).toEqual({ liked: true, likes: 1 });
  expect((await list(mai)).data[0]).toMatchObject({ liked: true, likes: 1 });
  expect((await list(null)).data[0]).toMatchObject({ liked: false, likes: 1 });
  expect((await like(false)).body.data).toEqual({ liked: false, likes: 0 });
});

test("bình luận: chỉ hiện biệt danh, chặn cách liên lạc, tự gỡ của mình, giáo viên gỡ được của em khác", async () => {
  const { id: postId } = await publish({ title: "Bài để bình luận" });
  const say = (who: Person, body: string) => as(who, "POST /comments", { postId, body });
  const nam = await signUp("Trần Nam");
  expect((await say(nam, "Chào")).body.error.code).toBe("NEED_NICKNAME");
  await as(nam, "PATCH /me", { publicNickname: "tran NAM" });
  expect((await say(nam, "Chào")).body.error.code).toBe("NEED_NICKNAME");
  await as(nam, "PATCH /me", { publicNickname: "Bọ Cạp" });
  expect((await say(nam, "Kết bạn 0912 345 678 nhé")).status).toBe(422);
  const mine = (await say(nam, "Bài này hay")).body.data;
  await say(teacher, "Các em làm thử nhé");

  expect((await as(null, `GET /comments?postId=${postId}`)).status).toBe(401);
  const reply = await as(mai, `GET /comments?postId=${postId}`);
  const { data, meta } = commentListResponseSchema.parse(reply.body);
  expect(meta.total).toBe(2);
  expect(data.map((c) => [c.author.name, c.author.staff, c.canRemove])).toEqual([
    ["Cô An", true, false],
    ["Bọ Cạp", false, false],
  ]);
  expect(JSON.stringify(reply.body)).not.toContain("Trần Nam");
  expect(JSON.stringify(reply.body)).not.toContain(nam.id);

  expect((await as(mai, `DELETE /comments/${mine.id}`)).status).toBe(404);
  expect((await as(teacher, `DELETE /comments/${mine.id}`)).status).toBe(200);
  const recent = recentCommentsResponseSchema.parse((await as(mai, "GET /comments/recent")).body);
  expect(recent.data[0]).toMatchObject({
    body: "Các em làm thử nhé",
    place: { title: "Bài để bình luận", link: `/tin-hoc/bang-tin/${postId}` },
  });
  expect(recent.data.some((c) => c.id === mine.id)).toBe(false);
  for (let i = 0; i < COMMENTS_PER_MINUTE; i++) await say(teacher, `Câu ${i}`);
  expect((await say(teacher, "Nữa")).status).toBe(429);
});

test("phải chọn đúng một chỗ để bình luận, bài code chưa mở thì không bình luận được", async () => {
  expect((await as(mai, "POST /comments", { body: "Ơ" })).status).toBe(422);
  const problemId = crypto.randomUUID();
  expect((await as(mai, "POST /comments", { problemId, body: "Ơ" })).status).toBe(404);
});

test("nhận ra cách liên lạc nhưng không bắt nhầm code và số trong bài", () => {
  for (const bad of ["https://a.b", "vào nhom.com đi", "a@b.vn", "0912.345.678"]) {
    expect([bad, hasContact(bad)]).toEqual([bad, true]);
  }
  for (const fine of ["n = 1000000", "a[i].size()", "cout << x;", "test 3 và 4 sai", "10 20 30"]) {
    expect([fine, hasContact(fine)]).toEqual([fine, false]);
  }
});

test("khách thấy contest mở cho mọi người, không thấy contest của lớp", async () => {
  const time = (h: number) => new Date(Date.now() + h * 3_600_000);
  const row = (title: string, audience: string, end: number) => ({
    title,
    audience,
    status: "published",
    startsAt: time(-1),
    endsAt: time(end),
    createdBy: editor.id,
  });
  await api.db
    .insert(schema.contests)
    .values([row("Chung", "public", 1), row("Lớp", "classes", 1), row("Cũ", "public", -0.5)]);
  const { data } = openContestsResponseSchema.parse((await as(null, "GET /catalog/contests")).body);
  expect(data.items.map((c) => c.title)).toEqual(["Chung"]);
});

test("bài viết gắn contest: chỉ nhận contest mở cho mọi người, lịch lấy từ contest", async () => {
  const startsAt = new Date(Date.now() + 3_600_000);
  const endsAt = new Date(Date.now() + 7_200_000);
  const row = { status: "published", startsAt, endsAt, createdBy: editor.id };
  const [open, closed] = await api.db
    .insert(schema.contests)
    .values([
      { ...row, title: "Vòng loại", audience: "public" },
      { ...row, title: "Của lớp", audience: "classes" },
    ])
    .returning();
  if (!open || !closed) throw new Error("Thiếu contest mẫu");
  const refused = await as(editor, "POST /teacher/posts", post({ contestId: closed.id }));
  expect(refused.status).toBe(422);

  const { id } = await publish({ contestId: open.id });
  const read = async () =>
    postResponseSchema.parse((await as(null, `GET /posts/${id}`)).body).data.contest;
  expect(await read()).toMatchObject({ title: "Vòng loại", startsAt: startsAt.toISOString() });
  // Rút contest về nháp thì khách không thấy nữa.
  await api.db
    .update(schema.contests)
    .set({ status: "draft" })
    .where(eq(schema.contests.id, open.id));
  expect(await read()).toBeNull();
});

test("báo cáo bình luận: mỗi người một lần, không tự báo mình, giữ hoặc gỡ thì hết hàng chờ", async () => {
  const { id: postId } = await publish({ title: "Bài để báo cáo" });
  const lan = await signUp("Đỗ Lan");
  await as(lan, "PATCH /me", { publicNickname: "Thỏ Trắng" });
  const say = async (body: string) =>
    (await as(mai, "POST /comments", { postId, body })).body.data.id as string;
  const first = await say("Dở quá");
  const second = await say("Câu thứ hai");
  const report = (who: Person, id: string, reason = "rude", note = "") =>
    as(who, `POST /comments/${id}/reports`, { reason, note });
  const queue = async (who: Person) =>
    reportedCommentsResponseSchema.parse((await as(who, "GET /teacher/reports")).body).data;

  expect((await report(mai, first)).status).toBe(404);
  expect((await report(lan, first, "linh tinh")).status).toBe(422);
  expect((await report(lan, first, "rude", "Nói bạn em")).status).toBe(200);
  expect((await report(lan, first, "spam")).status).toBe(200);
  await report(lan, second);
  const seen = commentListResponseSchema.parse(
    (await as(lan, `GET /comments?postId=${postId}`)).body,
  ).data;
  expect(seen.map((c) => c.reported)).toEqual([true, true]);

  expect((await as(lan, "GET /teacher/reports")).status).toBe(403);
  const waiting = await queue(teacher);
  expect(waiting.map((c) => c.id)).toEqual([first, second]);
  expect(waiting[0]).toMatchObject({
    author: { name: "Mèo Code" },
    place: { title: "Bài để báo cáo" },
    userId: null,
    reports: [{ reason: "rude", note: "Nói bạn em" }],
  });
  const support = await signUp("Hỗ trợ", "support");
  expect((await queue(support))[0]?.userId).toBe(mai.id);
  const desk = (await as(support, "GET /teacher/desk")).body.data;
  expect(desk).toMatchObject({ reports: 2, grading: 0 });

  await as(teacher, `POST /teacher/reports/${first}`, { action: "keep" });
  expect((await queue(teacher)).map((c) => c.id)).toEqual([second]);
  // Đã xem rồi thì báo lại không mở lại hàng chờ.
  await report(lan, first);
  expect(await queue(teacher)).toHaveLength(1);
  await as(teacher, `POST /teacher/reports/${second}`, { action: "remove" });
  expect(await queue(teacher)).toEqual([]);
  const left = commentListResponseSchema.parse(
    (await as(lan, `GET /comments?postId=${postId}`)).body,
  ).data;
  expect(left.map((c) => c.id)).toEqual([first]);
});
