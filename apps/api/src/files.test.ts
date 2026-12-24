import type { RoleCode } from "@thayquyt/contracts";
import { markUnusedFiles, purgeFiles, schema } from "@thayquyt/db";
import { disposition, storageFromEnv } from "@thayquyt/db/storage";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { matchesType, readZip } from "./files/inspect.ts";
import { startTestApi, type TestApi } from "./testing.ts";

/** ZIP nhỏ nhất đọc được: chỉ cần mục lục, ruột mỗi tệp đều rỗng. */
function zip(names: string[], unpacked = 0): Buffer {
  const local = Buffer.alloc(30);
  local.write("PK\x03\x04", "latin1");
  const entries = names.map((name) => {
    const head = Buffer.alloc(46);
    head.write("PK\x01\x02", "latin1");
    head.writeUInt32LE(unpacked, 24);
    head.writeUInt16LE(Buffer.byteLength(name), 28);
    return Buffer.concat([head, Buffer.from(name)]);
  });
  const end = Buffer.alloc(22);
  end.write("PK\x05\x06", "latin1");
  end.writeUInt16LE(names.length, 10);
  end.writeUInt32LE(local.length, 16);
  return Buffer.concat([local, ...entries, end]);
}
const SB3 = zip(["project.json", "a.svg"]);
const PNG = Buffer.concat([Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), Buffer.alloc(20)]);
const PDF = Buffer.from("%PDF-1.7\n");

let api: TestApi;
let teacher: { token: string; id: string };
let student: { token: string; id: string };
let n = 0;

