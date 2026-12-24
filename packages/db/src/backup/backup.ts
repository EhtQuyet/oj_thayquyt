import { createWriteStream } from "node:fs";
import { mkdir, readdir, rename, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { PassThrough, Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { countRows, finished, pgTool, type Place, withClient } from "./postgres.ts";
import { seal, unseal } from "./seal.ts";

const NAME = /^thayquyt-\d{8}-\d{6}\.tqsl$/;

export interface Manifest {
  createdAt: string;
  /** Số dòng từng bảng, đếm trong đúng ảnh chụp mà pg_dump dùng. */
  rows: Record<string, number>;
}

/** Tạo một bản sao lưu đã mã hoá, trả về đường dẫn. Có lỗi giữa chừng thì không để lại tệp dở. */
export async function createBackup(place: Place, dir: string, key: Buffer) {
  await mkdir(dir, { recursive: true });
  const now = new Date();
  const stamp = now.toISOString().replace(/\D/g, "").slice(0, 14);
  const path = join(dir, `thayquyt-${stamp.slice(0, 8)}-${stamp.slice(8)}.tqsl`);
  const draft = `${path}.dang-ghi`;
  const rows = await withClient(place.url, async (client) => {
    // Giữ transaction mở để số đếm và bản xuất cùng nhìn thấy một thời điểm.
    await client.query("begin isolation level repeatable read read only");
    const { rows: found } = await client.query<{ id: string }>("select pg_export_snapshot() as id");
    const counts = await countRows(client);
    const manifest: Manifest = { createdAt: now.toISOString(), rows: counts };
    const dump = pgTool(place, "pg_dump", [
      ...["--format=custom", "--no-owner", "--no-privileges"],
      `--snapshot=${found[0]?.id}`,
    ]);
    dump.stdin.end();
    try {
      const plain = Readable.from(startWith(`${JSON.stringify(manifest)}\n`, dump.stdout));
      await Promise.all([
        seal(plain, createWriteStream(draft, { mode: 0o600 }), key),
        finished(dump, "pg_dump"),
      ]);
    } catch (error) {
      dump.kill();
      await rm(draft, { force: true });
      throw error;
    }
    return counts;
  });
  await rename(draft, path);
  return { path, size: (await stat(path)).size, rows };
}

async function* startWith(head: string, rest: AsyncIterable<Buffer>) {
  yield Buffer.from(head);
  yield* rest;
}

/** Các bản đã có, mới nhất đứng trước. */
export async function listBackups(dir: string): Promise<string[]> {
  const names = (await readdir(dir)).filter((n) => NAME.test(n)).sort();
  return names.reverse().map((n) => join(dir, n));
}

/** Giữ `keep` bản mới nhất. Chỉ đụng vào tệp đúng tên do công cụ này đặt. */
export async function pruneBackups(dir: string, keep: number): Promise<string[]> {
  const old = (await listBackups(dir)).slice(Math.max(1, keep));
  for (const path of old) await rm(path);
  return old;
}

/** Khôi phục vào một database trống. Database đã có bảng thì từ chối, để không ghi đè nhầm. */
export async function restoreBackup(path: string, place: Place, key: Buffer): Promise<Manifest> {
  const existing = await withClient(place.url, countRows);
  if (Object.keys(existing).length > 0) {
    throw new Error("Database đích đã có bảng. Tạo một database trống rồi khôi phục vào đó.");
  }
  const restore = pgTool(place, "pg_restore", [
    ...["--no-owner", "--no-privileges", "--exit-on-error", "--single-transaction"],
    ...["--dbname", decodeURIComponent(new URL(place.url).pathname.slice(1))],
  ]);
  restore.stdout.resume();
  const plain = new PassThrough();
  let manifest: Manifest | undefined;
  const feed = async function* (source: AsyncIterable<Buffer>) {
    let head = Buffer.alloc(0);
    for await (const chunk of source) {
      if (manifest) {
        yield chunk;
        continue;
      }
      head = Buffer.concat([head, chunk]);
      const end = head.indexOf("\n");
      if (end < 0) continue;
      manifest = JSON.parse(head.subarray(0, end).toString()) as Manifest;
      yield head.subarray(end + 1);
    }
  };
  try {
    await Promise.all([
      unseal(path, plain, key),
      pipeline(plain, feed, restore.stdin),
      finished(restore, "pg_restore"),
    ]);
  } catch (error) {
    restore.kill();
    throw error;
  }
  if (!manifest) throw new Error("Bản sao lưu thiếu phần mô tả");
  return manifest;
}

/** Những bảng có số dòng khác với lúc sao lưu. Rỗng nghĩa là khớp. */
export function differences(manifest: Manifest, actual: Record<string, number>): string[] {
  const names = new Set([...Object.keys(manifest.rows), ...Object.keys(actual)]);
  return [...names].flatMap((name) => {
    const [before, after] = [manifest.rows[name], actual[name]];
    return before === after ? [] : [`${name}: ${before ?? "không có"} thành ${after ?? "mất"}`];
  });
}
