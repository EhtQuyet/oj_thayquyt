import { randomUUID } from "node:crypto";
import type { Readable } from "node:stream";
import {
  type Block,
  FILE_LINK_SECONDS,
  FILE_RULES,
  FILE_TYPES,
  fileExtension,
  fileProblem,
  type FilePurpose,
  type FileRef,
  type Question,
  type QuestionImages,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import type { FileStorage } from "@thayquyt/db/storage";
import { and, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { AppError } from "../errors.ts";
import { matchesType } from "./inspect.ts";

const { mediaAssets, quizzes } = schema;
export type Asset = typeof mediaAssets.$inferSelect;

const invalidFile = (message: string) =>
  new AppError(422, "VALIDATION_ERROR", message, [{ path: "file", message }]);

/** Đọc luồng tới mức cho phép rồi dừng, để không ai làm đầy bộ nhớ. */
async function readUpTo(stream: Readable, max: number): Promise<Buffer | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of stream) {
    size += (chunk as Buffer).length;
    if (size > max) return null;
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

export async function saveUpload(
  db: Database,
  storage: FileStorage | null,
  ownerId: string,
  { purpose, name }: { purpose: FilePurpose; name: string },
  stream: Readable | undefined,
): Promise<FileRef> {
  if (!storage) {
    throw new AppError(503, "STORAGE_OFF", "Máy chủ chưa mở phần tải tệp. Báo quản trị viên giúp.");
  }
  const { maxBytes } = FILE_RULES[purpose];
  const extension = fileExtension(name);
  const wrongName = fileProblem(purpose, name, 1);
  if (wrongName || !extension) throw invalidFile(wrongName ?? "Tệp không hợp lệ");
  const file = stream ? await readUpTo(stream, maxBytes) : Buffer.alloc(0);
  const wrong = fileProblem(purpose, name, file ? file.length : maxBytes + 1);
  if (wrong || !file) throw invalidFile(wrong ?? "Tệp quá nặng");
  if (!matchesType(extension, file)) {
    throw invalidFile(`Tệp này không mở được như một tệp ${extension}. Lưu lại rồi thử lần nữa.`);
  }
  const mimeType = FILE_TYPES[extension];
  const objectKey = `${purpose}/${randomUUID()}.${extension}`;
  // Ghi dòng trước, đẩy tệp sau: đẩy hỏng thì dòng thừa được dọn, không có tệp nào bị bỏ quên.
  const [asset] = await db
    .insert(mediaAssets)
    .values({ ownerId, purpose, objectKey, originalName: name, mimeType, sizeBytes: file.length })
    .returning();
  if (!asset) throw new Error("Không ghi được tệp");
  await storage.put(objectKey, new Uint8Array(file), mimeType);
  return toRef(storage, asset);
}

/** Link tải của một tệp. Chỗ gọi phải tự kiểm tra người xem có quyền. */
export async function toRef(storage: FileStorage | null, asset: Asset): Promise<FileRef> {
  const { id, objectKey, originalName: name, mimeType: type, sizeBytes: size } = asset;
  const url = await storage?.link(objectKey, { name, type, seconds: FILE_LINK_SECONDS });
  return { id, name, size, url: url ?? "" };
}
export const refOrNull = (storage: FileStorage | null, asset: Asset | null) =>
  asset ? toRef(storage, asset) : null;

/** Chỗ của một ảnh trong kho, lấy kèm ngay trong câu truy vấn đang có. */
export const keyOf = (column: AnyPgColumn) =>
  sql<
    string | null
  >`(select m.object_key from ${mediaAssets} m where m.id = ${column} and m.removed_at is null)`;

/** Link của ảnh đại diện hoặc ảnh bìa. Không kèm tên tệp gốc, vì tên đó có thể là tên thật. */
export async function imageLink(storage: FileStorage | null, key: string | null) {
  const extension = key && fileExtension(key);
  if (!storage || !extension) return null;
  const type = FILE_TYPES[extension];
  return storage.link(key, { name: `anh.${extension}`, type, seconds: FILE_LINK_SECONDS });
}

/** Chỉ nộp được tệp do chính mình tải lên, đúng chỗ. */
export async function ownFile(db: Database, id: string, ownerId: string, purpose: FilePurpose) {
  const [asset] = await db
    .select()
    .from(mediaAssets)
    .where(
      and(
        eq(mediaAssets.id, id),
        eq(mediaAssets.ownerId, ownerId),
        eq(mediaAssets.purpose, purpose),
        isNull(mediaAssets.removedAt),
      ),
    );
  if (!asset) throw invalidFile("Không tìm thấy tệp vừa tải lên. Chọn lại tệp giúp.");
  return asset;
}

/** Đánh dấu bỏ mọi ảnh đại diện của một người, trừ ảnh đang dùng. */
export const dropAvatars = (tx: Database, ownerId: string, keepId: string | null) =>
  tx
    .update(mediaAssets)
    .set({ removedAt: new Date(), originalName: "" })
    .where(
      and(
        eq(mediaAssets.ownerId, ownerId),
        eq(mediaAssets.purpose, "avatar"),
        isNull(mediaAssets.removedAt),
        keepId ? ne(mediaAssets.id, keepId) : undefined,
      ),
    );

const filesIn = (blocks: Block[]) =>
  blocks.flatMap((b) =>
    b.type === "image" || b.type === "file"
      ? [{ id: b.fileId, purpose: b.type === "image" ? "lesson_image" : "lesson_file" }]
      : [],
  );

const imagesIn = (questions: Question[]) =>
  questions.flatMap((q) => (q.image ? [q.image.fileId] : []));

/** Ảnh của một câu trong bộ đang mở cho cả trang: câu đó nằm trong ngân hàng nên ai soạn đề cũng lấy được. */
async function inOpenQuiz(db: Database, fileId: string) {
  const [found] = await db
    .select({ id: quizzes.id })
    .from(quizzes)
    .where(
      and(
        eq(quizzes.share, "open"),
        sql`exists (select 1 from jsonb_array_elements(${quizzes.questionsJson}) q where q->'image'->>'fileId' = ${fileId})`,
      ),
    )
    .limit(1);
  return found !== undefined;
}

/** Như bài học: chỉ thêm được ảnh của mình, ảnh có sẵn trong đề thì ai sửa đề cũng giữ được. */
export async function assertQuestionImages(
  db: Database,
  questions: Question[],
  before: Question[],
  userId: string,
) {
  const kept = new Set(imagesIn(before));
  for (const id of new Set(imagesIn(questions))) {
    if (!kept.has(id) && !(await inOpenQuiz(db, id))) {
      await ownFile(db, id, userId, "lesson_image");
    }
  }
}

/** Link của mọi ảnh trong các câu hỏi, theo mã tệp. Không kèm tên tệp gốc vì tên có thể lộ đáp án. */
export async function questionImages(
  db: Database,
  storage: FileStorage | null,
  questions: Question[],
): Promise<QuestionImages> {
  const ids = imagesIn(questions);
  if (ids.length === 0) return {};
  const rows = await db
    .select({ id: mediaAssets.id, key: mediaAssets.objectKey })
    .from(mediaAssets)
    .where(and(inArray(mediaAssets.id, ids), isNull(mediaAssets.removedAt)));
  const links = await Promise.all(
    rows.map(async ({ id, key }) => [id, await imageLink(storage, key)] as const),
  );
  return Object.fromEntries(links.flatMap(([id, url]) => (url ? [[id, url]] : [])));
}

/** Ảnh và tệp trong bài tự luận. Người gọi đã xét quyền xem bài; mã lạ của người khác thì bỏ qua. */
export async function essayFiles(
  db: Database,
  storage: FileStorage | null,
  ownerId: string,
  ids: string[],
): Promise<Record<string, FileRef>> {
  if (ids.length === 0) return {};
  const rows = await db
    .select()
    .from(mediaAssets)
    .where(
      and(
        inArray(mediaAssets.id, ids),
        eq(mediaAssets.ownerId, ownerId),
        eq(mediaAssets.purpose, "essay"),
        isNull(mediaAssets.removedAt),
      ),
    );
  const refs = await Promise.all(rows.map((row) => toRef(storage, row)));
  return Object.fromEntries(refs.map((ref) => [ref.id, ref]));
}

/** Người soạn chỉ thêm được tệp của mình; tệp đã nằm sẵn trong bài thì ai sửa bài cũng giữ được. */
export async function assertLessonFiles(
  db: Database,
  blocks: Block[],
  before: Block[],
  userId: string,
) {
  const kept = new Set(filesIn(before).map((f) => f.id));
  const added = filesIn(blocks).filter((f) => !kept.has(f.id));
  for (const { id, purpose } of added) await ownFile(db, id, userId, purpose as FilePurpose);
}

/** Link của mọi ảnh và tệp trong một bài học, theo mã tệp. */
export async function lessonFiles(db: Database, storage: FileStorage | null, blocks: Block[]) {
  const ids = filesIn(blocks).map((f) => f.id);
  if (ids.length === 0) return {};
  const rows = await db.select().from(mediaAssets).where(inArray(mediaAssets.id, ids));
  const refs = await Promise.all(rows.map((row) => toRef(storage, row)));
  return Object.fromEntries(refs.map((ref) => [ref.id, ref]));
}
