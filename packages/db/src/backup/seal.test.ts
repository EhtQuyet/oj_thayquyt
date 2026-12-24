import { randomBytes } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable, Writable } from "node:stream";
import { afterAll, beforeAll, expect, test } from "vitest";
import { differences, pruneBackups } from "./backup.ts";
import { readKey, seal, unseal } from "./seal.ts";

let dir: string;
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "thayquyt-sao-luu-"));
});
afterAll(() => rm(dir, { recursive: true }));

const key = randomBytes(32);
async function read(path: string, withKey = key) {
  const parts: Buffer[] = [];
  const target = new Writable({
    write(chunk: Buffer, _encoding, done) {
      parts.push(chunk);
      done();
    },
  });
  const failure = await unseal(path, target, withKey).then(
    () => null,
    (error: Error) => error.message,
  );
  return { failure, content: Buffer.concat(parts) };
}

test("mã hoá rồi mở lại được nguyên vẹn; sai khoá hay hỏng một byte thì không lộ gì", async () => {
  const path = join(dir, "thu");
  const secret = Buffer.concat([Buffer.from("em Nguyễn Văn A"), randomBytes(300_000)]);
  await seal(
    Readable.from([secret.subarray(0, 70), secret.subarray(70)]),
    createWriteStream(path),
    key,
  );
  const sealed = await readFile(path);
  expect(sealed.includes("em Nguyễn")).toBe(false);
  expect(await read(path)).toEqual({ failure: null, content: secret });

  const wrong = {
    failure: expect.stringContaining("sai khoá hoặc tệp đã hỏng"),
    content: Buffer.alloc(0),
  };
  expect(await read(path, randomBytes(32))).toEqual(wrong);
  sealed[1000] = (sealed[1000] ?? 0) ^ 1;
  await writeFile(path, sealed);
  expect(await read(path)).toEqual(wrong);
  await writeFile(path, "không phải bản sao lưu, chỉ là một tệp văn bản bình thường");
  expect((await read(path)).failure).toMatch(/không phải bản sao lưu/);
  expect(() => readKey("ngan")).toThrow(/32 byte/);
});

test("dọn bản cũ: giữ bản mới nhất, không đụng tệp lạ, không bao giờ xoá hết", async () => {
  const names = ["20261201-010000", "20261202-010000", "20261203-010000"];
  const folder = await mkdtemp(join(dir, "don-"));
  for (const n of [...names.map((n) => `thayquyt-${n}.tqsl`), "ghi-chu.txt"]) {
    await writeFile(join(folder, n), "");
  }
  await pruneBackups(folder, 2);
  expect((await readdir(folder)).sort()).toEqual([
    "ghi-chu.txt",
    "thayquyt-20261202-010000.tqsl",
    "thayquyt-20261203-010000.tqsl",
  ]);
  await pruneBackups(folder, 0);
  expect(await readdir(folder)).toHaveLength(2);
});

test("so số dòng nêu đúng bảng lệch và bảng mất", () => {
  const manifest = { createdAt: "", rows: { a: 1, b: 2, c: 3 } };
  expect(differences(manifest, { a: 1, b: 5 })).toEqual(["b: 2 thành 5", "c: 3 thành mất"]);
});
