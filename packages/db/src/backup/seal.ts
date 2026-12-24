import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { createReadStream } from "node:fs";
import { open } from "node:fs/promises";
import { Readable, Transform, Writable } from "node:stream";
import { pipeline } from "node:stream/promises";

/**
 * Bản sao lưu được mã hoá bằng AES-256-GCM: thiếu khoá thì không đọc được,
 * và chỉ cần một byte bị đổi là mở không ra.
 * Tệp gồm: dấu nhận dạng, 12 byte ngẫu nhiên, nội dung đã mã hoá, 16 byte kiểm tra.
 */
const MAGIC = Buffer.from("TQSAOLUU1\n");
const IV = 12;
const TAG = 16;
const HEAD = MAGIC.length + IV;

export function readKey(value: string | undefined): Buffer {
  const key = Buffer.from(value ?? "", "base64");
  if (key.length !== 32) {
    throw new Error("BACKUP_KEY phải là 32 byte viết dạng base64. Tạo khoá: pnpm db:backup:key");
  }
  return key;
}

/** Mã hoá `source` rồi ghi vào `target`. */
export async function seal(source: Readable, target: Writable, key: Buffer) {
  const iv = randomBytes(IV);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(MAGIC);
  const frame = new Transform({
    construct(done) {
      this.push(Buffer.concat([MAGIC, iv]));
      done();
    },
    transform: (chunk: Buffer, _encoding, done) => done(null, chunk),
    // Tới đây thì cipher đã xong nên lấy được phần kiểm tra.
    flush: (done) => done(null, cipher.getAuthTag()),
  });
  await pipeline(source, cipher, frame, target);
}

async function decipherOf(path: string, key: Buffer) {
  const file = await open(path);
  try {
    const { size } = await file.stat();
    const head = Buffer.alloc(HEAD);
    const tag = Buffer.alloc(TAG);
    await file.read(head, 0, HEAD, 0);
    if (size < HEAD + TAG || !head.subarray(0, MAGIC.length).equals(MAGIC)) {
      throw new Error("Đây không phải bản sao lưu của ThayQuyt");
    }
    await file.read(tag, 0, TAG, size - TAG);
    const decipher = createDecipheriv("aes-256-gcm", key, head.subarray(MAGIC.length));
    decipher.setAAD(MAGIC);
    decipher.setAuthTag(tag);
    // Nội dung rỗng thì không có gì để đọc.
    const body =
      size === HEAD + TAG
        ? Readable.from([])
        : createReadStream(path, { start: HEAD, end: size - TAG - 1 });
    return { body, decipher };
  } finally {
    await file.close();
  }
}

/** Đọc hết một lượt chỉ để kiểm tra. Phải gọi trước khi dùng nội dung. */
export async function verify(path: string, key: Buffer) {
  const { body, decipher } = await decipherOf(path, key);
  const nowhere = new Writable({ write: (_chunk, _encoding, done) => done() });
  try {
    await pipeline(body, decipher, nowhere);
  } catch (error) {
    throw new Error("Không mở được bản sao lưu: sai khoá hoặc tệp đã hỏng", { cause: error });
  }
}

/** Mở bản sao lưu vào `target`, sau khi đã kiểm tra cả tệp còn nguyên. */
export async function unseal(path: string, target: Writable, key: Buffer) {
  await verify(path, key);
  const { body, decipher } = await decipherOf(path, key);
  await pipeline(body, decipher, target);
}
