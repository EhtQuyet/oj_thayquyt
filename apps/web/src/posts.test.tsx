import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { calls, fail, ok, open, press, session, type, uid } from "./testing.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const summary = {
  id: uid(50),
  title: "Mẹo đọc đề",
  kind: "tip",
  excerpt: "Đọc phần giới hạn trước",
  image: null,
  pinned: false,
  author: "Thầy Quyết",
  publishedAt: "2026-12-24T01:00:00.000Z",
  likes: 3,
  comments: 0,
  liked: false,
};
const post = {
  ...summary,
  body: "Đọc phần giới hạn trước.\nXem https://example.test/huong-dan nhé.",
};
const none = { meta: { page: 1, pageSize: 20, total: 0 } };
const student = (publicNickname: string | null) => () =>
  ok({
    accessToken: "t",
    user: {
      id: uid(10),
      email: "hs@example.test",
      emailVerified: true,
      emailNotices: true,
      avatar: null,
      displayName: "Lê Mai",
      roles: ["student"],
      student: {
        educationLevel: { code: "thcs", name: "THCS" },
        grade: null,
        publicNickname,
        showOnLeaderboard: false,
        bugColor: "do",
        learningGoal: null,
      },
    },
  });

test("khách: lọc bảng tin theo loại, bấm thích thì tới trang đăng nhập", async () => {
  const router = await open("/tin-hoc/bang-tin", {
    "GET /posts?sort=new&page=1": () => ok([], none),
    "GET /posts?sort=new&page=1&kind=tip": () =>
      ok([summary], { meta: { page: 1, pageSize: 10, total: 1 } }),
  });
  expect(await screen.findByText("Chưa có bài nào ở mục này.")).toBeDefined();
  fireEvent.click(screen.getByRole("link", { name: "Mẹo học" }));
  expect((await screen.findByRole("link", { name: "Mẹo đọc đề" })).getAttribute("href")).toBe(
    `/tin-hoc/bang-tin/${uid(50)}`,
  );
  fireEvent.click(screen.getByRole("link", { name: /3\s*lượt thích/ }));
  expect(router.state.location.pathname).toBe("/dang-nhap");
});

/** Cột phải của trang cũng gửi yêu cầu, nên phải tìm theo đường dẫn chứ không lấy cái cuối. */
const bodyOf = (start: string) => calls.findLast((c) => c.route.startsWith(start))?.body;

test("bài viết: thích, bỏ thích khi máy chủ báo lỗi, gửi bình luận, địa chỉ web thành liên kết", async () => {
  let broken = false;
  await open(`/tin-hoc/bang-tin/${uid(50)}`, {
    "POST /auth/refresh": student("Mèo"),
    [`GET /posts/${uid(50)}`]: () => ok(post),
    [`GET /comments?postId=${uid(50)}&page=1`]: () => ok([], none),
    [`PUT /posts/${uid(50)}/like`]: () =>
      broken ? fail(503, "SERVICE_UNAVAILABLE") : ok({ liked: true, likes: 4 }),
    "POST /comments": () =>
      ok({
        id: uid(60),
        author: { name: "Mèo", staff: false, bugColor: "do", avatar: null },
        body: "Em hiểu rồi ạ",
        createdAt: "2026-12-25T01:00:00.000Z",
        mine: true,
        canRemove: true,
      }),
  });
  expect(
    (await screen.findByRole("link", { name: "https://example.test/huong-dan" })).getAttribute(
      "rel",
    ),
  ).toContain("noreferrer");

  fireEvent.click(screen.getByRole("button", { name: /3\s*lượt thích/ }));
  const liked = await screen.findByRole("button", { name: /4\s*lượt thích/ });
  await waitFor(() => expect(bodyOf("PUT ")).toEqual({ liked: true }));
  await new Promise((done) => setTimeout(done));
  broken = true;
  fireEvent.click(liked);
  await waitFor(() => expect(liked.getAttribute("aria-pressed")).toBe("false"));
  await waitFor(() => expect(liked.getAttribute("aria-pressed")).toBe("true"));

  await screen.findByText("Chưa có bình luận nào.");
  press("Gửi bình luận");
  expect(screen.getByText("Viết gì đó rồi hãy gửi")).toBeDefined();
  type("Viết bình luận", "Em hiểu rồi ạ");
  press("Gửi bình luận");
  expect(await screen.findByText("1 bình luận, mới nhất ở trên.")).toBeDefined();
  expect(bodyOf("POST /comments")).toEqual({ postId: uid(50), body: "Em hiểu rồi ạ" });
});