async function signUp(role?: RoleCode) {
  const reply = await api.call("POST /auth/register", {
    body: {
      email: `tep${++n}@example.test`,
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
  return { token: token as string, id: user.id as string };
}
beforeAll(async () => {
  api = await startTestApi();
  teacher = await signUp("teacher");
  student = await signUp();
});
afterAll(() => api.stop());
beforeEach(() => api.counts.clear());

const upload = (token: string, purpose: string, name: string, body: Uint8Array) =>
  api.call(`POST /uploads?${new URLSearchParams({ purpose, name })}`, { token, body });
const send = (who: { token: string }, route: string, body?: unknown) =>
  api.call(route, { token: who.token, body });

test("nhận ra ruột tệp, không tin đuôi tệp", () => {
  expect(matchesType("png", PNG)).toBe(true);
  expect(matchesType("png", PDF)).toBe(false);
  expect(matchesType("pdf", Buffer.from("<html>%PDF-"))).toBe(false);
  expect(matchesType("sb3", SB3)).toBe(true);
  expect(matchesType("docx", SB3)).toBe(false);
  expect(matchesType("docx", zip(["word/document.xml"]))).toBe(true);
  expect(matchesType("docx", zip(["word/document.xml", "word/vbaProject.bin"]))).toBe(false);
  // Bom nén, quá nhiều mục, mục lục cụt.
  expect(matchesType("sb3", zip(["project.json"], 0x7fffffff))).toBe(false);
  expect(matchesType("sb3", zip(["project.json", ...Array(2001).fill("x")]))).toBe(false);
  expect(readZip(SB3.subarray(0, 60))).toBeNull();
  const broken = Buffer.from(SB3);
  broken.writeUInt32LE(0xfffffff0, broken.length - 6);
  expect(readZip(broken)).toBeNull();
});

test("tải tệp lên: đúng loại mới nhận, và chỉ người soạn đưa được tệp vào bài học", async () => {
  const good = await upload(student.token, "scratch", "Mèo bắt táo.sb3", SB3);
  expect(good.status).toBe(201);
  expect(good.body.data).toMatchObject({ name: "Mèo bắt táo.sb3", size: SB3.length });
  // Tên tệp của học sinh không nằm trong khoá lưu.
  expect([...api.files.keys()].at(-1)).toMatch(/^scratch\/[0-9a-f-]{36}\.sb3$/);

  const before = api.files.size;
  const bad: [string, string, Uint8Array][] = [
    ["scratch", "a.sb3", PDF],
    ["scratch", "a.exe", SB3],
    ["scratch", "a.sb3", new Uint8Array(0)],
    ["scratch", "../a.sb3", SB3],
    ["scratch", "a\u202e.sb3", SB3],
    ["answer", "a.pdf", Buffer.concat([PDF, Buffer.alloc(10 * 1024 * 1024)])],
    ["khac", "a.pdf", PDF],
  ];
  for (const [purpose, name, body] of bad) {
    expect([name, (await upload(student.token, purpose, name, body)).status]).toEqual([name, 422]);
  }
  expect((await upload(student.token, "lesson_image", "a.png", PNG)).status).toBe(403);
  expect(api.files.size).toBe(before);
});

test("ảnh trong bài học: chỉ dùng được tệp của mình, và link đi kèm khi đọc bài", async () => {
  const course = await send(teacher, "POST /teacher/courses", {
    title: "Khoá có ảnh",
    educationLevel: "thcs",
    language: "cpp",
    difficulty: "basic",
  });
  const module = await send(teacher, `POST /teacher/courses/${course.body.data.id}/modules`, {
    title: "Chương 1",
  });
  const made = await send(
    teacher,
    `POST /teacher/modules/${module.body.data.modules[0].id}/lessons`,
    { title: "Bài 1" },
  );
  const image = (await upload(teacher.token, "lesson_image", "so-do.png", PNG)).body.data;
  const save = (who: { token: string }, fileId: string) =>
    send(who, `PUT /teacher/lessons/${made.body.data.id}`, {
      title: "Bài 1",
      type: "theory",
      durationMinutes: 5,
      content: { blocks: [{ type: "image", fileId, alt: "Sơ đồ vòng lặp" }] },
    });
  const saved = await save(teacher, image.id);
  expect(saved.status).toBe(200);
  expect(saved.body.data.files[image.id].url).toContain("https://kho.test/lesson_image/");

  // Tệp của người khác, và tệp sai chỗ, đều không đưa vào bài được.
  const editor = await signUp("content_editor");
  const theirs = (await upload(editor.token, "lesson_image", "a.png", PNG)).body.data;
  const wrongPlace = (await upload(teacher.token, "lesson_file", "a.pdf", PDF)).body.data;
  expect((await save(teacher, theirs.id)).status).toBe(422);
  expect((await save(teacher, wrongPlace.id)).status).toBe(422);
  // Người duyệt sửa bài thì giữ được ảnh đã có sẵn.
  expect((await save(editor, image.id)).status).toBe(200);

  // Quá hạn giữ thì chỉ tệp không ai dùng bị xoá.
  await markUnusedFiles(api.db, new Date(Date.now() + 8 * 86_400_000));
  const left = await api.db.select().from(schema.mediaAssets);
  expect(left.find((a) => a.id === image.id)?.removedAt).toBeNull();
  expect(left.find((a) => a.id === theirs.id)?.removedAt).not.toBeNull();
  const storage = { put: async () => {}, link: async () => "" };
  const removed: string[] = [];
  await purgeFiles(api.db, { ...storage, remove: async (key) => void removed.push(key) });
  expect(removed.length).toBeGreaterThan(0);
  const kept = await api.db.select().from(schema.mediaAssets);
  expect(kept.map((a) => a.id)).toEqual([image.id]);
});

test("nộp tệp cho bài giao: giáo viên của lớp tải được, xoá tài khoản thì tệp mất theo", async () => {
  const room = (await send(teacher, "POST /teacher/classrooms", { name: "Lớp 8A" })).body.data;
  await send(student, "POST /classrooms/join", { joinCode: room.joinCode });
  const { id } = (
    await send(teacher, `POST /teacher/classrooms/${room.id}/assignments`, { title: "Tuần 1" })
  ).body.data;
  const filled = await send(teacher, `PUT /teacher/assignments/${id}`, {
    title: "Tuần 1",
    instructions: "",
    opensAt: null,
    dueAt: null,
    latePolicy: "accept",
    maxAttempts: null,
    scoringPolicy: "best",
    items: [{ type: "file", refId: null, prompt: "Nộp bài thuyết trình", points: 10 }],
  });
  const itemId = filled.body.data.items[0].id;
  await send(teacher, `POST /teacher/assignments/${id}/transition`, { action: "publish" });

  const file = (await upload(student.token, "answer", "Bài của em.pdf", PDF)).body.data;
  const route = `POST /assignment-items/${itemId}/submissions`;
  expect((await send(student, route, { content: "không có tệp" })).status).toBe(422);
  const other = await signUp();
  await send(other, "POST /classrooms/join", { joinCode: room.joinCode });
  expect((await send(other, route, { fileId: file.id })).status).toBe(422);
  const sent = await send(student, route, { fileId: file.id });
  expect(sent.status).toBe(201);
  expect(sent.body.data.items[0].answer.file.name).toBe("Bài của em.pdf");

  const work = await send(teacher, `GET /teacher/assignment-items/${itemId}/work/${student.id}`);
  expect(work.body.data.entries[0].file.url).toContain("https://kho.test/answer/");

  const admin = await signUp("admin");
  const mine = [...api.files.keys()].filter((key) => key.startsWith("answer/"));
  expect(mine).toHaveLength(1);
  const [row] = await api.db.select().from(schema.users).where(eq(schema.users.id, student.id));
  const erased = await send(admin, `POST /admin/users/${student.id}/erase`, {
    email: row?.email,
    reason: "Phụ huynh yêu cầu",
  });
  expect(erased.status).toBe(200);
  expect([...api.files.keys()].filter((key) => key.startsWith("answer/"))).toEqual([]);
});

test("link tải: tên có dấu không phá được header, chưa cấu hình thì tắt", async () => {
  expect(disposition("application/pdf", 'a"\r\nX: 1.pdf')).toBe(
    `attachment; filename="tep"; filename*=UTF-8''a%22%0D%0AX%3A%201.pdf`,
  );
  expect(storageFromEnv({})).toBeNull();
  const storage = storageFromEnv({
    STORAGE_ENDPOINT: "http://noi-bo:7070",
    STORAGE_PUBLIC_URL: "https://tep.example.test",
    STORAGE_BUCKET: "b",
    STORAGE_ACCESS_KEY: "k",
    STORAGE_SECRET_KEY: "s",
  });
  const url = new URL(
    (await storage?.link("x/1.png", { name: "a.png", type: "image/png", seconds: 60 })) ?? "",
  );
  expect(url.origin + url.pathname).toBe("https://tep.example.test/b/x/1.png");
  expect(url.searchParams.get("X-Amz-Expires")).toBe("60");
  expect(url.searchParams.get("X-Amz-Signature")).toMatch(/^[0-9a-f]{64}$/);
});
