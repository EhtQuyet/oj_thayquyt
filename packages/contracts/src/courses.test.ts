import { expect, test } from "vitest";
import { lessonContentSchema, youtubeId } from "./courses.ts";

test("đọc mã video từ các dạng liên kết YouTube, từ chối trang khác", () => {
  const id = "aqz-KE-bpKQ";
  for (const url of [
    id,
    `https://www.youtube.com/watch?v=${id}&t=10s`,
    `https://m.youtube.com/watch?list=x&v=${id}`,
    `https://youtu.be/${id}?si=abc`,
    `https://youtube.com/shorts/${id}`,
    `https://www.youtube.com/embed/${id}`,
  ]) {
    expect(youtubeId(url)).toBe(id);
  }
  for (const url of [
    "",
    "abc",
    `https://youtube.com.evil.test/watch?v=${id}`,
    "https://www.youtube.com/@kenh",
    `https://vimeo.com/watch?v=${id}`,
  ]) {
    expect(youtubeId(url)).toBeNull();
  }
});

test("khối nội dung: giữ thụt đầu dòng của code, từ chối liên kết và khối lạ", () => {
  const ok = (block: unknown) => lessonContentSchema.safeParse({ blocks: [block] });
  const code = "  int n;\n";
  expect(ok({ type: "code", language: "cpp", code }).data?.blocks[0]).toMatchObject({ code });
  expect(ok({ type: "code", language: "cpp", code: "  \n" }).success).toBe(false);
  expect(ok({ type: "link", title: "x", url: "javascript:alert(1)" }).success).toBe(false);
  expect(ok({ type: "link", title: "x", url: "http://a.vn/x.pdf" }).success).toBe(false);
  expect(ok({ type: "link", title: "x", url: "https://a.vn/x.pdf" }).success).toBe(true);
  expect(ok({ type: "html", text: "<script>" }).success).toBe(false);
});