test("bài viết: dòng đánh số thành danh sách, đọc tin thì mục Thêm sáng chứ không phải Trang chủ", async () => {
  await open(`/tin-hoc/bang-tin/${uid(50)}`, {
    [`GET /posts/${uid(50)}`]: () =>
      ok({ ...post, body: "Thử hai thứ:\n2. Số nhỏ nhất\n3. Số lớn nhất\n\nXong." }),
  });
  const item = await screen.findByText("Số nhỏ nhất");
  const list = item.closest("ol");
  expect(list?.start).toBe(2);
  expect(list?.querySelectorAll("li")).toHaveLength(2);
  expect(screen.getByRole("link", { name: "Trang chủ" }).getAttribute("aria-current")).toBeNull();
  for (const more of screen.getAllByRole("button", { name: "Thêm" })) {
    expect(more.getAttribute("aria-current")).toBe("true");
  }
});

test("chưa có biệt danh thì được dẫn đi đặt trước khi bình luận", async () => {
  await open(`/tin-hoc/bang-tin/${uid(50)}`, {
    "POST /auth/refresh": student(null),
    [`GET /posts/${uid(50)}`]: () => ok(post),
    [`GET /comments?postId=${uid(50)}&page=1`]: () => ok([], none),
  });
  expect(await screen.findByRole("link", { name: "Đặt biệt danh" })).toBeDefined();
  expect(screen.queryByLabelText("Viết bình luận")).toBeNull();
});

test("soạn bài: lưu rồi mới đăng được, bài đang đăng thì không xoá được", async () => {
  const own = { ...post, body: "", publishedAt: null, updatedAt: post.publishedAt };
  await open(`/soan/bang-tin/${uid(50)}`, {
    "POST /auth/refresh": () => session("content_editor"),
    [`GET /teacher/posts/${uid(50)}`]: () => ok(own),
    [`PUT /teacher/posts/${uid(50)}`]: (body) => {
      const sent = body as { body: string; published: boolean };
      return ok({
        ...own,
        body: sent.body,
        publishedAt: sent.published ? "2026-12-25T01:00:00.000Z" : null,
      });
    },
  });
  const publish = await screen.findByRole<HTMLButtonElement>("button", { name: "Đăng bài" });
  expect(publish.disabled).toBe(true);
  type("Bài viết", "Nội dung mới");
  press("Lưu bài");
  await waitFor(() => expect(publish.disabled).toBe(false));
  press("Đăng bài");
  expect(await screen.findByRole("button", { name: "Rút về bản nháp" })).toBeDefined();
  expect(calls.at(-1)?.body).toMatchObject({ body: "Nội dung mới", published: true });
  expect(screen.queryByRole("button", { name: "Xoá" })).toBeNull();
});

test("báo cáo bình luận: chọn lý do rồi gửi, bình luận của mình thì không có nút", async () => {
  const comment = (n: number, mine: boolean) => ({
    id: uid(n),
    author: { name: mine ? "Mèo" : "Cáo", staff: false, bugColor: "do", avatar: null },
    body: mine ? "Của em" : "Nói bậy",
    createdAt: "2026-12-30T01:00:00.000Z",
    mine,
    canRemove: mine,
  });
  await open(`/tin-hoc/bang-tin/${uid(50)}`, {
    "POST /auth/refresh": student("Mèo"),
    [`GET /posts/${uid(50)}`]: () => ok(post),
    [`GET /comments?postId=${uid(50)}&page=1`]: () =>
      ok([comment(61, true), comment(62, false)], { meta: { page: 1, pageSize: 20, total: 2 } }),
    [`POST /comments/${uid(62)}/reports`]: () => ok({ id: uid(62) }),
  });
  expect(await screen.findAllByRole("button", { name: /^Báo cáo bình luận/ })).toHaveLength(1);
  press("Báo cáo bình luận của Cáo");
  press("Gửi báo cáo");
  expect(screen.getByText("Chọn một lý do")).toBeDefined();
  fireEvent.click(screen.getByLabelText("Nói tục, xúc phạm"));
  press("Gửi báo cáo");
  expect(await screen.findByText(/Em đã báo cáo/)).toBeDefined();
  expect(bodyOf(`POST /comments/${uid(62)}/reports`)).toEqual({ reason: "rude", note: "" });
});
